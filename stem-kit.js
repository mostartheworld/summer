/* =========================================================
   stem-kit.js — shared bits for the STEM street houses (flat "toy board" pages, no 3D)
   Classic script:  <script src="stem-kit.js?v=3.0"></script>  →  window.Stem
     Stem.top(emoji, th, en)     top bar: back to the island · title · EN/ไทย voice · sound on/off
     Stem.say(en, th)            speak (English by default, ไทย when chosen — same setting as every floor)
     Stem.tone(freqs, gap, type) little synth notes · Stem.click() · Stem.pop() · Stem.whoosh()
     Stem.audio()                the shared AudioContext (for pages that make their own sounds)
     Stem.svg(tag, attrs, parent) make an SVG element · Stem.panel(title, viewBox) a board piece with its own SVG
     Stem.drag(el, onMove, onEnd)  pointer drag helper (returns the pointer in the SVG's own units)
   Same save as the island (localStorage 'summerWorld.v1'): sound + voice language.
   ========================================================= */
(function () {
  const KEY = 'summerWorld.v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = patch => { const s = Object.assign(load(), patch); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} return s; };
  const soundOn = () => load().sound !== false;
  const voice = () => 'en';   // v3.7.2: English voice only (Thai speech removed at the user's request)
  const NS = 'http://www.w3.org/2000/svg';

  let ctx = null;
  const audio = () => {
    if (!ctx) try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  function tone(freqs, gap = .09, type = 'triangle', vol = .2, len = .3) {
    if (!soundOn()) return;
    const a = audio(); if (!a) return;
    [].concat(freqs).forEach((f, i) => {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + i * gap;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015);
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .05);
    });
  }
  function noise(len = .25, vol = .2, from = 1200, to = 300) {   // a soft "shhh" (water, wind, whoosh)
    if (!soundOn()) return;
    const a = audio(); if (!a) return;
    const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
    s.buffer = buf; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  }

  let enVoice = null;
  const pickVoice = () => {
    const vs = speechSynthesis.getVoices();
    enVoice = vs.find(v => /en[-_]US/i.test(v.lang) && /Samantha|Google US|Aria|Jenny|Ava/i.test(v.name))
      || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
  };
  if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
  let lastSay = '', lastAt = 0;
  function say(en, th) {
    if (!soundOn() || !('speechSynthesis' in window)) return;
    const text = voice() === 'th' ? th : en;
    if (text === lastSay && performance.now() - lastAt < 2500) return;   // don't repeat the same line while tapping fast
    lastSay = text; lastAt = performance.now();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    if (window.SummerVoice) SummerVoice.tune(u, voice());
    else if (voice() === 'th') { u.lang = 'th-TH'; u.rate = .9; }
    else { u.lang = 'en-US'; if (enVoice) u.voice = enVoice; u.rate = .92; }
    speechSynthesis.speak(u);
  }

  function svg(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function el(tag, cls, parent, html) {
    const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e); return e;
  }

  // ── top bar ──
  function top(emoji, th, en) {
    const bar = el('div', 's-top', document.body);
    const back = el('a', 's-pill s-back', bar, '🏝️ <span>กลับเกาะ</span>'); back.href = 'index.html'; back.title = 'กลับเกาะ Back to island';
    el('div', 's-pill s-title', bar, `${emoji} ${th} <span class="en">· ${en}</span>`);
    const icons = el('div', 's-icons', bar);
    const lang = el('button', 's-pill s-icon', icons); lang.title = 'ภาษาเสียงพูด Voice language';
    const showLang = () => { lang.textContent = voice() === 'th' ? 'ไทย' : 'EN'; };
    lang.onclick = () => { write({ voice: voice() === 'th' ? 'en' : 'th' }); showLang(); tone([660], .06); lastSay = ''; say('I will speak English', 'พูดภาษาไทยนะ'); };
    showLang(); lang.style.display = 'none';
    if (window.SummerVoice && SummerVoice.picker) {
      const mic = el('button', 's-pill s-icon', icons, '🎙️'); mic.title = 'เลือกเสียงพูด Choose the voice';
      mic.onclick = () => SummerVoice.picker(voice());
    }
    const snd = el('button', 's-pill s-icon', icons); snd.title = 'เปิด/ปิดเสียง Sound';
    const showSnd = () => { snd.textContent = soundOn() ? '🔊' : '🔇'; };
    snd.onclick = () => { write({ sound: !soundOn() }); showSnd(); if (!soundOn()) speechSynthesis.cancel(); };
    showSnd();
    const fade = el('div', 's-fade', document.body);
    back.addEventListener('click', e => { e.preventDefault(); fade.classList.add('on'); setTimeout(() => { location.href = back.href; }, 250); });
  }

  // a board piece: a rounded card with a title chip and its own SVG drawing area
  function panel(title, viewBox = '0 0 400 300', cls = '') {
    const board = document.querySelector('.s-board') || el('main', 's-board', document.body);
    const card = el('section', 's-panel ' + cls, board);
    if (title) el('div', 's-chip', card, title);
    const s = svg('svg', { viewBox, class: 's-svg', preserveAspectRatio: 'xMidYMid meet' }, card);
    return { card, svg: s };
  }

  // pointer → SVG units
  function toSvg(s, e) {
    const p = s.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    return p.matrixTransform(s.getScreenCTM().inverse());
  }
  function drag(target, onMove, onEnd, onStart) {
    target.style.touchAction = 'none'; target.style.cursor = 'grab';
    // touch-action is ignored on SVG parts, so a finger drag scrolled the page and cancelled the drag:
    // stop the scroll at touchstart, and follow the pointer on window so a fast finger can't slip off
    target.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    target.addEventListener('pointerdown', e => {
      const s = target.ownerSVGElement || target, id = e.pointerId;
      e.preventDefault();
      if (onStart) onStart(toSvg(s, e));
      const mv = ev => { if (ev.pointerId === id) { ev.preventDefault(); onMove(toSvg(s, ev), ev); } };
      const up = ev => {
        if (ev.pointerId !== id) return;
        removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
        if (onEnd) onEnd(toSvg(s, ev));
      };
      addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
  function tap(target, fn) {
    target.style.cursor = 'pointer';
    target.addEventListener('pointerdown', e => { e.preventDefault(); audio(); fn(e); });
  }

  // the browser only lets pages make sound after a first touch — wake the audio on it
  addEventListener('pointerdown', () => audio(), { once: true });

  window.Stem = {
    load, write, soundOn, voice, audio, tone, noise, say, svg, el, top, panel, drag, tap, toSvg,
    click: () => tone([1200], 0, 'square', .08, .05),
    pop: () => tone([660, 990], .05, 'sine', .18, .15),
    whoosh: () => noise(.35, .18, 2000, 400),
    cheer: () => tone([523, 659, 784, 1047], .08),
  };
})();
