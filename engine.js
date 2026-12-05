/* 無間風雲 — 遊戲引擎（主機端權威狀態，純資料，可序列化） */
(function (root) {
  'use strict';

  const WINDOW_MS = 5000; // 預設值；主持人可在大廳改
  const WINDOW_CHOICES = [3000, 5000, 8000];

  const ROLE = {
    agent: { name: '探長', team: 'police' },
    kingpin: { name: '主謀', team: 'gang' },
    good: { name: '盡忠', team: 'police' },
    bad: { name: '變節', team: 'gang' },
  };

  const EQUIP = {
    coffee:    { name: '咖啡', min: 4, when: 'idle', desc: '在當前玩家的回合結束後，直接輪到你的回合（跳過中間所有玩家）。' },
    metal:     { name: '金屬探測器', min: 4, when: 'idle', desc: '選擇一名玩家，秘密查看他手上的裝備卡。' },
    restrain:  { name: '禁制令', min: 4, when: ['aim', 'shoot'], desc: '當一名玩家「瞄準」或準備「射擊」時打出，強制他立即更改瞄準的目標。' },
    serum:     { name: '誠實藥劑', min: 4, when: 'idle', desc: '選擇一名玩家，強制他翻開所有面朝下的底蘊牌。' },
    dog:       { name: '警犬', min: 4, when: 'idle', desc: '選擇一名玩家，隨機翻開他的一張底蘊牌。' },
    bag:       { name: '證物袋', min: 4, when: 'idle', desc: '選擇一名玩家，直接拿取他手上的裝備卡。' },
    frame:     { name: '偽造罪證', min: 4, when: 'idle', desc: '放在一名玩家面前：他的盡忠牌視為變節、變節視為盡忠（首領牌不變）。' },
    smoke:     { name: '煙霧彈', min: 4, when: ['shoot'], desc: '當有人執行「射擊」時打出，使該次射擊無效。' },
    wiretap:   { name: '竊聽器', min: 4, when: ['investigate'], desc: '當有玩家執行「調查」時打出，你也同時查看那張被調查的牌。' },
    polygraph: { name: '測謊機', min: 4, when: ['investigate'], desc: '在一名玩家剛被「調查」後打出，將剛才被查看的那張牌翻開。' },
    flash:     { name: '閃光彈', min: 4, when: 'idle', desc: '選擇一名玩家，將他所有已翻開的底蘊牌蓋回，並打亂位置。' },
    audit:     { name: '稽核報告', min: 5, when: 'idle', desc: '選擇兩名玩家，秘密查看他們各一張底蘊牌。' },
    cctv:      { name: '閉路電視', min: 5, when: 'idle', desc: '選擇一名玩家，查看他所有的底蘊牌，並展示給另一名玩家。' },
    defib:     { name: '心臟除顫器', min: 5, when: ['death'], desc: '在一名玩家中槍淘汰時打出，取消他的淘汰。' },
    blackmail: { name: '勒索信', min: 5, when: 'idle', desc: '選擇其他兩名玩家（不含自己），交換他們各一張底蘊牌（保持原本正反面）。' },
    taser:     { name: '電槍', min: 7, when: 'idle', desc: '選擇一名持槍玩家，奪走他的手槍並立即瞄準一名玩家（免翻底蘊牌，本回合不可用這把槍射擊）。' },
  };

  const SETUP = {
    4: { guns: 2, good: 5, bad: 5 },
    5: { guns: 3, good: 7, bad: 7 },
    6: { guns: 3, good: 8, bad: 9, randomSplit: true },
    7: { guns: 4, good: 10, bad: 10 },
    8: { guns: 4, good: 11, bad: 11 },
  };

  const SLOT = ['A', 'B', 'C'];

  // ---------- 小工具 ----------
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function P(s, id) { return s.players.find(p => p.id === id); }
  function aliveList(s) { return s.players.filter(p => p.alive); }
  function nm(s, id) { const p = P(s, id); return p ? p.name : '?'; }
  function log(s, text) { s.log.push({ n: ++s.seq, text }); if (s.log.length > 150) s.log.shift(); }
  function ev(s, type, data) {
    s.events = s.events || [];
    s.events.push(Object.assign({ n: ++s.seq, type }, data || {}));
    if (s.events.length > 40) s.events.shift();
  }
  // show：讓手機當下跳出卡面 { who, title, cards:[{t, slot}] }
  function note(s, pid, text, show) {
    (s.notes[pid] = s.notes[pid] || []).push(Object.assign({ n: ++s.seq, turn: s.turnCount || 0, text }, show ? { show } : {}));
    if (s.notes[pid].length > 60) s.notes[pid].shift();
  }
  function learn(s, pid, tid, slot) {
    const t = P(s, tid); if (!t || pid === tid) return;
    const k = (s.know[pid] = s.know[pid] || {});
    (k[tid] = k[tid] || {})[slot] = t.cards[slot].t;
  }
  function forgetAll(s, tid) { Object.values(s.know || {}).forEach(k => { delete k[tid]; }); }
  function hasCard(p, t) { return p.cards.some(c => c.t === t); }
  function isLeader(p) { return hasCard(p, 'agent') || hasCard(p, 'kingpin'); }
  function faceDown(p) { return p.cards.map((c, i) => (c.up ? -1 : i)).filter(i => i >= 0); }
  function roleName(t) { return ROLE[t].name; }
  function err(text) { return { ok: false, error: text }; }
  const OK = { ok: true };

  function identity(p) {
    const a = hasCard(p, 'agent'), k = hasCard(p, 'kingpin');
    if (a && k) return 'both';
    if (a) return 'agent';
    if (k) return 'kingpin';
    let g = 0, b = 0;
    for (const c of p.cards) {
      let good = c.t === 'good';
      if (p.framed) good = !good;
      if (good) g++; else b++;
    }
    return g > b ? 'good' : 'bad';
  }
  function teamOf(idn) {
    if (idn === 'agent' || idn === 'good') return 'police';
    if (idn === 'kingpin' || idn === 'bad') return 'gang';
    return 'solo';
  }
  const IDN_NAME = { agent: '探長（警方首領）', kingpin: '主謀（集團首領）', good: '盡忠警察', bad: '變節集團', both: '雙首領（單獨獲勝）' };

  // ---------- 建局 ----------
  function newGame() {
    return { phase: 'lobby', players: [], log: [], notes: {}, seq: 0, queue: [], prompt: null, window: null };
  }

  function addPlayer(s, id, name, bot) {
    if (s.phase !== 'lobby') return err('遊戲已開始，無法加入');
    if (P(s, id)) return OK;
    if (s.players.length >= 8) return err('人數已滿（最多 8 人）');
    const p = blankPlayer(id, name);
    if (bot) p.bot = true;
    s.players.push(p);
    return OK;
  }
  const BOT_NAMES = ['阿B', '大D', '肥仔', '阿積', '細佬', '阿鬼', '肥波', '老鼠'];
  function addBot(s) {
    const used = new Set(s.players.map(p => p.name));
    const nmx = BOT_NAMES.map(n => '電腦·' + n).find(n => !used.has(n)) || ('電腦·' + (s.players.length + 1));
    const id = 'bot-' + Math.random().toString(36).slice(2, 8);
    return Object.assign(addPlayer(s, id, nmx, true), { id });
  }
  function blankPlayer(id, name) {
    return { id, name: String(name || '玩家').slice(0, 10), bot: false, cards: [], framed: false, wounds: 0, alive: true, equips: [],
      gun: false, aim: null, aimTurn: -1, noShootTurn: -1, arranged: false };
  }
  function removePlayer(s, id) {
    if (s.phase !== 'lobby') return err('遊戲中不能移除玩家');
    s.players = s.players.filter(p => p.id !== id);
    return OK;
  }
  function movePlayer(s, id, dir) {
    if (s.phase !== 'lobby') return err('遊戲中不能換座位');
    const i = s.players.findIndex(p => p.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= s.players.length) return OK;
    [s.players[i], s.players[j]] = [s.players[j], s.players[i]];
    return OK;
  }
  function shuffleSeats(s) {
    if (s.phase !== 'lobby') return err('遊戲中不能換座位');
    shuffle(s.players);
    return OK;
  }
  function setWindowMs(s, ms) {
    if (!WINDOW_CHOICES.includes(ms)) return err('秒數不正確');
    s.windowMs = ms;
    return OK;
  }
  function renamePlayer(s, id, name) {
    const p = P(s, id); if (!p) return err('找不到玩家');
    p.name = String(name || p.name).slice(0, 10);
    return OK;
  }

  function startGame(s) {
    const n = s.players.length;
    if (n < 4 || n > 8) return err('需要 4–8 名玩家');
    const cfg = SETUP[n];
    let good = cfg.good, bad = cfg.bad;
    if (cfg.randomSplit && Math.random() < 0.5) { good = cfg.bad; bad = cfg.good; }

    // 座位順序 = 大廳排好的順序（主螢幕從上方順時針），不再隨機打亂
    s.players = s.players.map(p => Object.assign(blankPlayer(p.id, p.name), { bot: !!p.bot }));
    s.know = {}; s.lastShot = null;
    s.notes = {}; s.log = []; s.queue = []; s.prompt = null; s.window = null;
    s.shot = null; s.deathCancel = false; s.coffee = null; s.winner = null;

    const others = shuffle([...Array(good).fill('good'), ...Array(bad).fill('bad')]);
    const leaderPile = shuffle(['agent', 'kingpin', ...others.splice(0, n - 2)]);
    s.players.forEach((p, i) => {
      const cs = [leaderPile[i], others.pop(), others.pop()];
      p.cards = shuffle(cs).map(t => ({ t, up: false }));
    });
    s.removedCards = others.length; // 多出的底蘊牌放回盒內

    const pool = Object.keys(EQUIP).filter(k => EQUIP[k].min <= n);
    s.excluded = Object.keys(EQUIP).filter(k => EQUIP[k].min > n);
    s.deck = shuffle(pool);
    s.discard = [];
    s.players.forEach(p => { p.equips.push(s.deck.pop()); });
    s.gunsInCenter = cfg.guns;
    s.gunsTotal = cfg.guns;
    s.n = n;
    s.phase = 'arrange';
    s.turn = 0; s.turnCount = 0;
    log(s, `遊戲開始：${n} 人、手槍 ${cfg.guns} 把、裝備牌 ${pool.length} 張。請在手機上排列底蘊牌位置。`);
    return OK;
  }

  function arrange(s, pid, order) {
    if (s.phase !== 'arrange') return err('現在不是排列階段');
    const p = P(s, pid); if (!p) return err('找不到玩家');
    if (!Array.isArray(order) || order.length !== 3 || [...order].sort().join() !== '0,1,2') return err('排列格式錯誤');
    p.cards = order.map(i => p.cards[i]);
    p.arranged = true;
    if (s.players.every(q => q.arranged)) {
      s.phase = 'play';
      s.turn = Math.floor(Math.random() * s.players.length);
      s.turnCount = 1;
      log(s, `所有人已就位。由 ${s.players[s.turn].name} 先開始。`);
    }
    return OK;
  }

  function backToLobby(s) {
    const keep = s.players.map(p => Object.assign(blankPlayer(p.id, p.name), { bot: !!p.bot }));
    const fresh = newGame();
    fresh.players = keep;
    fresh.seq = s.seq || 0;
    fresh.windowMs = s.windowMs || WINDOW_MS;
    Object.keys(s).forEach(k => delete s[k]);
    Object.assign(s, fresh);
    return OK;
  }

  // ---------- 狀態機 ----------
  function idle(s) { return s.phase === 'play' && !s.prompt && !s.window && s.queue.length === 0; }

  function checkWin(s) {
    if (s.phase !== 'play') return;
    const both = s.players.find(p => p.alive && identity(p) === 'both');
    if (both) return setWinner(s, 'solo', `${both.name} 同時握有探長與主謀，單獨獲勝！`, [both.id]);
    const king = s.players.find(p => hasCard(p, 'kingpin'));
    const agent = s.players.find(p => hasCard(p, 'agent'));
    if (king && !king.alive) return setWinner(s, 'police', `主謀 ${king.name} 出局，盡忠警察獲勝！`);
    if (agent && !agent.alive) return setWinner(s, 'gang', `探長 ${agent.name} 出局，變節集團獲勝！`);
  }
  function setWinner(s, kind, text, ids) {
    const winners = ids || s.players.filter(p => teamOf(identity(p)) === kind).map(p => p.id);
    s.phase = 'over';
    s.queue = []; s.prompt = null; s.window = null;
    ev(s, 'win', { kind });
    s.winner = { kind, text, winners, identities: Object.fromEntries(s.players.map(p => [p.id, identity(p)])) };
    log(s, text);
  }

  function relevantCards(kind) { return Object.keys(EQUIP).filter(k => Array.isArray(EQUIP[k].when) && EQUIP[k].when.includes(kind)); }
  // 只有在相關卡「已公開確定不在任何人手上」時才跳過反應時間，避免洩漏資訊
  function windowPossible(s, kind) {
    return relevantCards(kind).some(k => !s.discard.includes(k) && !s.excluded.includes(k) && s.placedFrame !== k);
  }

  const TASKS = {
    window(s, t, now) {
      if (!windowPossible(s, t.kind)) return;
      const ms = s.windowMs || WINDOW_MS;
      s.window = { kind: t.kind, data: t.data, deadline: now + ms, ms, passed: [] };
      ev(s, 'window', { kind: t.kind });
    },
    keepCheck(s, t) {
      const p = P(s, t.pid);
      if (p && p.alive && p.equips.length > 1) s.prompt = { pid: p.id, kind: 'keep' };
    },
    reaim(s, t) {
      const p = P(s, t.pid);
      if (!p || !p.alive || !p.gun) return;
      const opts = aliveList(s).filter(q => q.id !== p.id && !(t.mustChange && q.id === p.aim));
      if (!opts.length) return;
      s.prompt = { pid: p.id, kind: 'reaim', forced: !!t.forced, mustChange: !!t.mustChange, window: t.window || false };
    },
    postAction(s, t) {
      const p = P(s, t.pid);
      if (p && p.alive && p.gun && p.aim && p.aimTurn < s.turnCount) {
        s.prompt = { pid: p.id, kind: 'reaim', forced: false, optional: true, window: true };
      }
    },
    endTurn(s) {
      const cur = s.players[s.turn];
      let next = -1;
      if (s.coffee) {
        const c = P(s, s.coffee);
        if (c && c.alive && c.id !== cur.id) { next = s.players.indexOf(c); log(s, `【咖啡】生效，輪到 ${c.name}。`); }
        s.coffee = null;
      }
      if (next < 0) {
        for (let k = 1; k <= s.players.length; k++) {
          const i = (s.turn + k) % s.players.length;
          if (s.players[i].alive) { next = i; break; }
        }
      }
      s.turn = next;
      s.turnCount++;
      ev(s, 'turn', { pid: s.players[next].id });
    },
    resolveShot(s, t, now) {
      const sh = s.shot; if (!sh) return;
      const shooter = P(s, sh.shooter);
      const targetId = shooter.aim;
      shooter.gun = false; shooter.aim = null; s.gunsInCenter++;
      s.shot = null;
      s.lastShot = { n: ++s.seq, shooter: shooter.id, target: targetId, hit: !sh.missed };
      if (sh.missed) { log(s, `${shooter.name} 的射擊被煙霧彈干擾，沒有命中。手槍歸還中央。`); return; }
      const tg = P(s, targetId);
      if (!tg || !tg.alive) { log(s, `${shooter.name} 的目標已不在場，手槍歸還中央。`); return; }
      log(s, `砰！${shooter.name} 擊中了 ${tg.name}。手槍歸還中央。`);
      tg.cards.forEach(c => { c.up = true; });
      log(s, `${tg.name} 的底蘊牌全部翻開：${tg.cards.map(c => roleName(c.t)).join('、')}${tg.framed ? '（被偽造罪證）' : ''}`);
      if (isLeader(tg) && tg.wounds === 0) {
        tg.wounds = 1;
        ev(s, 'wound', { pid: tg.id });
        log(s, `${tg.name} 是首領，只是受傷（再中一槍就出局），並抽一張裝備牌。`);
        if (s.deck.length) { tg.equips.push(s.deck.pop()); s.queue.unshift({ k: 'keepCheck', pid: tg.id }); }
      } else {
        s.deathCancel = false;
        s.queue.unshift({ k: 'window', kind: 'death', data: { pid: tg.id } }, { k: 'eliminate', pid: tg.id });
      }
    },
    eliminate(s, t) {
      const p = P(s, t.pid);
      if (!p || !p.alive) return;
      if (s.deathCancel) { s.deathCancel = false; ev(s, 'saved', { pid: p.id }); log(s, `【心臟除顫器】救回了 ${p.name}，他繼續留在場上。`); return; }
      p.alive = false;
      ev(s, 'dead', { pid: p.id });
      if (p.gun) { p.gun = false; p.aim = null; s.gunsInCenter++; }
      p.equips.forEach(e => s.discard.push(e)); p.equips = [];
      if (s.coffee === p.id) s.coffee = null;
      log(s, `${p.name} 出局。`);
      const forced = [];
      s.players.forEach(q => {
        if (q.alive && q.gun && q.aim === p.id) { q.aim = null; forced.push({ k: 'reaim', pid: q.id, forced: true }); }
      });
      s.queue.unshift(...forced);
    },
  };

  function run(s, now) {
    while (s.phase === 'play' && !s.prompt && !s.window && s.queue.length) {
      const t = s.queue.shift();
      TASKS[t.k](s, t, now);
      checkWin(s);
    }
  }

  // ---------- 玩家行動 ----------
  function flipOwn(s, p, slot) {
    const fd = faceDown(p);
    if (!fd.length) return true;
    if (!fd.includes(slot)) return false;
    p.cards[slot].up = true;
    ev(s, 'flip', { pid: p.id });
    log(s, `${p.name} 翻開 ${SLOT[slot]} 牌：${roleName(p.cards[slot].t)}`);
    return true;
  }

  function legalActions(s, p) {
    const out = [];
    if (s.players.some(q => q.alive && q.id !== p.id && faceDown(q).length)) out.push('investigate');
    if (s.deck.length) out.push('equip');
    if (!p.gun && s.gunsInCenter > 0) out.push('gun');
    if (p.gun && p.aim && p.noShootTurn !== s.turnCount) out.push('shoot');
    return out;
  }

  function act(s, pid, a, now) {
    if (s.phase !== 'play') return err('遊戲尚未進行中');
    if (!idle(s)) return err('請等待目前的結算完成');
    const p = P(s, pid);
    if (!p || !p.alive) return err('你已出局');
    if (s.players[s.turn].id !== pid) return err('還沒輪到你');
    a = a || {};
    switch (a.type) {
      case 'investigate': {
        const tg = P(s, a.target);
        if (!tg || !tg.alive || tg.id === pid) return err('調查對象不正確');
        if (!faceDown(tg).includes(a.slot)) return err('只能調查面朝下的牌');
        note(s, pid, `你調查了 ${tg.name} 的 ${SLOT[a.slot]} 牌：${roleName(tg.cards[a.slot].t)}`,
          { title: '調查結果', who: tg.name, cards: [{ t: tg.cards[a.slot].t, slot: a.slot }] });
        learn(s, pid, tg.id, a.slot);
        log(s, `${p.name} 調查了 ${tg.name} 的 ${SLOT[a.slot]} 牌。`);
        ev(s, 'investigate', { pid, target: tg.id });
        s.queue.push({ k: 'window', kind: 'investigate', data: { pid, target: tg.id, slot: a.slot } },
          { k: 'postAction', pid }, { k: 'endTurn' });
        break;
      }
      case 'equip': {
        if (!s.deck.length) return err('裝備牌庫已空');
        if (faceDown(p).length && !faceDown(p).includes(a.slot)) return err('請選一張自己面朝下的牌翻開');
        flipOwn(s, p, a.slot);
        p.equips.push(s.deck.pop());
        log(s, `${p.name} 取得一張裝備牌。`);
        ev(s, 'draw', { pid });
        s.queue.push({ k: 'keepCheck', pid }, { k: 'postAction', pid }, { k: 'endTurn' });
        break;
      }
      case 'gun': {
        if (p.gun) return err('你已經有手槍');
        if (s.gunsInCenter <= 0) return err('中央沒有手槍了');
        const tg = P(s, a.target);
        if (!tg || !tg.alive || tg.id === pid) return err('瞄準對象不正確');
        if (faceDown(p).length && !faceDown(p).includes(a.slot)) return err('請選一張自己面朝下的牌翻開');
        flipOwn(s, p, a.slot);
        s.gunsInCenter--;
        p.gun = true; p.aim = tg.id; p.aimTurn = s.turnCount;
        log(s, `${p.name} 拿起手槍，瞄準 ${tg.name}！`);
        ev(s, 'gun', { pid, target: tg.id });
        s.queue.push({ k: 'window', kind: 'aim', data: { pid } }, { k: 'postAction', pid }, { k: 'endTurn' });
        break;
      }
      case 'shoot': {
        if (!p.gun || !p.aim) return err('你沒有瞄準中的手槍');
        if (p.noShootTurn === s.turnCount) return err('電槍奪來的槍本回合不能射擊');
        s.shot = { shooter: pid, missed: false };
        log(s, `${p.name} 準備對 ${nm(s, p.aim)} 開槍！`);
        ev(s, 'declare', { pid, target: p.aim });
        s.queue.push({ k: 'window', kind: 'shoot', data: { pid } }, { k: 'resolveShot' }, { k: 'endTurn' });
        break;
      }
      case 'skip': {
        if (legalActions(s, p).length) return err('還有可以執行的行動');
        log(s, `${p.name} 沒有可執行的行動，跳過回合。`);
        s.queue.push({ k: 'postAction', pid }, { k: 'endTurn' });
        break;
      }
      default: return err('未知的行動');
    }
    run(s, now);
    return OK;
  }

  // ---------- 提示回應 ----------
  function answer(s, pid, a, now) {
    const pr = s.prompt;
    if (!pr || pr.pid !== pid) return err('目前沒有需要你回應的事');
    const p = P(s, pid);
    a = a || {};
    if (pr.kind === 'keep') {
      if (!p.equips.includes(a.keep)) return err('請選擇要保留的裝備');
      p.equips.filter(e => e !== a.keep).forEach(e => s.discard.push(e));
      p.equips = [a.keep];
      log(s, `${p.name} 裝備超過上限，棄掉一張。`);
    } else if (pr.kind === 'reaim') {
      if (a.keep) {
        if (pr.forced) return err('必須選擇新目標');
      } else {
        const tg = P(s, a.target);
        if (!tg || !tg.alive || tg.id === pid) return err('瞄準對象不正確');
        if (pr.mustChange && tg.id === p.aim) return err('必須換一個目標');
        const changed = tg.id !== p.aim;
        p.aim = tg.id; p.aimTurn = s.turnCount;
        log(s, `${p.name} 改為瞄準 ${tg.name}。`);
        ev(s, 'aim', { pid, target: tg.id });
        if (changed && pr.window) s.queue.unshift({ k: 'window', kind: 'aim', data: { pid } });
      }
    } else return err('未知的提示');
    s.prompt = null;
    run(s, now);
    return OK;
  }

  // ---------- 反應時間 ----------
  function pass(s, pid, now) {
    const w = s.window; if (!w) return OK;
    // 固定時間結束，不因大家都略過而提早關閉（避免從暫停長短推出誰有卡）
    if (!w.passed.includes(pid)) w.passed.push(pid);
    return OK;
  }
  function tick(s, now) {
    if (s.window && now >= s.window.deadline) { s.window = null; run(s, now); return true; }
    return false;
  }

  // ---------- 使用裝備 ----------
  function play(s, pid, a, now) {
    if (s.phase !== 'play') return err('遊戲尚未進行中');
    const p = P(s, pid);
    if (!p || !p.alive) return err('你已出局');
    a = a || {};
    const card = a.card;
    const def = EQUIP[card];
    if (!def || !p.equips.includes(card)) return err('你沒有這張裝備');
    const w = s.window;
    if (def.when === 'idle') {
      if (!idle(s)) return err('現在不能使用這張卡（等待結算中）');
    } else if (!w || !def.when.includes(w.kind)) return err('現在不是這張卡的使用時機');

    const alive = id => { const q = P(s, id); return q && q.alive ? q : null; };
    let fx = null; const tasks = [];
    switch (card) {
      case 'coffee': {
        if (s.players[s.turn].id === pid) return err('不能在自己的回合使用咖啡');
        fx = () => { s.coffee = pid; log(s, `${p.name} 喝了【咖啡】：本回合結束後直接輪到他。`); };
        break;
      }
      case 'metal': {
        const tg = alive(a.target); if (!tg || tg.id === pid) return err('對象不正確');
        fx = () => {
          log(s, `${p.name} 用【金屬探測器】掃描 ${tg.name}。`);
          note(s, pid, `金屬探測器：${tg.name} 的裝備是 ${tg.equips.length ? tg.equips.map(e => EQUIP[e].name).join('、') : '（沒有裝備）'}`,
            { title: '金屬探測器', who: tg.name, equips: tg.equips.slice() });
        };
        break;
      }
      case 'serum': {
        const tg = alive(a.target); if (!tg) return err('對象不正確');
        if (!faceDown(tg).length) return err('他的牌已全部翻開');
        fx = () => {
          tg.cards.forEach(c => { c.up = true; });
          ev(s, 'reveal', { pid: tg.id });
          log(s, `${p.name} 對 ${tg.name} 用【誠實藥劑】：${tg.cards.map(c => roleName(c.t)).join('、')}`);
        };
        break;
      }
      case 'dog': {
        const tg = alive(a.target); if (!tg) return err('對象不正確');
        const fd = faceDown(tg); if (!fd.length) return err('他沒有面朝下的牌');
        fx = () => {
          const i = fd[Math.floor(Math.random() * fd.length)];
          tg.cards[i].up = true;
          log(s, `${p.name} 放出【警犬】，翻開 ${tg.name} 的 ${SLOT[i]} 牌：${roleName(tg.cards[i].t)}`);
        };
        break;
      }
      case 'bag': {
        const tg = alive(a.target); if (!tg || tg.id === pid) return err('對象不正確');
        if (!tg.equips.length) return err('他沒有裝備卡');
        fx = () => {
          const e = tg.equips.shift();
          p.equips.push(e);
          log(s, `${p.name} 用【證物袋】拿走 ${tg.name} 的裝備卡。`);
          note(s, pid, `證物袋：你從 ${tg.name} 拿到【${EQUIP[e].name}】`, { title: '證物袋', who: tg.name, equips: [e] });
          note(s, tg.id, `你的【${EQUIP[e].name}】被 ${p.name} 用證物袋拿走了`);
          tasks.push({ k: 'keepCheck', pid });
        };
        break;
      }
      case 'frame': {
        const tg = alive(a.target); if (!tg) return err('對象不正確');
        fx = () => {
          tg.framed = !tg.framed;
          s.placedFrame = 'frame';
          log(s, `${p.name} 把【偽造罪證】放在 ${tg.name} 面前：他的盡忠與變節互換身分。`);
        };
        break;
      }
      case 'flash': {
        const tg = alive(a.target); if (!tg) return err('對象不正確');
        if (!tg.cards.some(c => c.up)) return err('他沒有翻開的牌');
        fx = () => {
          tg.cards.forEach(c => { c.up = false; });
          shuffle(tg.cards);
          forgetAll(s, tg.id);
          log(s, `${p.name} 對 ${tg.name} 丟出【閃光彈】：他的牌全部蓋回並打亂位置。`);
        };
        break;
      }
      case 'audit': {
        const ps = Array.isArray(a.picks) ? a.picks : [];
        if (ps.length !== 2) return err('請選兩名玩家');
        const t1 = alive(ps[0].target), t2 = alive(ps[1].target);
        if (!t1 || !t2 || t1.id === t2.id || t1.id === pid || t2.id === pid) return err('請選兩名不同的其他玩家');
        if (![0, 1, 2].includes(ps[0].slot) || ![0, 1, 2].includes(ps[1].slot)) return err('請選牌的位置');
        fx = () => {
          log(s, `${p.name} 用【稽核報告】查看 ${t1.name} 與 ${t2.name} 各一張牌。`);
          [[t1, ps[0].slot], [t2, ps[1].slot]].forEach(([t, sl]) => {
            note(s, pid, `稽核報告：${t.name} 的 ${SLOT[sl]} 牌是 ${roleName(t.cards[sl].t)}`,
              { title: '稽核報告', who: t.name, cards: [{ t: t.cards[sl].t, slot: sl }] });
            learn(s, pid, t.id, sl);
          });
        };
        break;
      }
      case 'cctv': {
        const tg = alive(a.target), vw = alive(a.viewer);
        if (!tg || !vw || tg.id === pid || vw.id === pid || tg.id === vw.id) return err('對象不正確');
        fx = () => {
          const txt = `${tg.name} 的底蘊牌：${tg.cards.map((c, i) => `${SLOT[i]} ${roleName(c.t)}`).join('、')}${tg.framed ? '（被偽造罪證）' : ''}`;
          log(s, `${p.name} 調出【閉路電視】查看 ${tg.name}，並給 ${vw.name} 看。`);
          const cs = tg.cards.map((c, i) => ({ t: c.t, slot: i }));
          note(s, pid, `閉路電視：${txt}`, { title: '閉路電視', who: tg.name, cards: cs, framed: tg.framed });
          note(s, vw.id, `${p.name} 給你看閉路電視：${txt}`, { title: `${p.name} 給你看閉路電視`, who: tg.name, cards: cs, framed: tg.framed });
          [0, 1, 2].forEach(i => { learn(s, pid, tg.id, i); learn(s, vw.id, tg.id, i); });
        };
        break;
      }
      case 'blackmail': {
        const ps = Array.isArray(a.picks) ? a.picks : [];
        if (ps.length !== 2) return err('請選兩名玩家');
        const t1 = alive(ps[0].target), t2 = alive(ps[1].target);
        if (!t1 || !t2 || t1.id === t2.id || t1.id === pid || t2.id === pid) return err('請選兩名不同的其他玩家');
        if (![0, 1, 2].includes(ps[0].slot) || ![0, 1, 2].includes(ps[1].slot)) return err('請選牌的位置');
        fx = () => {
          const c1 = t1.cards[ps[0].slot], c2 = t2.cards[ps[1].slot];
          t1.cards[ps[0].slot] = c2; t2.cards[ps[1].slot] = c1;
          Object.values(s.know).forEach(k => {
            const a1 = k[t1.id] && k[t1.id][ps[0].slot], a2 = k[t2.id] && k[t2.id][ps[1].slot];
            if (k[t1.id]) delete k[t1.id][ps[0].slot];
            if (k[t2.id]) delete k[t2.id][ps[1].slot];
            if (a1) (k[t2.id] = k[t2.id] || {})[ps[1].slot] = a1;
            if (a2) (k[t1.id] = k[t1.id] || {})[ps[0].slot] = a2;
          });
          log(s, `${p.name} 寄出【勒索信】：交換 ${t1.name} 的 ${SLOT[ps[0].slot]} 牌與 ${t2.name} 的 ${SLOT[ps[1].slot]} 牌。`);
          note(s, t1.id, `勒索信：你的 ${SLOT[ps[0].slot]} 牌換成了 ${roleName(c2.t)}`, { title: '勒索信：你的牌被換了', who: '你', cards: [{ t: c2.t, slot: ps[0].slot }] });
          note(s, t2.id, `勒索信：你的 ${SLOT[ps[1].slot]} 牌換成了 ${roleName(c1.t)}`, { title: '勒索信：你的牌被換了', who: '你', cards: [{ t: c1.t, slot: ps[1].slot }] });
        };
        break;
      }
      case 'taser': {
        if (p.gun) return err('你已經有手槍，不能用電槍');
        const fr = alive(a.from); if (!fr || !fr.gun || fr.id === pid) return err('請選一名持槍玩家');
        const tg = alive(a.target); if (!tg || tg.id === pid) return err('瞄準對象不正確');
        fx = () => {
          fr.gun = false; fr.aim = null;
          p.gun = true; p.aim = tg.id; p.aimTurn = s.turnCount; p.noShootTurn = s.turnCount;
          ev(s, 'aim', { pid, target: tg.id });
          log(s, `${p.name} 用【電槍】電倒 ${fr.name}，奪下手槍瞄準 ${tg.name}！`);
          tasks.push({ k: 'window', kind: 'aim', data: { pid } });
        };
        break;
      }
      case 'restrain': {
        const sub = alive(w.data.pid);
        if (!sub || !sub.gun) return err('對方沒有持槍');
        const opts = aliveList(s).filter(q => q.id !== sub.id && q.id !== sub.aim);
        if (!opts.length) return err('對方沒有其他目標可換');
        fx = () => {
          log(s, `${p.name} 亮出【禁制令】：${sub.name} 必須更換瞄準目標！`);
          tasks.push({ k: 'reaim', pid: sub.id, forced: true, mustChange: true });
        };
        break;
      }
      case 'smoke': {
        if (!s.shot || s.shot.missed) return err('已經沒有作用');
        fx = () => { s.shot.missed = true; log(s, `${p.name} 丟出【煙霧彈】！`); };
        break;
      }
      case 'wiretap': {
        const d = w.data;
        fx = () => {
          const tg = P(s, d.target);
          log(s, `${p.name} 啟動【竊聽器】，也看到了那張牌。`);
          note(s, pid, `竊聽器：${tg.name} 的 ${SLOT[d.slot]} 牌是 ${roleName(tg.cards[d.slot].t)}`,
            { title: '竊聽器', who: tg.name, cards: [{ t: tg.cards[d.slot].t, slot: d.slot }] });
          learn(s, pid, tg.id, d.slot);
        };
        break;
      }
      case 'polygraph': {
        const d = w.data; const tg = P(s, d.target);
        if (tg.cards[d.slot].up) return err('那張牌已經翻開了');
        fx = () => {
          tg.cards[d.slot].up = true;
          log(s, `${p.name} 拿出【測謊機】：${tg.name} 的 ${SLOT[d.slot]} 牌翻開，是 ${roleName(tg.cards[d.slot].t)}！`);
        };
        break;
      }
      case 'defib': {
        if (s.deathCancel) return err('已經有人救了');
        fx = () => { s.deathCancel = true; log(s, `${p.name} 拿出【心臟除顫器】！`); };
        break;
      }
      default: return err('未知的裝備');
    }

    p.equips.splice(p.equips.indexOf(card), 1);
    if (card !== 'frame') s.discard.push(card);
    ev(s, 'card', { card, pid, target: a.target || null });
    fx();
    if (w) {
      s.window = null;
      s.queue.unshift(...tasks, { k: 'window', kind: w.kind, data: w.data });
    } else {
      s.queue.unshift(...tasks);
    }
    checkWin(s);
    run(s, now);
    return OK;
  }

  // ---------- 視圖 ----------
  function windowDesc(s) {
    const w = s.window; if (!w) return '';
    const d = w.data;
    if (w.kind === 'aim') { const p = P(s, d.pid); return `${p.name} 瞄準了 ${nm(s, p.aim)}`; }
    if (w.kind === 'shoot') { const p = P(s, d.pid); return `${p.name} 準備射擊 ${nm(s, p.aim)}`; }
    if (w.kind === 'death') return `${nm(s, d.pid)} 即將被淘汰`;
    if (w.kind === 'investigate') return `${nm(s, d.pid)} 調查了 ${nm(s, d.target)} 的 ${SLOT[d.slot]} 牌`;
    return '';
  }

  function publicView(s, now) {
    const over = s.phase === 'over';
    return {
      phase: s.phase,
      n: s.players.length,
      players: s.players.map(p => ({
        id: p.id, name: p.name, bot: !!p.bot, alive: p.alive, wounds: p.wounds, framed: p.framed,
        equipCount: p.equips.length, gun: p.gun, aim: p.aim, arranged: p.arranged,
        cards: p.cards.map(c => (c.up || over ? { up: c.up, t: c.t } : { up: false })),
      })),
      current: s.phase === 'play' || over ? (s.players[s.turn] || {}).id : null,
      turnCount: s.turnCount || 0,
      guns: s.gunsInCenter, gunsTotal: s.gunsTotal,
      deck: s.deck ? s.deck.length : 0,
      discard: s.discard || [], excluded: s.excluded || [],
      coffee: s.coffee || null,
      idle: idle(s),
      windowMs: s.windowMs || WINDOW_MS,
      window: s.window ? { ms: s.window.ms || WINDOW_MS, kind: s.window.kind, desc: windowDesc(s), remaining: Math.max(0, s.window.deadline - now),
        passed: s.window.passed.length, total: aliveList(s).length, passedIds: s.window.passed.slice() } : null,
      waiting: s.prompt ? { pid: s.prompt.pid, kind: s.prompt.kind, name: nm(s, s.prompt.pid) } : null,
      shooting: s.shot ? s.shot.shooter : null,
      log: s.log.slice(-50),
      winner: s.winner || null,
      lastShot: s.lastShot || null,
      events: (s.events || []).slice(-25),
    };
  }

  function playerView(s, pid, now) {
    const v = publicView(s, now);
    const p = P(s, pid);
    if (!p) return v;
    v.me = {
      id: p.id, name: p.name, alive: p.alive, arranged: p.arranged,
      cards: p.cards.map(c => ({ t: c.t, up: c.up })),
      equips: p.equips.slice(),
      identity: p.cards.length === 3 ? identity(p) : null,
      framed: p.framed,
      notes: (s.notes[pid] || []).slice(-30),
      prompt: s.prompt && s.prompt.pid === pid ? Object.assign({}, s.prompt, { aim: p.aim }) : null,
      noShoot: p.noShootTurn === s.turnCount,
      myTurn: v.idle && v.current === pid && p.alive,
      legal: s.phase === 'play' ? legalActions(s, p) : [],
      know: (s.know && s.know[pid]) || {},
    };
    return v;
  }

  const api = {
    WINDOW_MS, WINDOW_CHOICES, setWindowMs, ROLE, EQUIP, SETUP, SLOT, IDN_NAME, teamOf, identity,
    newGame, addPlayer, addBot, removePlayer, movePlayer, shuffleSeats, legalActions, faceDown, isLeader, renamePlayer, startGame, arrange, backToLobby,
    act, answer, pass, tick, play, publicView, playerView, idle,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
