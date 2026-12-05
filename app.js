/* 無間風雲 — 主機畫面 / 手機介面 / 連線 */
(function () {
  'use strict';
  const E = window.Engine;
  const Q = new URLSearchParams(location.search);
  const LOCAL = Q.has('local');           // 同一台電腦多分頁測試用（BroadcastChannel）
  const PREFIX = 'wjfy-room-';
  const app = document.getElementById('app');
  const SFX = window.Sound || { play() {}, card() {}, toggle() { return false; }, on: false };
  const sndLabel = () => '音效：' + (SFX.on ? '開' : '關');

  // ---------- 小工具 ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rid = (n, set) => { set = set || 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let o = ''; for (let i = 0; i < n; i++) o += set[Math.floor(Math.random() * set.length)]; return o; };
  const loadJSON = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  let toastTimer;
  function toast(text) {
    const t = document.getElementById('toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* ignore */ } }
  const baseURL = () => location.origin + location.pathname;
  const SLOT = E.SLOT;
  const RN = t => E.ROLE[t].name;
  const roleTeam = t => E.ROLE[t].team;

  const PISTOL_SYMBOL = `<symbol id="pistol" viewBox="0 0 100 58">
      <path d="M13 21 H39 L41 28 L34 53 Q33 57 29 57 H12 Q7.5 57 8.5 52.5 Z" fill="url(#p-grip)" stroke="#140c06" stroke-width="1"/>
      <path d="M15 25 H34 L29 50 H13 Z" fill="none" stroke="rgba(255,220,180,.10)" stroke-width="1"/>
      <rect x="11" y="18" width="74" height="9" rx="1.5" fill="url(#g-frame)"/>
      <path d="M43 27 v4 q0 9 9 9 h5 q6 0 6 -9 v-4" fill="none" stroke="url(#g-frame)" stroke-width="3"/>
      <path d="M51 27 q-1 6 2.5 9.5" fill="none" stroke="#15171b" stroke-width="2.6" stroke-linecap="round"/>
      <rect x="5" y="4.5" width="91" height="15" rx="2.2" fill="url(#g-steel)" stroke="#3d434d" stroke-width=".8"/>
      <g stroke="rgba(0,0,0,.35)" stroke-width="1.1">${[12, 15, 18, 21, 24, 27].map(x => `<line x1="${x}" y1="7" x2="${x}" y2="17"/>`).join('')}</g>
      <rect x="46" y="7.5" width="17" height="5.5" rx="1" fill="#262a31"/>
      <rect x="95" y="8.5" width="4.5" height="7.5" rx=".8" fill="#2f343c"/>
      <rect x="88" y="1.8" width="4" height="3.2" fill="#2a2e35"/><rect x="8" y="1.6" width="6" height="3.4" fill="#2a2e35"/>
      <path d="M5 8 L1.5 3.5 H5.5 L8 7 Z" fill="#2a2e35"/>
      <rect x="5" y="4.5" width="91" height="3" rx="1.5" fill="rgba(255,255,255,.35)"/>
    </symbol>`;
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="g-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f4f7"/><stop offset=".5" stop-color="#a7afbb"/><stop offset="1" stop-color="#565e6b"/></linearGradient>
    <linearGradient id="g-frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454b55"/><stop offset="1" stop-color="#1a1d22"/></linearGradient>
    <linearGradient id="g-grip" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6a452b"/><stop offset="1" stop-color="#2b1a0f"/></linearGradient>
    <pattern id="p-grip" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#4a2f1c"/><circle cx="1" cy="1" r=".55" fill="rgba(0,0,0,.45)"/></pattern>
    <radialGradient id="g-flash"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe27a"/><stop offset=".7" stop-color="#ff8a1f"/><stop offset="1" stop-color="rgba(255,80,0,0)"/></radialGradient>
    <linearGradient id="g-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2b3"/><stop offset=".45" stop-color="#e2b23a"/><stop offset="1" stop-color="#8a5f12"/></linearGradient>
    <symbol id="badge" viewBox="0 0 100 100">
      <path d="M50 4 L61 30 L90 26 L72 50 L90 74 L61 70 L50 96 L39 70 L10 74 L28 50 L10 26 L39 30 Z" fill="url(#g-gold)" stroke="#5a3d08" stroke-width="2"/>
      ${[[50, 4], [90, 26], [90, 74], [50, 96], [10, 74], [10, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="url(#g-gold)" stroke="#5a3d08" stroke-width="1.5"/>`).join('')}
      <circle cx="50" cy="50" r="18" fill="#123069" stroke="#5a3d08" stroke-width="2"/>
      <path d="M50 38 L53.5 46 L62 46.5 L55.5 52 L57.5 60.5 L50 56 L42.5 60.5 L44.5 52 L38 46.5 L46.5 46 Z" fill="url(#g-gold)"/>
    </symbol>
    <symbol id="crown" viewBox="0 0 100 80">
      <path d="M8 66 L4 20 L28 40 L50 6 L72 40 L96 20 L92 66 Z" fill="url(#g-gold)" stroke="#5a3d08" stroke-width="2.5" stroke-linejoin="round"/>
      <rect x="8" y="64" width="84" height="12" rx="2" fill="url(#g-gold)" stroke="#5a3d08" stroke-width="2.5"/>
      <circle cx="50" cy="46" r="7" fill="#b3121a" stroke="#5a3d08" stroke-width="1.5"/>
      <circle cx="27" cy="52" r="5" fill="#b3121a" stroke="#5a3d08" stroke-width="1.5"/><circle cx="73" cy="52" r="5" fill="#b3121a" stroke="#5a3d08" stroke-width="1.5"/>
      <circle cx="4" cy="18" r="4" fill="url(#g-gold)"/><circle cx="50" cy="5" r="4.5" fill="url(#g-gold)"/><circle cx="96" cy="18" r="4" fill="url(#g-gold)"/>
    </symbol>
    ${PISTOL_SYMBOL}</defs></svg>`;
  document.body.insertAdjacentHTML('afterbegin', DEFS);
  const GUN_SVG = '<svg class="gun-ico" viewBox="0 0 100 58" aria-hidden="true"><use href="#pistol"/></svg>';

  function cardHTML(c, slot, opts) {
    opts = opts || {};
    const cls = ['card'];
    if (opts.small) cls.push('sm');
    if (opts.md) cls.push('md');
    if (opts.known) cls.push('known');
    if (opts.sel) cls.push('sel');
    if (c && c.t) {
      cls.push('face', 'r-' + c.t, roleTeam(c.t));
      if (c.up) cls.push('public');
      const leader = c.t === 'agent' || c.t === 'kingpin';
      return `<div class="${cls.join(' ')}" data-slot="${slot}">
        <span class="slot">${SLOT[slot]}</span>${c.up && opts.markUp ? '<span class="uptag">已公開</span>' : ''}${opts.known ? '<span class="uptag">你看過</span>' : ''}
        ${leader ? `<svg class="emb" viewBox="${c.t === 'agent' ? '0 0 100 100' : '0 0 100 80'}"><use href="#${c.t === 'agent' ? 'badge' : 'crown'}"/></svg>` : ''}
        <span class="rname">${RN(c.t)}</span>${leader ? `<span class="lead">${c.t === 'agent' ? '警方首領' : '集團首領'}</span>` : ''}</div>`;
    }
    cls.push('back');
    return `<div class="${cls.join(' ')}" data-slot="${slot}"><span class="slot">${SLOT[slot]}</span><span class="mark">無間</span></div>`;
  }

  // ---------- 連線層 ----------
  function hostTransport(code, onMsg, onClose, onStatus) {
    if (LOCAL) {
      const bc = new BroadcastChannel('wjfy-' + code);
      bc.onmessage = e => { const m = e.data; if (m && m.to === 'host') onMsg(m.from, m.data); };
      setTimeout(() => onStatus('ready'), 0);
      return { send(cid, data) { bc.postMessage({ to: cid, data }); } };
    }
    const conns = {};
    let peer;
    function open() {
      peer = new Peer(PREFIX + code, { debug: 1 });
      peer.on('open', () => onStatus('ready'));
      peer.on('connection', conn => {
        conn.on('open', () => { conns[conn.peer] = conn; });
        conn.on('data', d => { conns[conn.peer] = conn; onMsg(conn.peer, d); });
        conn.on('close', () => { if (conns[conn.peer] === conn) { delete conns[conn.peer]; onClose(conn.peer); } });
        conn.on('error', () => { /* ignore */ });
      });
      peer.on('disconnected', () => { onStatus('reconnecting'); setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { /* ignore */ } }, 1000); });
      peer.on('error', e => {
        if (e.type === 'unavailable-id') { onStatus('id-busy'); try { peer.destroy(); } catch (x) { /* ignore */ } setTimeout(open, 3000); }
        else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) onStatus('reconnecting');
      });
    }
    open();
    return { send(cid, data) { const c = conns[cid]; if (c && c.open) { try { c.send(data); } catch (e) { /* ignore */ } } } };
  }

  function clientTransport(code, onMsg, onStatus) {
    if (LOCAL) {
      let me = ss.get('wjfy-cid');
      if (!me) { me = 'c' + rid(8); ss.set('wjfy-cid', me); }
      const bc = new BroadcastChannel('wjfy-' + code);
      bc.onmessage = e => { if (e.data && e.data.to === me) onMsg(e.data.data); };
      setTimeout(() => onStatus('open'), 30);
      return { send(d) { bc.postMessage({ to: 'host', from: me, data: d }); } };
    }
    let peer = null, conn = null, timer = null;
    function retry(ms) { clearTimeout(timer); timer = setTimeout(connect, ms || 2000); }
    function connect() {
      if (conn && conn.open) return;
      if (!peer || peer.destroyed) {
        peer = new Peer({ debug: 1 });
        peer.on('open', dial);
        peer.on('disconnected', () => { setTimeout(() => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) { /* ignore */ } }, 800); });
        peer.on('error', e => {
          if (e.type === 'peer-unavailable') onStatus('nohost');
          else onStatus('closed');
          if (['network', 'server-error', 'socket-error', 'socket-closed', 'browser-incompatible'].includes(e.type)) { try { peer.destroy(); } catch (x) { /* ignore */ } }
          retry(2500);
        });
      } else if (peer.open) dial();
      else if (peer.disconnected) { try { peer.reconnect(); } catch (e) { /* ignore */ } retry(2500); }
    }
    function dial() {
      if (conn && conn.open) return;
      onStatus('connecting');
      const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn = c;
      c.on('open', () => { if (conn === c) onStatus('open'); });
      c.on('data', onMsg);
      c.on('close', () => { if (conn === c) { onStatus('closed'); retry(1500); } });
      c.on('error', () => { if (conn === c) retry(2000); });
      setTimeout(() => { if (conn === c && !c.open) retry(100); }, 8000);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !(conn && conn.open)) retry(50); });
    connect();
    return { send(d) { if (conn && conn.open) { try { conn.send(d); } catch (e) { /* ignore */ } } } };
  }

  // ---------- 入口 ----------
  if (Q.get('host')) runHost(Q.get('host').toUpperCase());
  else if (Q.get('room')) runPlayer(Q.get('room').toUpperCase());
  else landing();

  function landing() {
    const recent = (loadJSON('wjfy-recent-hosts') || []).filter(r => Date.now() - r.t < 12 * 3600e3);
    app.innerHTML = `
      <div class="landing">
        <div class="brand big"><h1>無間風雲</h1><p>警匪臥底推理 · 手機連線版</p></div>
        <button class="btn primary xl" id="mk">建立房間（主持人螢幕）</button>
        <p class="hint">用電腦或 iPad 開主持人螢幕，大家用手機掃 QR Code 加入。</p>
        <div class="joinrow"><input id="code" maxlength="5" placeholder="輸入房號" autocomplete="off"><button class="btn" id="jn">加入</button></div>
        ${recent.length ? `<div class="recent"><h3>繼續之前的房間</h3>${recent.map(r => `<button class="btn ghost" data-code="${esc(r.code)}">房號 ${esc(r.code)}</button>`).join('')}</div>` : ''}
      </div>`;
    const suffix = LOCAL ? '&local' : '';
    document.getElementById('mk').onclick = () => { location.href = baseURL() + '?host=' + rid(5) + suffix; };
    document.getElementById('jn').onclick = () => {
      const c = document.getElementById('code').value.trim().toUpperCase();
      if (c) location.href = baseURL() + '?room=' + c + suffix;
    };
    app.querySelectorAll('[data-code]').forEach(b => { b.onclick = () => { location.href = baseURL() + '?host=' + b.dataset.code + suffix; }; });
  }

  // =====================================================================
  // 主持人
  // =====================================================================
  function runHost(code) {
    document.body.classList.add('is-host');
    const KEY = 'wjfy-host-' + code;
    const saved = loadJSON(KEY);
    const s = saved && saved.state ? saved.state : E.newGame();
    const tokens = saved && saved.tokens ? saved.tokens : {};
    const recent = (loadJSON('wjfy-recent-hosts') || []).filter(r => r.code !== code);
    recent.unshift({ code, t: Date.now() }); saveJSON('wjfy-recent-hosts', recent.slice(0, 5));

    const pidConn = {}, connPid = {};
    let net = 'starting';
    const joinURL = baseURL() + '?room=' + code + (LOCAL ? '&local' : '');
    let qrSrc = null;
    let confirmEnd = 0;

    const t = hostTransport(code, onMsg, cid => {
      const pid = connPid[cid];
      if (pid && pidConn[pid] === cid) delete pidConn[pid];
      delete connPid[cid];
      dirty();
    }, st => { net = st; dirty(); });

    function onMsg(cid, m) {
      if (!m || typeof m !== 'object') return;
      if (m.type === 'hello') {
        let pid = tokens[m.token];
        const exists = pid && s.players.some(p => p.id === pid);
        if (!exists) {
          if (s.phase !== 'lobby') { t.send(cid, { type: 'fatal', text: '遊戲已經開始，無法中途加入。請等這局結束。' }); return; }
          pid = pid || 'u' + rid(6);
          const r = E.addPlayer(s, pid, m.name);
          if (!r.ok) { t.send(cid, { type: 'fatal', text: r.error }); return; }
          tokens[m.token] = pid;
        }
        const old = pidConn[pid]; if (old && old !== cid) delete connPid[old];
        pidConn[pid] = cid; connPid[cid] = pid;
        t.send(cid, { type: 'welcome', pid, code });
        dirty();
        return;
      }
      const pid = connPid[cid];
      if (!pid) { t.send(cid, { type: 'rehello' }); return; }
      const now = Date.now();
      let r = null;
      switch (m.type) {
        case 'rename': r = E.renamePlayer(s, pid, m.name); break;
        case 'arrange': r = E.arrange(s, pid, m.order); break;
        case 'act': r = E.act(s, pid, m.action, now); break;
        case 'play': r = E.play(s, pid, m.args, now); break;
        case 'answer': r = E.answer(s, pid, m.args, now); break;
        case 'pass': r = E.pass(s, pid, now); break;
        case 'sync': break;
        default: return;
      }
      if (r && !r.ok) t.send(cid, { type: 'error', text: r.error });
      dirty();
    }

    let pending = false;
    function dirty() {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        saveJSON(KEY, { state: s, tokens });
        const now = Date.now();
        Object.keys(pidConn).forEach(pid => t.send(pidConn[pid], { type: 'view', view: E.playerView(s, pid, now) }));
        render();
        hostSounds();
      }, 0);
    }

    setInterval(() => {
      if (E.tick(s, Date.now())) dirty();
      else if (s.window) updateCountdown();
    }, 200);

    // ---- 電腦玩家排程：模擬思考時間 ----
    const botTimers = {};
    const DELAY = { arrange: [400, 1200], turn: [1600, 3000], window: [500, 1800], prompt: [700, 1500], idle: [1200, 2600] };
    setInterval(() => {
      if (!window.Bot) return;
      const now = Date.now();
      let changed = false;
      s.players.forEach(p => {
        if (!p.bot) return;
        const need = Bot.needs(s, p.id);
        if (!need) { delete botTimers[p.id]; return; }
        const key = [need, s.phase, s.turnCount, s.seq, s.window ? s.window.deadline : '', s.prompt ? s.prompt.pid : ''].join('|');
        const bt = botTimers[p.id];
        if (!bt || bt.key !== key) { const [a, b] = DELAY[need]; botTimers[p.id] = { key, at: now + a + Math.random() * (b - a) }; return; }
        if (now < bt.at) return;
        const d = Bot.decide(s, p.id);
        botTimers[p.id] = { key, at: Infinity };
        if (d) { Bot.apply(s, p.id, d, now); changed = true; }
      });
      if (changed) dirty();
    }, 150);

    let seenShot = s.lastShot ? s.lastShot.n : 0;
    let sideOverride = null; // null = 自動（有電腦才顯示紀錄欄）
    let lastEv = (s.events || []).reduce((m, e) => Math.max(m, e.n), 0);
    let lastSec = -1;
    function hostSounds() {
      (s.events || []).forEach(e => {
        if (e.n <= lastEv) return;
        lastEv = e.n;
        switch (e.type) {
          case 'flip': SFX.play('flip'); break;
          case 'investigate': SFX.play('investigate'); break;
          case 'draw': SFX.play('draw'); break;
          case 'gun': SFX.play('cock'); SFX.play('lock', 0.35); break;
          case 'aim': SFX.play('lock'); break;
          case 'declare': SFX.play('declare'); break;
          case 'wound': SFX.play('wound'); break;
          case 'dead': SFX.play('dead'); break;
          case 'saved': SFX.play('saved'); break;
          case 'card': SFX.card(e.card); break;
          case 'window': SFX.play('window'); break;
          case 'turn': SFX.play('turn'); break;
          case 'win': SFX.play('win_' + e.kind, 0.6); break;
          default: break;
        }
      });
    }

    function updateCountdown() {
      const bar = document.getElementById('cdbar'), num = document.getElementById('cdnum');
      if (!bar || !s.window) return;
      const rem = Math.max(0, s.window.deadline - Date.now());
      const sec = Math.ceil(rem / 1000);
      if (sec !== lastSec) { lastSec = sec; if (sec > 0 && sec <= 5) SFX.play('tick'); }
      bar.style.width = (rem / (s.window.ms || E.WINDOW_MS) * 100) + '%';
      num.textContent = Math.ceil(rem / 1000);
    }

    function makeQR(cb) {
      if (qrSrc) return cb();
      if (typeof QRCode === 'undefined') { qrSrc = 'none'; return cb(); }
      const tmp = document.createElement('div');
      new QRCode(tmp, { text: joinURL, width: 320, height: 320, colorDark: '#0b0d12', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
      const cv = tmp.querySelector('canvas');
      qrSrc = cv ? cv.toDataURL() : 'none';
      cb();
    }

    const netText = () => ({ ready: '連線就緒', starting: '連線中…', reconnecting: '重新連線中…', 'id-busy': '房號佔用中，重試…' }[net] || net);

    function render() {
      const v = E.publicView(s, Date.now());
      if (s.phase === 'lobby') return makeQR(() => renderLobby(v));
      renderTable(v);
    }

    function renderLobby(v) {
      const n = v.players.length;
      const cfg = E.SETUP[n];
      app.innerHTML = `
      <div class="host-lobby">
        <div class="brand"><h1>無間風雲</h1><p>掃描 QR Code 加入</p></div>
        <div class="lobby-grid">
          <div class="qrbox">
            ${qrSrc && qrSrc !== 'none' ? `<img src="${qrSrc}" alt="QR Code">` : '<div class="noqr">QR 產生失敗</div>'}
            <div class="code">房號 <b>${esc(code)}</b></div>
            <div class="url">${esc(joinURL)}</div>
            <div class="net ${net === 'ready' ? 'ok' : ''}">${netText()}</div>
            <button class="btn ghost sm" id="snd" style="margin-top:10px">${sndLabel()}</button>
          </div>
          <div class="roster">
            <h2>玩家 ${n} / 8 <button class="btn ghost sm" id="shuf" ${n < 2 ? 'disabled' : ''}>隨機座位</button></h2>
            <p class="hint">依照大家實際坐的位置排序：1 號在畫面正上方，之後順時針排列，行動順序也照這個走。</p>
            <div class="seatwrap">
              <ol class="seatlist">${v.players.map((p, i) => `<li class="${p.bot ? 'bot' : ''}"><span class="no">${i + 1}</span><span class="dot ${pidConn[p.id] || p.bot ? 'on' : ''}"></span><span class="pn">${esc(p.name)}</span>${p.bot ? '<span class="tag ai">電腦</span>' : ''}
                <span class="mv"><button data-mv="${p.id}" data-d="-1" ${i === 0 ? 'disabled' : ''}>▲</button><button data-mv="${p.id}" data-d="1" ${i === n - 1 ? 'disabled' : ''}>▼</button></span>
                <button class="x" data-kick="${p.id}" title="移除">×</button></li>`).join('') || '<li class="empty">等待玩家加入…</li>'}</ol>
              ${n ? `<div class="seatprev"><div class="sfelt"></div>${v.players.map((p, i) => { const q = seatPos(i, n); return `<span class="schip" style="left:${q.x}%;top:${q.y}%"><b>${i + 1}</b>${esc(p.name)}</span>`; }).join('')}</div>` : ''}
            </div>
            ${cfg ? `<p class="cfg">${n} 人局：手槍 ${cfg.guns} 把 · 盡忠 ${cfg.randomSplit ? '8/9' : cfg.good} · 變節 ${cfg.randomSplit ? '9/8' : cfg.bad} · 裝備 ${Object.values(E.EQUIP).filter(e => e.min <= n).length} 張</p>` : '<p class="cfg">需要 4–8 人才能開始</p>'}
            <div class="wsetting">裝備反應時間：${E.WINDOW_CHOICES.map(ms => `<button class="btn sm ${v.windowMs === ms ? 'primary' : ''}" data-wms="${ms}">${ms / 1000} 秒</button>`).join('')}</div>
            <div class="lobbybtns"><button class="btn xl" id="addbot" ${n >= 8 ? 'disabled' : ''}>＋ 加入電腦</button>
            <button class="btn primary xl" id="start" ${n >= 4 && n <= 8 ? '' : 'disabled'}>開始遊戲</button></div>
          </div>
        </div>
      </div>`;
      document.getElementById('start').onclick = () => { const r = E.startGame(s); if (!r.ok) toast(r.error); dirty(); };
      document.getElementById('snd').onclick = () => { SFX.toggle(); render(); };
      document.getElementById('addbot').onclick = () => { const r = E.addBot(s); if (!r.ok) toast(r.error); dirty(); };
      app.querySelectorAll('[data-mv]').forEach(b => { b.onclick = () => { E.movePlayer(s, b.dataset.mv, +b.dataset.d); dirty(); }; });
      app.querySelectorAll('[data-wms]').forEach(b => { b.onclick = () => { E.setWindowMs(s, +b.dataset.wms); dirty(); }; });
      document.getElementById('shuf').onclick = () => { E.shuffleSeats(s); dirty(); };
      app.querySelectorAll('[data-kick]').forEach(b => {
        b.onclick = () => {
          const pid = b.dataset.kick;
          E.removePlayer(s, pid);
          Object.keys(tokens).forEach(k => { if (tokens[k] === pid) delete tokens[k]; });
          if (pidConn[pid]) { t.send(pidConn[pid], { type: 'fatal', text: '你已被主持人移出房間。', kicked: true }); delete connPid[pidConn[pid]]; delete pidConn[pid]; }
          dirty();
        };
      });
    }

    function seatPos(i, n) {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n;
      return { x: 50 + 39 * Math.cos(a), y: 50 + 37 * Math.sin(a) };
    }

    function renderTable(v) {
      const n = v.players.length;
      const cur = v.players.find(p => p.id === v.current);
      const over = v.phase === 'over';
      const aimedIds = new Set(v.players.filter(p => p.gun && p.aim).map(p => p.aim));
      const showSide = sideOverride !== null ? sideOverride : v.players.some(p => p.bot);
      const tw = showSide ? innerWidth - 330 : innerWidth, th = innerHeight - 56;
      // 上下座位的中心在 13% / 87%，整個座位要塞得進畫面
      const cw = Math.round(Math.max(48, Math.min(108, tw / (n <= 4 ? 11 : n <= 6 ? 13 : 15), th / (n <= 6 ? 7.6 : 9), (0.25 * th - 92) / 1.5)));
      const leaderOf = p => { const c = p.cards.find(x => x.t === 'agent' || x.t === 'kingpin'); return c ? c.t : null; };
      const seats = v.players.map((p, i) => {
        const pos = seatPos(i, n);
        const ld = leaderOf(p);
        const idn = over && v.winner ? v.winner.identities[p.id] : null;
        const won = over && v.winner && v.winner.winners.includes(p.id);
        const cls = ['seat'];
        if (p.id === v.current && !over && v.phase === 'play') cls.push('turn');
        if (!p.alive) cls.push('dead');
        if (aimedIds.has(p.id)) cls.push('aimed');
        if (won) cls.push('won');
        if (v.phase === 'arrange') cls.push(p.arranged ? 'ready' : 'waiting');
        if (ld) cls.push('lead-' + ld);
        return `<div class="${cls.join(' ')}" data-pid="${p.id}" style="left:${pos.x}%;top:${pos.y}%">
          ${ld ? `<div class="leadbadge ${ld}"><svg viewBox="${ld === 'agent' ? '0 0 100 100' : '0 0 100 80'}"><use href="#${ld === 'agent' ? 'badge' : 'crown'}"/></svg>${ld === 'agent' ? '探長' : '主謀'}</div>` : ''}
          <div class="seat-name"><span class="dot ${pidConn[p.id] || p.bot ? 'on' : ''}"></span>${esc(p.name)}${p.bot ? '<span class="tag ai">電腦</span>' : ''}</div>
          <div class="seat-cards">${p.cards.map((c, k) => cardHTML(c, k, { md: true })).join('')}</div>
          <div class="seat-tags">
            ${v.phase === 'arrange' ? `<span class="tag">${p.arranged ? '已就位' : '排列中…'}</span>` : ''}
            ${p.wounds ? '<span class="tag wound">受傷</span>' : ''}
            ${p.framed ? '<span class="tag frame">偽造罪證</span>' : ''}
            ${p.equipCount ? `<span class="tag eq">裝備 ×${p.equipCount}</span>` : ''}
            ${v.coffee === p.id ? '<span class="tag coffee">咖啡</span>' : ''}
            ${!p.alive ? '<span class="tag out">出局</span>' : ''}
            ${idn ? `<span class="tag idn ${E.teamOf(idn)}">${esc(E.IDN_NAME[idn])}</span>` : ''}
          </div>
        </div>`;
      }).join('');

      const guns = Array.from({ length: v.gunsTotal || 0 }, (_, i) => `<span class="cgun ${i < v.guns ? '' : 'used'}">${GUN_SVG}</span>`).join('');
      const discard = v.discard.map(k => `<span class="chip">${esc(E.EQUIP[k].name)}</span>`).join('') || '<span class="muted">（無）</span>';

      let banner = '';
      if (over && v.winner) {
        banner = `<div class="banner win ${v.winner.kind}"><div class="big">${esc(v.winner.text)}</div><button class="btn primary" id="again">再來一局</button></div>`;
      } else if (v.window) {
        banner = `<div class="banner react"><div class="lbl">反應時間 <b id="cdnum">${Math.ceil(v.window.remaining / 1000)}</b></div><div class="big">${esc(v.window.desc)}</div>
          <div class="cd"><div id="cdbar" style="width:${v.window.remaining / v.window.ms * 100}%"></div></div>
          <div class="sub">有相關裝備的人可以在手機上出牌</div></div>`;
      } else if (v.waiting) {
        const what = v.waiting.kind === 'keep' ? '決定要保留哪張裝備' : '選擇瞄準目標';
        banner = `<div class="banner wait"><div class="big">等待 ${esc(v.waiting.name)} ${what}</div></div>`;
      } else if (v.phase === 'arrange') {
        banner = '<div class="banner wait"><div class="big">請在手機上排列 A / B / C 三張底蘊牌</div></div>';
      }

      app.innerHTML = `
      <div class="host-game">
        <header class="hbar">
          <div class="title">無間風雲 <span class="room">房號 ${esc(code)}</span></div>
          <div class="turninfo">${v.phase === 'play' ? `第 ${v.turnCount} 回合 · 輪到 <b>${esc(cur ? cur.name : '')}</b>` : over ? '遊戲結束' : '排列底蘊牌'}</div>
          <div class="hctl"><span class="net ${net === 'ready' ? 'ok' : ''}">${netText()}</span>
            <button class="btn ghost sm" id="snd">${sndLabel()}</button>
            <button class="btn ghost sm" id="side">紀錄欄：${showSide ? '開' : '關'}</button>
            <button class="btn ghost sm" id="endgame">${confirmEnd > Date.now() ? '再按一次確認結束' : '結束本局'}</button></div>
        </header>
        <div class="hmain ${showSide ? '' : 'noside'}">
          <div class="table" id="table" style="--cw:${cw}px">
            <svg id="arrows"></svg>
            <div class="felt"></div>
            ${!showSide && v.log.length ? `<div class="ticker">${esc(v.log[v.log.length - 1].text)}</div>` : ''}
            <div class="center">
              <div class="cg"><div class="lbl">中央手槍</div><div class="guns">${guns}</div></div>
              <div class="cg"><div class="lbl">裝備牌庫</div><div class="deck"><span class="deckcard">${v.deck}</span></div></div>
            </div>
            ${!showSide && banner ? `<div class="tbanner">${banner}</div>` : ''}
            ${seats}
          </div>
          ${showSide ? `<aside class="side">
            ${banner}
            <div class="panel"><h3>棄牌堆</h3><div class="chips">${discard}</div></div>
            <div class="panel log"><h3>紀錄</h3><ol>${v.log.slice(-18).reverse().map(l => `<li>${esc(l.text)}</li>`).join('')}</ol></div>
          </aside>` : ''}
        </div>
      </div>`;

      document.getElementById('snd').onclick = () => { SFX.toggle(); render(); };
      document.getElementById('side').onclick = () => { sideOverride = !showSide; render(); };
      const again = document.getElementById('again');
      if (again) again.onclick = () => { E.backToLobby(s); dirty(); };
      document.getElementById('endgame').onclick = () => {
        if (confirmEnd > Date.now()) { confirmEnd = 0; E.backToLobby(s); dirty(); }
        else { confirmEnd = Date.now() + 3000; render(); setTimeout(render, 3100); }
      };
      drawArrows(v);
    }

    function seatGeom(table, id) {
      const el = table.querySelector(`.seat[data-pid="${id}"]`); if (!el) return null;
      const tr = table.getBoundingClientRect(), r = el.getBoundingClientRect();
      return { x: r.left - tr.left + r.width / 2, y: r.top - tr.top + r.height / 2, w: r.width / 2, h: r.height / 2, ox: tr.left, oy: tr.top };
    }
    function gunGeom(table, from, to) {
      const a = seatGeom(table, from), b = seatGeom(table, to);
      if (!a || !b) return null;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const ux = dx / d, uy = dy / d;
      const cut = r => Math.min(Math.abs(r.w / (ux || 1e-6)), Math.abs(r.h / (uy || 1e-6)));
      const W = Math.max(62, Math.min(96, table.getBoundingClientRect().width / 13));
      const S = { x: a.x + ux * (cut(a) + 4), y: a.y + uy * (cut(a) + 4) };
      const M = { x: S.x + ux * W * 0.99, y: S.y + uy * W * 0.99 };
      const T = { x: b.x - ux * (cut(b) + 6), y: b.y - uy * (cut(b) + 6) };
      return { S, M, T, W, ux, uy, deg: Math.atan2(uy, ux) * 180 / Math.PI, ox: a.ox, oy: a.oy };
    }
    function drawArrows(v) {
      const table = document.getElementById('table'), svg = document.getElementById('arrows');
      if (!table || !svg) return;
      const tr = table.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${tr.width} ${tr.height}`);
      let lasers = '', guns = '', marks = '';
      v.players.forEach(p => {
        if (!p.gun || !p.aim) return;
        const g = gunGeom(table, p.id, p.aim);
        if (!g) return;
        const firing = v.shooting === p.id;
        const flip = Math.abs(g.deg) > 90 ? -1 : 1;
        const H = g.W * 0.58;
        lasers += `<g class="laser ${firing ? 'firing' : ''}">
          <line x1="${g.M.x}" y1="${g.M.y}" x2="${g.T.x}" y2="${g.T.y}" class="lglow"/>
          <line x1="${g.M.x}" y1="${g.M.y}" x2="${g.T.x}" y2="${g.T.y}" class="lcore"/></g>`;
        guns += `<g class="hgun ${firing ? 'firing' : ''}" transform="translate(${g.S.x} ${g.S.y}) rotate(${g.deg}) scale(1 ${flip}) translate(0 ${-H * 12.5 / 58})">
          <use href="#pistol" width="${g.W}" height="${H}"/></g>`;
        marks += `<g transform="translate(${g.T.x} ${g.T.y})" class="reticle ${firing ? 'firing' : ''}"><g>
          <circle r="17" class="rc"/><circle r="9" class="rc thin"/><circle r="2.6" class="rdot"/>
          <line x1="-25" y1="0" x2="-12" y2="0"/><line x1="12" y1="0" x2="25" y2="0"/><line x1="0" y1="-25" x2="0" y2="-12"/><line x1="0" y1="12" x2="0" y2="25"/>
          <animateTransform attributeName="transform" type="rotate" from="0" to="${firing ? 0 : 360}" dur="5s" repeatCount="indefinite"/></g></g>`;
      });
      svg.innerHTML = lasers + marks + guns;

      if (v.lastShot && v.lastShot.n !== seenShot) {
        seenShot = v.lastShot.n;
        playShotFx(table, v.lastShot);
      }
    }

    function fxLayer() {
      let fx = document.getElementById('fx');
      if (!fx) {
        fx = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        fx.id = 'fx';
        document.body.appendChild(fx);
      }
      fx.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
      return fx;
    }
    function playShotFx(table, sh) {
      const g = gunGeom(table, sh.shooter, sh.target);
      SFX.play('gunshot');
      if (sh.hit) SFX.play('impact', 0.17);
      if (!g) return;
      const fx = fxLayer();
      const NS = 'http://www.w3.org/2000/svg';
      const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, val]) => e.setAttribute(k, val)); fx.appendChild(e); return e; };
      const M = { x: g.M.x + g.ox, y: g.M.y + g.oy }, T = { x: g.T.x + g.ox, y: g.T.y + g.oy };
      const tgt = seatGeom(table, sh.target);
      // 槍身（射擊時槍已歸還，特效層補畫一把並後座）
      const flip = Math.abs(g.deg) > 90 ? -1 : 1, H = g.W * 0.58;
      const gun = mk('g', { transform: `translate(${g.S.x + g.ox} ${g.S.y + g.oy}) rotate(${g.deg}) scale(1 ${flip}) translate(0 ${-H * 12.5 / 58})` });
      const u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#pistol'); u.setAttribute('width', g.W); u.setAttribute('height', H); gun.appendChild(u);
      u.animate([{ transform: 'translate(0,0) rotate(0deg)' }, { transform: 'translate(-10px,-3px) rotate(-14deg)' }, { transform: 'translate(0,0) rotate(0deg)' }], { duration: 380, easing: 'ease-out' });
      gun.animate([{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 1100 }).onfinish = () => gun.remove();
      // 槍口火光
      const fl = mk('circle', { cx: M.x, cy: M.y, r: 26, fill: 'url(#g-flash)' });
      fl.animate([{ opacity: 1, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.25)', offset: .3 }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 260, easing: 'ease-out' }).onfinish = () => fl.remove();
      fl.style.transformOrigin = `${M.x}px ${M.y}px`;
      // 子彈軌跡
      const len = Math.hypot(T.x - M.x, T.y - M.y);
      const tracer = mk('line', { x1: M.x, y1: M.y, x2: T.x, y2: T.y, class: 'tracer', 'stroke-dasharray': `46 ${len + 200}` });
      tracer.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -(len - 20) }], { duration: 170, easing: 'linear', fill: 'forwards' }).onfinish = () => {
        tracer.remove();
        if (sh.hit) {
          const box = mk('rect', { x: tgt.x - tgt.w + tgt.ox, y: tgt.y - tgt.h + tgt.oy, width: tgt.w * 2, height: tgt.h * 2, rx: 14, class: 'hitbox' });
          box.animate([{ opacity: .85 }, { opacity: 0 }], { duration: 900 }).onfinish = () => box.remove();
          const burst = mk('circle', { cx: T.x, cy: T.y, r: 40, fill: 'url(#g-flash)' });
          burst.style.transformOrigin = `${T.x}px ${T.y}px`;
          burst.animate([{ opacity: 1, transform: 'scale(.2)' }, { opacity: 0, transform: 'scale(1.5)' }], { duration: 400 }).onfinish = () => burst.remove();
          const txt = mk('text', { x: tgt.x + tgt.ox, y: tgt.y - tgt.h + tgt.oy - 12, class: 'bang' }); txt.textContent = '砰！';
          txt.animate([{ opacity: 0, transform: 'translateY(10px) scale(.6)' }, { opacity: 1, transform: 'translateY(0) scale(1.15)', offset: .2 }, { opacity: 1, offset: .7 }, { opacity: 0, transform: 'translateY(-14px)' }], { duration: 1300 }).onfinish = () => txt.remove();
          app.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-9px,4px)' }, { transform: 'translate(8px,-5px)' }, { transform: 'translate(-5px,3px)' }, { transform: 'translate(0,0)' }], { duration: 320 });
        } else {
          for (let i = 0; i < 7; i++) {
            const c = mk('circle', { cx: T.x + (Math.random() - .5) * 50, cy: T.y + (Math.random() - .5) * 30, r: 14 + Math.random() * 12, class: 'smoke' });
            c.animate([{ opacity: .9, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(2.4)' }], { duration: 1400 + i * 80, easing: 'ease-out' }).onfinish = () => c.remove();
            c.style.transformOrigin = `${c.getAttribute('cx')}px ${c.getAttribute('cy')}px`;
          }
          const txt = mk('text', { x: T.x, y: T.y - 30, class: 'bang miss' }); txt.textContent = '煙霧彈！';
          txt.animate([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 1300 }).onfinish = () => txt.remove();
        }
      };
    }
    window.addEventListener('resize', () => { if (s.phase !== 'lobby') render(); });

    render();
  }

  // =====================================================================
  // 玩家手機
  // =====================================================================
  function runPlayer(code) {
    document.body.classList.add('is-player');
    const TK = 'wjfy-token-' + code;
    let token = ss.get(TK);
    if (!token) { token = rid(16); ss.set(TK, token); }
    let name = ss.get('wjfy-name-' + code) || loadJSON('wjfy-name') || '';
    let tr = null, status = 'idle', fatal = null;
    let v = null, prev = null;
    let reveal = false, revealTimer = null;
    let arrangeOrder = [0, 1, 2], arrangeSel = null;
    let picker = null;
    let windowEnd = 0;
    let showRules = false;
    let tab = 'me';
    let pEv = null, pShot = null;
    let popup = [], popupTimer = null, lastNote = null;
    function checkNotes() {
      if (!v || !v.me) return;
      const ns = v.me.notes || [];
      const maxN = ns.reduce((m, x) => Math.max(m, x.n), 0);
      if (lastNote === null) { lastNote = maxN; return; }
      const fresh = ns.filter(x => x.n > lastNote && x.show);
      lastNote = Math.max(lastNote, maxN);
      if (!fresh.length) return;
      popup = popup.concat(fresh).slice(-3);
      tab = 'me';
      buzz(60);
      SFX.play('flip');
      clearTimeout(popupTimer);
      popupTimer = setTimeout(() => { popup = []; render(); }, 6000);
    }
    function phoneSounds() {
      if (!v || !v.me) return;
      const evs = v.events || [];
      const maxN = evs.reduce((m, e) => Math.max(m, e.n), 0);
      if (pEv === null) { pEv = maxN; pShot = v.lastShot ? v.lastShot.n : 0; return; }
      const me = v.me.id;
      evs.forEach(e => {
        if (e.n <= pEv) return;
        if (e.type === 'turn' && e.pid === me) SFX.play('myturn');
        else if ((e.type === 'gun' || e.type === 'aim' || e.type === 'declare') && e.target === me) SFX.play('alarm');
        else if (e.type === 'window' && v.me.alive) SFX.play('ping');
        else if (e.type === 'dead' && e.pid === me) SFX.play('dead');
        else if (e.type === 'win') SFX.play(v.winner && v.winner.winners.includes(me) ? 'win_police' : 'win_gang', 0.4);
      });
      pEv = Math.max(pEv, maxN);
      if (v.lastShot && v.lastShot.n !== pShot) {
        pShot = v.lastShot.n;
        if (v.lastShot.target === me) { SFX.play('gunshot'); if (v.lastShot.hit) SFX.play('impact', 0.17); }
      }
    }

    if (!name) renderNameForm(); else connect();

    function renderNameForm() {
      app.innerHTML = `<div class="pform">
        <div class="brand"><h1>無間風雲</h1><p>房號 ${esc(code)}</p></div>
        <label>你的暱稱</label>
        <input id="nm" maxlength="10" placeholder="例如：阿仁" value="${esc(name)}" autocomplete="off">
        <button class="btn primary xl" id="go">加入遊戲</button></div>`;
      const nm = document.getElementById('nm');
      nm.focus();
      const go = () => {
        const val = nm.value.trim();
        if (!val) { toast('請輸入暱稱'); return; }
        name = val; ss.set('wjfy-name-' + code, name); saveJSON('wjfy-name', name);
        connect();
      };
      document.getElementById('go').onclick = go;
      nm.onkeydown = e => { if (e.key === 'Enter') go(); };
    }

    function connect() {
      status = 'connecting'; render();
      tr = clientTransport(code, onMsg, st => {
        status = st;
        if (st === 'open') tr.send({ type: 'hello', token, name });
        render();
      });
      setInterval(() => { if (status === 'open' && tr) tr.send({ type: 'sync' }); }, 15000);
      setInterval(tickLocal, 250);
    }

    function send(m) { if (tr) tr.send(m); }

    function onMsg(m) {
      if (!m) return;
      if (m.type === 'view') {
        prev = v; v = m.view;
        if (v.window) windowEnd = Date.now() + v.window.remaining; else windowEnd = 0;
        notify();
        phoneSounds();
        checkNotes();
        if (picker && !pickerStillValid()) picker = null;
        render();
      } else if (m.type === 'error') { toast(m.text); }
      else if (m.type === 'fatal') { fatal = m; if (m.kicked) { ss.set(TK, rid(16)); } render(); }
      else if (m.type === 'rehello') { send({ type: 'hello', token, name }); }
      else if (m.type === 'welcome') { status = 'open'; }
    }

    function notify() {
      if (!v || !v.me || !prev || !prev.me) return;
      const me = v.me;
      if (me.myTurn && !prev.me.myTurn) { buzz([120, 60, 120]); tab = 'me'; }
      if (me.prompt && !prev.me.prompt) tab = 'me';
      const aimNow = v.players.filter(p => p.gun && p.aim === me.id).map(p => p.id).join();
      const aimPrev = prev.players.filter(p => p.gun && p.aim === me.id).map(p => p.id).join();
      if (aimNow && aimNow !== aimPrev) buzz([300, 100, 300]);
      if (v.window && !prev.window) buzz(80);
      if (me.prompt && !prev.me.prompt) buzz([100, 50, 100]);
    }

    function tickLocal() {
      const el = document.getElementById('wcd');
      if (el && windowEnd) {
        const rem = Math.max(0, windowEnd - Date.now());
        el.textContent = Math.ceil(rem / 1000);
        const bar = document.getElementById('wbar');
        if (bar) bar.style.width = (rem / ((v && v.window && v.window.ms) || E.WINDOW_MS) * 100) + '%';
      }
    }

    const P = id => v.players.find(p => p.id === id);
    const pname = id => { const p = P(id); return p ? p.name : '?'; };

    // ----- 選擇器 -----
    function startPick(title, steps, done) {
      picker = { title, steps, i: 0, ctx: {}, done };
      if (!steps.length) { done({}); picker = null; }
      render();
    }
    function pickerStillValid() {
      if (!picker) return false;
      if (picker.kind === 'action') return v.me && v.me.myTurn;
      if (picker.kind === 'idlecard') return v.idle && v.me.equips.includes(picker.card);
      if (picker.kind === 'react') return !!v.window && v.me.equips.includes(picker.card);
      return true;
    }

    const others = () => v.players.filter(p => p.alive && p.id !== v.me.id);
    const aliveAll = () => v.players.filter(p => p.alive);
    const fdIdx = p => p.cards.map((c, i) => (c.up ? -1 : i)).filter(i => i >= 0);
    const playerOpts = (list, sub) => list.map(p => ({ v: p.id, label: p.name + (p.id === v.me.id ? '（自己）' : ''), sub: sub ? sub(p) : '' }));
    const pubSummary = p => p.cards.map((c, i) => `${SLOT[i]}:${c.up ? RN(c.t) : '?'}`).join(' ');

    function slotStep(key, playerKey, onlyDown, title) {
      return {
        key, title: title || '選擇哪一張牌',
        options: ctx => {
          const p = P(ctx[playerKey]);
          return p.cards.map((c, i) => ({ v: i, label: `${SLOT[i]} 牌`, sub: c.up ? `已翻開：${RN(c.t)}` : '面朝下', disabled: onlyDown && c.up }));
        },
      };
    }
    function mySlotStep(title) {
      return {
        key: 'slot', title: title || '選一張自己的牌翻開（所有人都會看到）',
        options: () => v.me.cards.map((c, i) => ({ v: i, label: `${SLOT[i]} 牌：${RN(c.t)}`, sub: c.up ? '已翻開' : '面朝下', disabled: c.up })),
      };
    }
    const confirmStep = text => ({ key: 'ok', title: text, options: () => [{ v: 1, label: '確定' }] });

    function startAction(type) {
      const me = v.me;
      const hasDown = me.cards.some(c => !c.up);
      let steps = [];
      if (type === 'investigate') {
        steps = [
          { key: 'target', title: '調查誰？', options: () => playerOpts(others(), pubSummary).map(o => Object.assign(o, { disabled: !fdIdx(P(o.v)).length })) },
          slotStep('slot', 'target', true, '偷看哪一張？'),
        ];
      } else if (type === 'equip') {
        steps = hasDown ? [mySlotStep()] : [confirmStep('抽一張裝備牌（你的牌已全部翻開，不必再翻）')];
      } else if (type === 'gun') {
        steps = (hasDown ? [mySlotStep()] : []).concat([{ key: 'target', title: '瞄準誰？', options: () => playerOpts(others()) }]);
      } else if (type === 'shoot') {
        steps = [confirmStep(`對 ${pname(me.aim)} 開槍？`)];
      } else if (type === 'skip') {
        steps = [confirmStep('沒有可執行的行動，跳過這回合？')];
      }
      const names = { investigate: '調查', equip: '取得裝備', gun: '裝備手槍', shoot: '射擊', skip: '跳過' };
      startPick(names[type], steps, ctx => send({ type: 'act', action: Object.assign({ type }, ctx) }));
      picker && (picker.kind = 'action');
    }

    function cardSteps(card) {
      const me = v.me;
      const two = [
        { key: 't1', title: '第一位玩家', options: () => playerOpts(others(), pubSummary) },
        slotStep('s1', 't1', false, '第一位的哪張牌？'),
        { key: 't2', title: '第二位玩家', options: ctx => playerOpts(others().filter(p => p.id !== ctx.t1), pubSummary) },
        slotStep('s2', 't2', false, '第二位的哪張牌？'),
      ];
      switch (card) {
        case 'coffee': return [confirmStep('喝咖啡：這回合結束後直接輪到你？')];
        case 'metal': return [{ key: 'target', title: '掃描誰的裝備？', options: () => playerOpts(others(), p => `裝備 ${p.equipCount} 張`) }];
        case 'serum': return [{ key: 'target', title: '對誰使用誠實藥劑？', options: () => playerOpts(aliveAll(), pubSummary).map(o => Object.assign(o, { disabled: !fdIdx(P(o.v)).length })) }];
        case 'dog': return [{ key: 'target', title: '放警犬咬誰？', options: () => playerOpts(aliveAll(), pubSummary).map(o => Object.assign(o, { disabled: !fdIdx(P(o.v)).length })) }];
        case 'bag': return [{ key: 'target', title: '拿走誰的裝備？', options: () => playerOpts(others(), p => `裝備 ${p.equipCount} 張`).map(o => Object.assign(o, { disabled: !P(o.v).equipCount })) }];
        case 'frame': return [{ key: 'target', title: '把偽造罪證放在誰面前？', options: () => playerOpts(aliveAll()) }];
        case 'flash': return [{ key: 'target', title: '對誰丟閃光彈？', options: () => playerOpts(aliveAll(), pubSummary).map(o => Object.assign(o, { disabled: !P(o.v).cards.some(c => c.up) })) }];
        case 'audit': case 'blackmail': return two;
        case 'cctv': return [
          { key: 'target', title: '查看誰的所有底蘊牌？', options: () => playerOpts(others()) },
          { key: 'viewer', title: '也展示給誰看？', options: ctx => playerOpts(others().filter(p => p.id !== ctx.target)) },
        ];
        case 'taser': return [
          { key: 'from', title: '電倒哪位持槍玩家？', options: () => playerOpts(others()).map(o => Object.assign(o, { disabled: !P(o.v).gun })) },
          { key: 'target', title: '奪槍後瞄準誰？', options: () => playerOpts(others()) },
        ];
        default: return [confirmStep(`使用【${E.EQUIP[card].name}】？`)];
      }
    }

    function startCard(card, kind) {
      startPick(E.EQUIP[card].name, cardSteps(card), ctx => {
        const args = { card };
        if (ctx.t1) args.picks = [{ target: ctx.t1, slot: ctx.s1 }, { target: ctx.t2, slot: ctx.s2 }];
        ['target', 'viewer', 'from'].forEach(k => { if (ctx[k] != null) args[k] = ctx[k]; });
        send({ type: 'play', args });
      });
      if (picker) { picker.kind = kind; picker.card = card; }
    }

    function cardUsable(card) {
      const def = E.EQUIP[card];
      if (!v || v.phase !== 'play' || !v.me.alive) return false;
      if (def.when === 'idle') return v.idle && !(card === 'coffee' && v.current === v.me.id);
      return !!v.window && def.when.includes(v.window.kind);
    }

    // ----- 畫面 -----
    function render() {
      const ae = document.activeElement;
      const keep = ae && ae.id && ae.tagName === 'INPUT' ? { id: ae.id, val: ae.value } : null;
      const sy = window.scrollY;
      renderInner();
      if (keep) { const el = document.getElementById(keep.id); if (el) { el.value = keep.val; el.focus(); } }
      window.scrollTo(0, sy);
    }
    function renderInner() {
      if (fatal) {
        app.innerHTML = `<div class="pform"><div class="brand"><h1>無間風雲</h1></div><p class="fatal">${esc(fatal.text)}</p>
          <button class="btn primary" id="rj">重新加入</button></div>`;
        document.getElementById('rj').onclick = () => location.reload();
        return;
      }
      if (!v) {
        const st = { connecting: '連線中…', nohost: '找不到房間，確認主持人畫面已開啟…', closed: '連線中斷，重新連線中…', open: '加入中…', idle: '準備中…' }[status] || status;
        app.innerHTML = `<div class="pform"><div class="brand"><h1>無間風雲</h1><p>房號 ${esc(code)}</p></div><p class="status">${esc(st)}</p></div>`;
        return;
      }
      const me = v.me;
      if (!me) { app.innerHTML = '<div class="pform"><p class="status">等待主持人…</p></div>'; return; }
      const conn = status === 'open' ? '' : '<div class="connbar">連線中斷，重新連線中…</div>';

      if (v.phase === 'lobby') {
        app.innerHTML = `${conn}<div class="plobby">
          <div class="brand"><h1>無間風雲</h1><p>房號 ${esc(code)}</p></div>
          <p class="ok">已加入，等待主持人開始</p>
          <div class="namerow"><input id="rn" value="${esc(me.name)}" maxlength="10"><button class="btn" id="rnb">改名</button></div>
          <p class="hint">座位順序（主持人可調整）：</p><ul class="plist">${v.players.map((p, i) => `<li class="${p.id === me.id ? 'me' : ''}">${i + 1}. ${esc(p.name)}</li>`).join('')}</ul>
          <button class="btn ghost" id="rules">遊戲規則</button>
        </div>${rulesHTML()}`;
        document.getElementById('rnb').onclick = () => {
          const val = document.getElementById('rn').value.trim();
          if (val) { name = val; ss.set('wjfy-name-' + code, name); saveJSON('wjfy-name', name); send({ type: 'rename', name: val }); }
        };
        bindRules();
        return;
      }

      if (v.phase === 'arrange') {
        if (!me.arranged) {
          const cards = arrangeOrder.map(i => me.cards[i]);
          app.innerHTML = `${conn}<div class="parrange">
            <h2>排列你的底蘊牌</h2>
            <p class="hint">點兩張牌可以交換位置。位置確定後整局不能再換。<br>${idnLine(me)}</p>
            <div class="mycards big">${cards.map((c, k) => cardHTML(c, k, { sel: arrangeSel === k })).join('')}</div>
            <button class="btn primary xl" id="ok">確認位置</button>
            <button class="btn ghost" id="rules">遊戲規則</button>
          </div>${rulesHTML()}`;
          app.querySelectorAll('.mycards .card').forEach(el => {
            el.onclick = () => {
              const k = +el.dataset.slot;
              if (arrangeSel == null) arrangeSel = k;
              else if (arrangeSel === k) arrangeSel = null;
              else { const o = arrangeOrder; [o[arrangeSel], o[k]] = [o[k], o[arrangeSel]]; arrangeSel = null; }
              render();
            };
          });
          document.getElementById('ok').onclick = () => send({ type: 'arrange', order: arrangeOrder });
          bindRules();
        } else {
          app.innerHTML = `${conn}<div class="plobby"><h2>已就位</h2><p class="hint">等待其他人排好牌…</p>
            <ul class="plist">${v.players.map(p => `<li class="${p.arranged ? 'me' : ''}">${esc(p.name)} ${p.arranged ? '✓' : '…'}</li>`).join('')}</ul></div>`;
        }
        return;
      }

      // ---- 遊戲中 / 結束 ----
      const over = v.phase === 'over';
      const cur = P(v.current);
      const aimers = v.players.filter(p => p.gun && p.aim === me.id && p.alive);
      document.body.classList.toggle('aimed', aimers.length > 0 && me.alive && !over);
      document.body.classList.toggle('inwindow', !!v.window);

      let top;
      if (over) {
        const won = v.winner.winners.includes(me.id);
        top = `<div class="pbanner ${won ? 'won' : 'lost'}"><div class="big">${won ? '你贏了' : '你輸了'}</div><div>${esc(v.winner.text)}</div></div>`;
      } else if (!me.alive) top = '<div class="pbanner lost"><div class="big">你已出局</div><div>可以繼續觀戰</div></div>';
      else if (me.myTurn) top = '<div class="pbanner myturn"><div class="big">輪到你了</div><div>選一個行動</div></div>';
      else if (v.waiting && v.waiting.pid !== me.id) top = `<div class="pbanner"><div>等待 ${esc(v.waiting.name)} 做決定…</div></div>`;
      else top = `<div class="pbanner"><div>輪到 <b>${esc(cur ? cur.name : '')}</b></div></div>`;

      const aimAlert = aimers.length && !over ? `<div class="aimalert">${aimers.map(a => esc(a.name)).join('、')} 的槍正指著你</div>` : '';

      const myGun = me.alive && P(me.id).gun ? `<span class="tag gun">${GUN_SVG} ${P(me.id).aim ? '瞄準 ' + esc(pname(P(me.id).aim)) : '持槍'}</span>` : '';
      const pub = P(me.id);

      const legal = me.legal || [];
      const actions = me.myTurn ? `<div class="actions">
        ${[['investigate', '調查', '偷看一張牌'], ['equip', '取得裝備', '抽裝備，翻自己一張'], ['gun', '裝備手槍', '拿槍瞄準，翻自己一張'], ['shoot', '射擊', pub.gun ? '對 ' + esc(pname(pub.aim)) + ' 開槍' : '需要持槍']]
          .map(([k, l, d]) => `<button class="act" data-act="${k}" ${legal.includes(k) ? '' : 'disabled'}><b>${l}</b><small>${d}</small></button>`).join('')}
        ${!legal.length ? '<button class="act wide" data-act="skip"><b>跳過回合</b><small>沒有可執行的行動</small></button>' : ''}
      </div>` : '';

      const equips = me.equips.map(k => {
        const d = E.EQUIP[k];
        const ok = cardUsable(k);
        const timing = d.when === 'idle' ? '隨時（沒有結算進行中）' : '反應時機：' + d.when.map(w => ({ aim: '有人瞄準', shoot: '有人射擊', death: '有人將被淘汰', investigate: '有人調查' }[w])).join(' / ');
        return `<div class="equip"><div class="eh"><b>${esc(d.name)}</b><button class="btn sm ${ok ? 'primary' : ''}" data-use="${k}" ${ok ? '' : 'disabled'}>使用</button></div><p>${esc(d.desc)}</p><small>${timing}</small></div>`;
      }).join('') || '<p class="muted">沒有裝備卡</p>';

      const notes = me.notes.slice().reverse().map(n => `<li><span class="tn">R${n.turn}</span>${esc(n.text)}</li>`).join('') || '<li class="muted">還沒有情報</li>';

      const table = v.players.map(p => {
        const idn = over ? v.winner.identities[p.id] : null;
        const kn = (me.know && me.know[p.id]) || {};
        const cards = p.cards.map((c, k) => {
          if (p.id === me.id) return cardHTML(reveal || c.up || over ? me.cards[k] : {}, k, { md: true });
          if (!c.up && kn[k] && !over) return cardHTML({ t: kn[k], up: false }, k, { md: true, known: true });
          return cardHTML(c, k, { md: true });
        }).join('');
        return `<li class="${p.alive ? '' : 'dead'} ${p.id === v.current && !over ? 'cur' : ''} ${p.gun && p.aim === me.id ? 'aimme' : ''}">
          <div class="tn">${p.id === v.current && !over ? '<span class="curdot"></span>' : ''}${esc(p.name)}${p.id === me.id ? '（你）' : ''}${p.bot ? '<span class="tag ai">電腦</span>' : ''}</div>
          <div class="tc">${cards}</div>
          <div class="tt">${p.gun ? `<span class="tag gun">${GUN_SVG}${p.aim ? '→' + esc(pname(p.aim)) : ''}</span>` : ''}${p.wounds ? '<span class="tag wound">受傷</span>' : ''}${p.framed ? '<span class="tag frame">偽造</span>' : ''}${p.equipCount ? `<span class="tag eq">裝備${p.equipCount}</span>` : ''}${!p.alive ? '<span class="tag out">出局</span>' : ''}${idn ? `<span class="tag idn ${E.teamOf(idn)}">${esc(E.IDN_NAME[idn])}</span>` : ''}</div>
        </li>`;
      }).join('');

      const myCards = me.cards.map((c, k) => (reveal || c.up || over ? cardHTML(c, k, { markUp: true }) : cardHTML({}, k))).join('');

      const tabs = `<div class="ptabs"><button class="${tab === 'me' ? 'on' : ''}" data-tab="me">我的</button><button class="${tab === 'table' ? 'on' : ''}" data-tab="table">牌桌</button></div>`;
      const centerInfo = `<div class="pcenter"><span>中央手槍 <b>${v.guns}</b>/${v.gunsTotal}</span><span>裝備牌庫 <b>${v.deck}</b></span><span>棄牌 ${v.discard.map(k => esc(E.EQUIP[k].name)).join('、') || '無'}</span></div>`;
      const tableTab = `<section class="tablesec">${centerInfo}<ul class="ptable">${table}</ul><p class="hint">標「你看過」的是你私下查到、別人看不到的牌。</p></section>
        <section><h3>紀錄</h3><ol class="plog">${v.log.slice(-12).reverse().map(l => `<li>${esc(l.text)}</li>`).join('')}</ol></section>`;
      app.innerHTML = `${conn}
      <div class="pgame">
        <div class="ptop"><span class="pn">${esc(me.name)}</span><span class="pr">房號 ${esc(code)} · R${v.turnCount} <button class="sndbtn" id="psnd">${sndLabel()}</button></span></div>
        ${top}${aimAlert}${tabs}
        <section class="secret ${reveal ? 'open' : ''}">
          <div class="sh"><h3>我的底蘊牌</h3><button class="btn sm" id="rv">${reveal ? '蓋起來' : '按一下查看'}</button></div>
          <div class="mycards">${myCards}</div>
          <div class="idn">${reveal || over ? idnLine(me) : '身分已隱藏'}</div>
          <div class="mytags">${myGun}${pub.wounds ? '<span class="tag wound">受傷（再中槍就出局）</span>' : ''}${me.framed ? '<span class="tag frame">你被偽造罪證</span>' : ''}</div>
        </section>
        ${actions}
        <section><h3>我的裝備</h3>${equips}</section>
        <section><h3>私人情報</h3><ul class="notes">${notes}</ul></section>
        <button class="btn ghost" id="rules">遊戲規則與裝備說明</button>
      </div>
      ${modalsHTML()}${rulesHTML()}`;
      if (tab === 'table') {
        // 牌桌分頁：只保留上面組好的部分
        app.innerHTML = `${conn}<div class="pgame"><div class="ptop"><span class="pn">${esc(me.name)}</span><span class="pr">房號 ${esc(code)} · R${v.turnCount} <button class="sndbtn" id="psnd">${sndLabel()}</button></span></div>
          ${top}${aimAlert}${tabs}${tableTab}<button class="btn ghost" id="rules">遊戲規則與裝備說明</button></div>${modalsHTML()}${rulesHTML()}`;
      }
      app.querySelectorAll('[data-tab]').forEach(b => { b.onclick = () => { tab = b.dataset.tab; render(); }; });
      const ps = document.getElementById('psnd'); if (ps) ps.onclick = () => { SFX.toggle(); render(); };
      const rvb = document.getElementById('rv'); if (!rvb) { bindModals(); bindRules(); return; }

      document.getElementById('rv').onclick = () => {
        reveal = !reveal;
        clearTimeout(revealTimer);
        if (reveal) revealTimer = setTimeout(() => { reveal = false; render(); }, 6000);
        render();
      };
      app.querySelectorAll('[data-act]').forEach(b => { b.onclick = () => startAction(b.dataset.act); });
      app.querySelectorAll('[data-use]').forEach(b => {
        b.onclick = () => { const k = b.dataset.use; startCard(k, E.EQUIP[k].when === 'idle' ? 'idlecard' : 'react'); };
      });
      bindModals();
      bindRules();
    }

    function idnLine(me) {
      if (!me.identity) return '';
      const t = E.teamOf(me.identity);
      return `你的身分：<b class="${t}">${esc(E.IDN_NAME[me.identity])}</b>`;
    }

    function modalsHTML() { return modalsCore() + windowBarHTML(); }
    function popupHTML() {
      const items = popup.map(n => {
        const sh = n.show;
        let body = '';
        if (sh.cards) body = `<div class="rvcards">${sh.cards.map(c => cardHTML({ t: c.t, up: false }, c.slot)).join('')}</div>`;
        if (sh.equips) body = `<div class="rveq">${sh.equips.length ? sh.equips.map(e => `<span class="chip big">${esc(E.EQUIP[e].name)}</span>`).join('') : '<span class="muted">沒有裝備卡</span>'}</div>`;
        const line = sh.cards && sh.cards.length === 1 ? `${esc(sh.who)} 的 ${SLOT[sh.cards[0].slot]} 牌是 <b class="${roleTeam(sh.cards[0].t)}">${RN(sh.cards[0].t)}</b>` : `${esc(sh.who)}${sh.framed ? '（被偽造罪證，盡忠／變節互換）' : ''}`;
        return `<div class="rvitem"><div class="rvt">${esc(sh.title)}</div>${body}<div class="rvline">${line}</div></div>`;
      }).join('');
      return `<div class="modal mid"><div class="mbox reveal">${items}<button class="btn primary xl" id="rvok">知道了</button><p class="hint" style="text-align:center;margin:8px 0 0">這筆情報也記在「私人情報」裡</p></div></div>`;
    }
    function windowBarHTML() {
      const me = v.me;
      if (!v.window) return '';
      const rel = me.alive ? me.equips.filter(k => Array.isArray(E.EQUIP[k].when) && E.EQUIP[k].when.includes(v.window.kind)) : [];
      const rem = Math.max(0, windowEnd - Date.now());
      return `<div class="wbarbox ${rel.length ? 'has' : ''}">
          <div class="wrow"><span class="wdesc">${esc(v.window.desc)}</span><span class="cdn" id="wcd">${Math.ceil(rem / 1000)}</span></div>
          ${rel.map(k => `<button class="wuse" data-react="${k}">使用【${esc(E.EQUIP[k].name)}】</button>`).join('')}
          <div class="cd"><div id="wbar" style="width:${rem / v.window.ms * 100}%"></div></div></div>`;
    }
    function modalsCore() {
      const me = v.me;
      // 1) 提示（主機在等你）
      if (me.prompt) {
        const pr = me.prompt;
        if (pr.kind === 'keep') {
          return modal('裝備上限 1 張', '選擇要保留的裝備，其餘棄掉', me.equips.map(k => ({ attr: `data-keep="${k}"`, label: E.EQUIP[k].name, sub: E.EQUIP[k].desc })));
        }
        if (pr.kind === 'reaim') {
          const opts = others().filter(p => !(pr.mustChange && p.id === pr.aim)).map(p => ({ attr: `data-aim="${p.id}"`, label: '瞄準 ' + p.name }));
          if (!pr.forced) opts.unshift({ attr: 'data-aimkeep="1"', label: `維持瞄準 ${pname(pr.aim)}`, primary: true });
          const title = pr.forced ? (pr.mustChange ? '禁制令！必須更換目標' : '目標已出局，選擇新目標') : '要更換瞄準目標嗎？';
          return modal(title, '', opts, true);
        }
      }
      // 2) 選擇器
      if (picker) {
        const st = picker.steps[picker.i];
        const opts = st.options(picker.ctx);
        return `<div class="modal"><div class="mbox"><div class="mh"><b>${esc(picker.title)}</b><button class="x" id="pcancel">×</button></div>
          <p class="mt">${esc(st.title)}</p>
          <div class="mopts">${opts.map(o => `<button class="opt" data-pv="${esc(JSON.stringify(o.v))}" ${o.disabled ? 'disabled' : ''}><b>${esc(o.label)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('')}</div>
          ${picker.i > 0 ? '<button class="btn ghost sm" id="pback">上一步</button>' : ''}</div></div>`;
      }
      // 3) 剛查到的情報：當下跳出卡面
      if (popup.length) return popupHTML();
      return '';
    }
    function modal(title, sub, opts, noCancel) {
      return `<div class="modal"><div class="mbox"><div class="mh"><b>${esc(title)}</b></div>${sub ? `<p class="mt">${esc(sub)}</p>` : ''}
        <div class="mopts">${opts.map(o => `<button class="opt ${o.primary ? 'hot' : ''}" ${o.attr}><b>${esc(o.label)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('')}</div></div></div>`;
    }
    function bindModals() {
      app.querySelectorAll('[data-keep]').forEach(b => { b.onclick = () => send({ type: 'answer', args: { keep: b.dataset.keep } }); });
      app.querySelectorAll('[data-aim]').forEach(b => { b.onclick = () => send({ type: 'answer', args: { target: b.dataset.aim } }); });
      app.querySelectorAll('[data-aimkeep]').forEach(b => { b.onclick = () => send({ type: 'answer', args: { keep: true } }); });
      app.querySelectorAll('[data-pv]').forEach(b => {
        b.onclick = () => {
          const st = picker.steps[picker.i];
          picker.ctx[st.key] = JSON.parse(b.dataset.pv);
          picker.i++;
          if (picker.i >= picker.steps.length) { const p = picker; picker = null; p.done(p.ctx); }
          render();
        };
      });
      const rok = document.getElementById('rvok'); if (rok) rok.onclick = () => { popup = []; clearTimeout(popupTimer); render(); };
      const pc = document.getElementById('pcancel'); if (pc) pc.onclick = () => { picker = null; render(); };
      const pb = document.getElementById('pback'); if (pb) pb.onclick = () => { picker.i--; render(); };
      app.querySelectorAll('[data-react]').forEach(b => {
        b.onclick = () => { b.disabled = true; b.textContent = '已出牌'; send({ type: 'play', args: { card: b.dataset.react } }); };
      });
    }

    function rulesHTML() {
      if (!showRules) return '';
      const n = v ? v.n : 8;
      return `<div class="modal"><div class="mbox rules"><div class="mh"><b>遊戲規則</b><button class="x" id="rclose">×</button></div>
        <h4>陣營</h4><p>每人 3 張底蘊牌。有<b class="police">探長</b>就是警方首領，有<b class="gang">主謀</b>就是集團首領；都沒有時，盡忠多就是盡忠警察、變節多就是變節集團。被<b>偽造罪證</b>時盡忠與變節互換。</p>
        <h4>勝利</h4><p>主謀出局 → 警方勝；探長出局 → 集團勝；任何人同時握有探長與主謀 → 他單獨獲勝。</p>
        <h4>回合（四選一）</h4><ul>
          <li><b>調查</b>：偷看一名玩家一張面朝下的牌。</li>
          <li><b>取得裝備</b>：抽一張裝備，並翻開自己一張牌。裝備最多 1 張。</li>
          <li><b>裝備手槍</b>：從中央拿槍（每人最多 1 把），翻開自己一張牌，立刻瞄準一人。之後的回合行動結束才能改瞄準。</li>
          <li><b>射擊</b>：對瞄準的人開槍，槍歸還中央。中槍者翻開所有牌；一般玩家直接出局，首領第一次只受傷並抽一張裝備，第二次出局。</li></ul>
        <h4>裝備卡（本局 ${n} 人）</h4>
        <ul class="eqlist">${Object.entries(E.EQUIP).map(([k, d]) => `<li class="${d.min > n ? 'off' : ''}"><b>${esc(d.name)}</b>${d.min > 4 ? `<span class="minp">${d.min}+</span>` : ''} ${esc(d.desc)}</li>`).join('')}</ul>
      </div></div>`;
    }
    function bindRules() {
      const r = document.getElementById('rules'); if (r) r.onclick = () => { showRules = true; render(); };
      const c = document.getElementById('rclose'); if (c) c.onclick = () => { showRules = false; render(); };
    }
  }
})();
