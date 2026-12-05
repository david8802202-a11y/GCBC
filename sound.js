/* 無間風雲 — 音效（Web Audio 即時合成，不需要音檔） */
(function (root) {
  'use strict';
  let ctx = null, master = null, noiseBuf = null;
  let on = true;
  try { on = localStorage.getItem('wjfy-sound') !== 'off'; } catch (e) { /* ignore */ }

  function ensure() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.ratio.value = 6;
      master = ctx.createGain(); master.gain.value = 0.85;
      master.connect(comp); comp.connect(ctx.destination);
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(e => root.addEventListener(e, ensure, { passive: true }));

  // ---- 基本元件 ----
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function tone(t, f, dur, o) {
    o = o || {};
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t + dur);
    env(g, t, o.gain || 0.2, o.attack || 0.005, dur);
    let node = osc;
    if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; osc.connect(fl); node = fl; }
    node.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + (o.attack || 0.005) + dur + 0.05);
  }
  function noise(t, dur, o) {
    o = o || {};
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    fl.type = o.filter || 'lowpass';
    fl.frequency.setValueAtTime(o.f || 2000, t);
    if (o.fTo) fl.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
    fl.Q.value = o.q || 0.8;
    env(g, t, o.gain || 0.3, o.attack || 0.003, dur);
    src.connect(fl); fl.connect(g); g.connect(master);
    src.start(t, Math.random()); src.stop(t + (o.attack || 0.003) + dur + 0.05);
  }
  const notes = (t, list, o) => list.forEach(([f, at, d]) => tone(t + at, f, d, o));

  // ---- 音效庫 ----
  const S = {
    gunshot(t) {
      noise(t, 0.04, { filter: 'highpass', f: 2500, gain: 0.9 });
      noise(t, 0.45, { filter: 'lowpass', f: 3500, fTo: 400, gain: 1.0 });
      tone(t, 150, 0.28, { slide: 38, gain: 1.0 });
      noise(t + 0.03, 1.3, { filter: 'lowpass', f: 900, fTo: 150, gain: 0.22, attack: 0.02 });
    },
    impact(t) {
      tone(t, 90, 0.3, { slide: 45, gain: 0.8 });
      noise(t, 0.18, { filter: 'lowpass', f: 600, gain: 0.5 });
    },
    cock(t) {
      noise(t, 0.03, { filter: 'highpass', f: 3500, gain: 0.5 });
      tone(t, 2200, 0.02, { type: 'square', gain: 0.08 });
      noise(t + 0.14, 0.05, { filter: 'bandpass', f: 1800, q: 3, gain: 0.7 });
      tone(t + 0.14, 900, 0.04, { type: 'square', gain: 0.1 });
    },
    lock(t) {
      tone(t, 880, 0.07, { type: 'square', gain: 0.09, lp: 3000 });
      tone(t + 0.1, 1320, 0.14, { type: 'square', gain: 0.09, lp: 3000 });
    },
    declare(t) {
      S.cock(t);
      tone(t + 0.3, 55, 0.25, { gain: 0.6 }); tone(t + 0.6, 55, 0.25, { gain: 0.5 });
    },
    flip(t) {
      noise(t, 0.06, { filter: 'bandpass', f: 2600, q: 1.2, gain: 0.45 });
      noise(t + 0.045, 0.05, { filter: 'bandpass', f: 1700, q: 1.2, gain: 0.3 });
    },
    reveal(t) { [0, 0.09, 0.18].forEach(d => S.flip(t + d)); },
    investigate(t) {
      noise(t, 0.35, { filter: 'bandpass', f: 500, fTo: 1400, q: 2, gain: 0.3, attack: 0.12 });
      tone(t + 0.3, 1500, 0.08, { gain: 0.06 });
    },
    draw(t) {
      noise(t, 0.16, { filter: 'highpass', f: 1500, gain: 0.25, attack: 0.05 });
      S.flip(t + 0.18);
    },
    window(t) {
      tone(t, 220, 0.5, { type: 'triangle', gain: 0.18 });
      tone(t, 233, 0.5, { type: 'triangle', gain: 0.14 });
    },
    tick(t) { tone(t, 1900, 0.025, { type: 'square', gain: 0.06 }); noise(t, 0.02, { filter: 'highpass', f: 4000, gain: 0.12 }); },
    turn(t) { tone(t, 523, 0.18, { gain: 0.1 }); tone(t + 0.08, 784, 0.22, { gain: 0.08 }); },
    chime(t) { tone(t, 660, 0.3, { gain: 0.14 }); tone(t + 0.07, 990, 0.35, { gain: 0.11 }); tone(t + 0.14, 1320, 0.4, { gain: 0.07 }); },
    wound(t) { tone(t + 0.25, 140, 0.5, { type: 'sawtooth', slide: 90, gain: 0.12, lp: 700 }); },
    dead(t) {
      [98, 116.5, 146.8].forEach(f => tone(t + 0.35, f, 1.8, { type: 'triangle', gain: 0.22, attack: 0.02 }));
      tone(t + 0.35, 49, 2, { gain: 0.35 });
    },
    saved(t) { [0, 0.35].forEach(d => tone(t + 0.3 + d, 1000, 0.12, { gain: 0.18 })); },
    smoke(t) {
      noise(t, 1.5, { filter: 'lowpass', f: 1500, fTo: 500, gain: 0.45, attack: 0.08 });
      noise(t, 1.0, { filter: 'highpass', f: 4500, gain: 0.15, attack: 0.05 });
    },
    defib(t) {
      tone(t, 120, 0.35, { type: 'sawtooth', slide: 1200, gain: 0.18 });
      noise(t + 0.35, 0.12, { filter: 'highpass', f: 2000, gain: 0.6 });
      tone(t + 0.36, 70, 0.2, { gain: 0.6 });
    },
    taser(t) {
      for (let i = 0; i < 9; i++) noise(t + i * 0.045, 0.03, { filter: 'highpass', f: 3000, gain: 0.45 });
      tone(t, 60, 0.45, { type: 'sawtooth', gain: 0.18, lp: 1200 });
    },
    flashbang(t) {
      noise(t, 0.3, { filter: 'lowpass', f: 5000, gain: 0.9 });
      tone(t, 3600, 1.8, { gain: 0.07, attack: 0.05 });
    },
    stamp(t) { tone(t, 120, 0.15, { slide: 60, gain: 0.6 }); noise(t, 0.08, { filter: 'lowpass', f: 800, gain: 0.5 }); },
    paper(t) { for (let i = 0; i < 4; i++) noise(t + i * 0.07, 0.06, { filter: 'bandpass', f: 3000 + i * 400, q: 0.7, gain: 0.25 }); },
    static(t) { for (let i = 0; i < 6; i++) noise(t + i * 0.06, 0.04, { filter: 'bandpass', f: 1200, q: 4, gain: 0.35 }); },
    polygraph(t) { [0, 0.15, 0.3].forEach(d => tone(t + d, 1100, 0.07, { type: 'square', gain: 0.07, lp: 2500 })); noise(t + 0.45, 0.3, { filter: 'bandpass', f: 700, q: 6, gain: 0.25 }); },
    coffee(t) { noise(t, 0.7, { filter: 'bandpass', f: 900, fTo: 1600, q: 3, gain: 0.25, attack: 0.1 }); tone(t + 0.75, 1200, 0.15, { gain: 0.06 }); },
    win_police(t) { notes(t, [[523, 0, 0.18], [659, 0.18, 0.18], [784, 0.36, 0.18], [1047, 0.54, 0.9]], { type: 'triangle', gain: 0.22 }); },
    win_gang(t) { notes(t, [[392, 0, 0.3], [370, 0.3, 0.3], [349, 0.6, 0.3], [233, 0.9, 1.2]], { type: 'sawtooth', gain: 0.12, lp: 1200 }); },
    win_solo(t) { notes(t, [[440, 0, 0.12], [554, 0.12, 0.12], [659, 0.24, 0.12], [880, 0.36, 0.12], [1109, 0.48, 0.9]], { type: 'triangle', gain: 0.2 }); },
    myturn(t) { tone(t, 659, 0.15, { gain: 0.2 }); tone(t + 0.14, 988, 0.3, { gain: 0.2 }); },
    alarm(t) { [0, 0.22, 0.44].forEach((d, i) => tone(t + d, i % 2 ? 660 : 880, 0.18, { type: 'square', gain: 0.1, lp: 2500 })); },
    ping(t) { tone(t, 1320, 0.2, { gain: 0.12 }); },
  };
  const CARD = { smoke: 'smoke', defib: 'defib', taser: 'taser', flash: 'flashbang', frame: 'stamp', blackmail: 'paper',
    wiretap: 'static', polygraph: 'polygraph', coffee: 'coffee', restrain: 'stamp', serum: 'reveal', dog: 'flip' };

  function play(name, delay) {
    if (!on) return;
    const c = ensure();
    if (!c || c.state !== 'running' || !S[name]) return;
    try { S[name](c.currentTime + (delay || 0) + 0.01); } catch (e) { /* ignore */ }
  }
  function card(k) { play(CARD[k] || 'chime'); }
  function toggle() {
    on = !on;
    try { localStorage.setItem('wjfy-sound', on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    if (on) { ensure(); play('chime'); }
    return on;
  }
  root.Sound = { play, card, toggle, get on() { return on; } };
})(window);
