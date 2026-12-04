/* 無間風雲 — 電腦玩家
   只讀取電腦「合法知道」的資訊：自己的牌、公開翻開的牌、自己調查/竊聽/稽核到的牌（s.know[自己]）、
   公開狀態（誰持槍、瞄準誰、誰有幾張裝備）。不偷看別人的暗牌或裝備內容。 */
(function (root) {
  'use strict';
  const E = root.Engine || (typeof require !== 'undefined' ? require('./engine.js') : null);

  const rnd = () => Math.random();
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const P = (s, id) => s.players.find(p => p.id === id);

  // 對每位其他玩家推估陣營
  function beliefs(s, me) {
    const know = (s.know && s.know[me.id]) || {};
    const myTeam = E.teamOf(E.identity(me));
    const out = {};
    s.players.forEach(q => {
      if (q.id === me.id) return;
      let g = 0, b = 0, leader = null, unknown = 0;
      q.cards.forEach((c, i) => {
        const t = c.up ? c.t : (know[q.id] && know[q.id][i]);
        if (!t) { unknown++; return; }
        if (t === 'agent' || t === 'kingpin') { leader = t; return; }
        let good = t === 'good';
        if (q.framed) good = !good;
        if (good) g++; else b++;
      });
      let team = null, conf = 0;
      if (leader) { team = leader === 'agent' ? 'police' : 'gang'; conf = 1; }
      else if (g >= 2) { team = 'police'; conf = 1; }
      else if (b >= 2) { team = 'gang'; conf = 1; }
      else if (g > b) { team = 'police'; conf = 0.5; }
      else if (b > g) { team = 'gang'; conf = 0.5; }
      // 公開行為線索：拿槍指著我方確定的首領 → 很可疑
      let score = 0; // >0 敵人、<0 隊友
      if (team) score = (team === myTeam ? -1 : 1) * conf * 2;
      if (team && team !== myTeam && leader) score = 3;
      if (team === myTeam && leader) score = -3;
      if (!team && q.gun && q.aim) {
        if (q.aim === me.id) score += 0.8;
        const tgt = out[q.aim];
        if (tgt && tgt.score <= -2) score += 0.8;
      }
      out[q.id] = { team, conf, leader, unknown, score, alive: q.alive };
    });
    return { myTeam, b: out, know };
  }

  function bestEnemies(s, me, B, exclude) {
    return s.players
      .filter(q => q.alive && q.id !== me.id && (!exclude || !exclude.includes(q.id)))
      .map(q => ({ q, sc: B.b[q.id].score + rnd() * 0.2 }))
      .sort((x, y) => y.sc - x.sc);
  }

  // 翻自己的牌時，盡量不翻首領牌
  function flipSlot(me) {
    const fd = E.faceDown(me);
    if (!fd.length) return undefined;
    const safe = fd.filter(i => me.cards[i].t !== 'agent' && me.cards[i].t !== 'kingpin');
    return safe.length ? pick(safe) : fd[0];
  }
  function onlyLeaderLeft(me) {
    const fd = E.faceDown(me);
    return fd.length > 0 && fd.every(i => me.cards[i].t === 'agent' || me.cards[i].t === 'kingpin');
  }

  function investigateTarget(s, me, B) {
    const cands = s.players.filter(q => q.alive && q.id !== me.id && E.faceDown(q).some(i => !(B.know[q.id] && B.know[q.id][i])));
    if (!cands.length) return null;
    cands.sort((a, b) => (B.b[a.id].conf - B.b[b.id].conf) + (rnd() - 0.5) * 0.6);
    const q = cands[0];
    const slots = E.faceDown(q).filter(i => !(B.know[q.id] && B.know[q.id][i]));
    return { type: 'investigate', target: q.id, slot: pick(slots) };
  }

  // ---------- 自己回合：先考慮裝備，再行動 ----------
  function idleCard(s, me, B, myTurn) {
    const others = s.players.filter(q => q.alive && q.id !== me.id);
    for (const card of me.equips) {
      switch (card) {
        case 'taser': {
          if (me.gun) break;
          const threat = others.find(q => q.gun && q.aim && (q.aim === me.id || (B.b[q.aim] && B.b[q.aim].score <= -2)));
          if (threat) {
            const tg = bestEnemies(s, me, B, [threat.id])[0] || bestEnemies(s, me, B)[0];
            if (tg) return { card, from: threat.id, target: tg.q.id };
          }
          break;
        }
        case 'coffee': {
          if (myTurn) break;
          const aimer = others.find(q => q.gun && q.aim === me.id);
          if (aimer && rnd() < 0.5) return { card };
          break;
        }
        default: break;
      }
    }
    if (!myTurn || rnd() < 0.35) return null; // 不是每回合都急著用
    for (const card of me.equips) {
      switch (card) {
        case 'serum': case 'dog': {
          const c = others.filter(q => E.faceDown(q).length >= (card === 'serum' ? 2 : 1) && B.b[q.id].conf < 1);
          if (c.length) return { card, target: pick(c).id };
          break;
        }
        case 'audit': {
          const c = others.filter(q => E.faceDown(q).length && B.b[q.id].conf < 1);
          if (c.length >= 2) {
            const [a, b] = c.sort(() => rnd() - 0.5);
            const sl = q => { const f = E.faceDown(q).filter(i => !(B.know[q.id] && B.know[q.id][i])); return f.length ? pick(f) : 0; };
            return { card, picks: [{ target: a.id, slot: sl(a) }, { target: b.id, slot: sl(b) }] };
          }
          break;
        }
        case 'cctv': {
          const c = others.filter(q => B.b[q.id].conf < 1);
          if (c.length) {
            const tg = pick(c);
            const allies = others.filter(q => q.id !== tg.id).sort((a, b) => B.b[a.id].score - B.b[b.id].score);
            if (allies.length) return { card, target: tg.id, viewer: allies[0].id };
          }
          break;
        }
        case 'bag': {
          const c = others.filter(q => q.equips.length).sort((a, b) => B.b[b.id].score - B.b[a.id].score);
          if (c.length && me.equips.length === 1) return { card, target: c[0].id };
          break;
        }
        case 'metal': {
          const c = others.filter(q => q.equips.length);
          if (c.length && rnd() < 0.4) return { card, target: pick(c).id };
          break;
        }
        case 'frame': {
          // 把確定是敵方的一般成員「轉成」我方
          const c = others.filter(q => !q.framed && B.b[q.id].conf === 1 && !B.b[q.id].leader && B.b[q.id].score > 0);
          if (c.length) return { card, target: c[0].id };
          break;
        }
        case 'flash': {
          const exposed = [me, ...others].filter(q => q.alive && q.cards.some(c => c.up && (c.t === 'agent' || c.t === 'kingpin')) &&
            (q.id === me.id || B.b[q.id].score <= -2));
          if (exposed.length) return { card, target: exposed[0].id };
          break;
        }
        case 'blackmail': {
          if (rnd() < 0.3) {
            const c = others.filter(q => E.faceDown(q).length);
            if (c.length >= 2) {
              const [a, b] = c.sort(() => rnd() - 0.5);
              return { card, picks: [{ target: a.id, slot: pick(E.faceDown(a)) }, { target: b.id, slot: pick(E.faceDown(b)) }] };
            }
          }
          break;
        }
        default: break;
      }
    }
    return null;
  }

  function chooseAction(s, me, B) {
    const legal = E.legalActions(s, me);
    if (!legal.length) return { type: 'skip' };
    const ranked = bestEnemies(s, me, B);
    const best = ranked[0];
    const late = s.turnCount > s.players.length * 2;

    if (legal.includes('shoot')) {
      const sc = B.b[me.aim] ? B.b[me.aim].score : 0;
      if (sc >= 2 || (sc >= 1 && (late || rnd() < 0.35)) || (late && sc > 0 && rnd() < 0.3)) return { type: 'shoot' };
    }
    if (legal.includes('gun') && best && !onlyLeaderLeft(me)) {
      if (best.sc >= 1.9 || (best.sc >= 0.9 && rnd() < 0.5) || (late && best.sc > 0.3 && rnd() < 0.4)) {
        return { type: 'gun', slot: flipSlot(me), target: best.q.id };
      }
    }
    if (legal.includes('investigate') && rnd() < 0.85) {
      const a = investigateTarget(s, me, B);
      if (a) return a;
    }
    if (legal.includes('equip') && !onlyLeaderLeft(me) && me.equips.length === 0) return { type: 'equip', slot: flipSlot(me) };
    if (legal.includes('investigate')) { const a = investigateTarget(s, me, B); if (a) return a; }
    if (legal.includes('gun') && best) return { type: 'gun', slot: flipSlot(me), target: best.q.id };
    if (legal.includes('shoot') && B.b[me.aim] && B.b[me.aim].score >= 0) return { type: 'shoot' };
    if (legal.includes('equip')) return { type: 'equip', slot: flipSlot(me) };
    if (legal.includes('investigate')) {
      const q = s.players.find(x => x.alive && x.id !== me.id && E.faceDown(x).length);
      return { type: 'investigate', target: q.id, slot: E.faceDown(q)[0] };
    }
    if (legal.includes('shoot')) return { type: 'shoot' };
    return { type: legal[0], slot: flipSlot(me), target: best && best.q.id };
  }

  // ---------- 反應時間 ----------
  function react(s, me, B) {
    const w = s.window;
    const has = c => me.equips.includes(c);
    const allyOrMe = id => id === me.id || (B.b[id] && B.b[id].score <= -1);
    if (w.kind === 'aim' || w.kind === 'shoot') {
      const sub = P(s, w.data.pid);
      const tgt = sub && sub.aim;
      if (tgt && allyOrMe(tgt) && sub.id !== me.id) {
        if (w.kind === 'shoot' && has('smoke') && s.shot && !s.shot.missed) return { card: 'smoke' };
        if (has('restrain')) return { card: 'restrain' };
      }
    }
    if (w.kind === 'death' && has('defib') && allyOrMe(w.data.pid)) return { card: 'defib' };
    if (w.kind === 'investigate' && w.data.pid !== me.id) {
      if (has('wiretap')) return { card: 'wiretap' };
      if (has('polygraph') && rnd() < 0.5) return { card: 'polygraph' };
    }
    return null;
  }

  // ---------- 主函式：回傳下一步 ----------
  function decide(s, pid) {
    const me = P(s, pid);
    if (!me) return null;
    if (s.phase === 'arrange') return me.arranged ? null : { kind: 'arrange', order: [0, 1, 2].sort(() => rnd() - 0.5) };
    if (s.phase !== 'play' || !me.alive) return null;
    const B = beliefs(s, me);

    if (s.prompt && s.prompt.pid === pid) {
      const pr = s.prompt;
      if (pr.kind === 'keep') {
        const pref = ['smoke', 'defib', 'restrain', 'taser', 'serum', 'audit', 'cctv', 'frame', 'wiretap', 'polygraph', 'dog', 'bag', 'flash', 'blackmail', 'coffee', 'metal'];
        const keep = pref.find(c => me.equips.includes(c)) || me.equips[0];
        return { kind: 'answer', args: { keep } };
      }
      if (pr.kind === 'reaim') {
        const ex = pr.mustChange ? [me.aim] : [];
        const r = bestEnemies(s, me, B, ex);
        if (!pr.forced) {
          const cur = B.b[me.aim] ? B.b[me.aim].score : 0;
          if (!r.length || r[0].sc <= cur + 0.5) return { kind: 'answer', args: { keep: true } };
        }
        return { kind: 'answer', args: { target: r[0].q.id } };
      }
    }
    if (s.window) {
      if (s.window.passed.includes(pid)) return null;
      const c = react(s, me, B);
      return c ? { kind: 'play', args: c } : { kind: 'pass' };
    }
    if (!E.idle(s)) return null;
    const myTurn = s.players[s.turn].id === pid;
    const c = idleCard(s, me, B, myTurn);
    if (c) return { kind: 'play', args: c };
    if (myTurn) return { kind: 'act', action: chooseAction(s, me, B) };
    return null;
  }

  // 套用到引擎；失敗時用保底動作避免卡住
  function apply(s, pid, d, now) {
    if (!d) return { ok: true };
    let r;
    if (d.kind === 'arrange') r = E.arrange(s, pid, d.order);
    else if (d.kind === 'answer') r = E.answer(s, pid, d.args, now);
    else if (d.kind === 'pass') r = E.pass(s, pid, now);
    else if (d.kind === 'play') {
      r = E.play(s, pid, d.args, now);
      if (!r.ok && s.window) r = E.pass(s, pid, now);
    } else if (d.kind === 'act') {
      r = E.act(s, pid, d.action, now);
      if (!r.ok) {
        const me = P(s, pid);
        for (const t of E.legalActions(s, me).concat(['skip'])) {
          const q = s.players.find(x => x.alive && x.id !== pid && E.faceDown(x).length);
          const tg = s.players.find(x => x.alive && x.id !== pid);
          r = E.act(s, pid, { type: t, slot: E.faceDown(me)[0], target: t === 'investigate' ? q && q.id : tg && tg.id }, now);
          if (r.ok) break;
        }
      }
    }
    if (r && !r.ok && s.prompt && s.prompt.pid === pid) {
      const me = P(s, pid);
      if (s.prompt.kind === 'keep') r = E.answer(s, pid, { keep: me.equips[0] }, now);
      else {
        const tg = s.players.find(x => x.alive && x.id !== pid && !(s.prompt.mustChange && x.id === me.aim));
        r = E.answer(s, pid, tg ? { target: tg.id } : { keep: true }, now);
      }
    }
    return r || { ok: true };
  }

  // 這位電腦現在是否需要做事（主機用來排程）
  function needs(s, pid) {
    const me = P(s, pid);
    if (!me) return null;
    if (s.phase === 'arrange') return me.arranged ? null : 'arrange';
    if (s.phase !== 'play' || !me.alive) return null;
    if (s.prompt) return s.prompt.pid === pid ? 'prompt' : null;
    if (s.window) return s.window.passed.includes(pid) ? null : 'window';
    if (E.idle(s)) {
      if (s.players[s.turn].id === pid) return 'turn';
      if (me.equips.some(c => c === 'taser' || c === 'coffee')) return 'idle';
    }
    return null;
  }

  const api = { decide, apply, needs, beliefs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Bot = api;
})(typeof window !== 'undefined' ? window : globalThis);
