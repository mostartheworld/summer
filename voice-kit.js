/* =========================================================
   voice-kit.js — picks the most natural voice the phone / computer has, for every page
   Classic script, load it before the other kits:  <script src="voice-kit.js?v=3.7.1"></script>
     SummerVoice.tune(u, 'th' | 'en', rate?)  set voice, language, rate and a natural pitch on a SpeechSynthesisUtterance
     SummerVoice.name('th')                   the voice in use (for checking)
   Why: the old setting (no voice chosen, pitch 1.2) made Thai sound robotic. Pitch stays at 1 now, and the best voice wins:
   Edge "Achara / Premwadee Online (Natural)", iPhone "Premium / Enhanced" voices (Settings → Accessibility → Spoken Content
   → Voices → Thai → Kanya Enhanced), Google voices on Android / Chrome, then whatever Thai voice exists.
     SummerVoice.picker('en' | 'th')          open the 🎙️ voice chooser (hear each voice, tap one to keep it)
   ========================================================= */
(function () {
  if (window.SummerVoice) return;
  // v3.8: a note that Summer is inside the world on some other page, so coming back to the island skips the sunrise
  // landing (which shows every time the game is opened fresh)
  try { if (!/(^|\/)(index\.html)?$/.test(location.pathname)) sessionStorage.setItem('summerWorld.innerNav', String(Date.now())); } catch (e) {}
  // v3.31.2 the user asked: no browser bar on Android. The first touch on each page asks for full screen (a browser only
  // allows it after a tap, and leaving the page ends it). Installed from Chrome's "Add to Home screen" / "Install app",
  // manifest.webmanifest opens the whole world full screen with no bar at all, so this is skipped there.
  try {
    const app = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    const touch = matchMedia('(pointer: coarse)').matches;
    const el = document.documentElement;
    if (!app && touch && el.requestFullscreen && localStorage.getItem('summerWorld.fullscreen') !== 'off') {
      const go = () => { if (!document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); };
      addEventListener('pointerup', go, { capture: true, once: true });
    }
    // v3.32.1 Samsung S25 bug: the screen grows while going full screen, the browser reports the new size late, and a held
    // button (D-pad) can stay stuck or Summer stops walking. When full screen turns on/off: let go of every held button and
    // tell the page its size again a little later, so the 3D view and taps match the real screen.
    addEventListener('fullscreenchange', () => {
      document.querySelectorAll('.held').forEach(b => { try { b.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true })); } catch (e) {} });
      [120, 450, 900].forEach(ms => setTimeout(() => dispatchEvent(new Event('resize')), ms));
    });
  } catch (e) {}
  const best = { th: null, en: null };
  const score = {
    // Thai: a young, bright female voice (the user asked for "a teenage girl, not AI"). Female neural/premium voices first
    // (Edge Premwadee / Achara Online Natural, iPhone Kanya Premium/Enhanced, Google), male voices (Niwat, Pattara) pushed down.
    th: v => (/^th/i.test(v.lang) ? 100 : -999)
      + (/Premwadee/i.test(v.name) ? 70 : 0) + (/Achara/i.test(v.name) ? 60 : 0)
      + (/Premium/i.test(v.name) ? 45 : 0) + (/Natural|Neural|Online/i.test(v.name) ? 40 : 0)
      + (/Enhanced|Siri/i.test(v.name) ? 35 : 0) + (/Google/i.test(v.name) ? 25 : 0)
      + (/network/i.test(v.voiceURI || '') ? 15 : 0) + (/Kanya|Narisa|Female|หญิง/i.test(v.name) ? 20 : 0)
      + (/Niwat|Pattara|Male|ชาย/i.test(v.name) ? -80 : 0)
      + (/compact|eSpeak/i.test(v.name + (v.voiceURI || '')) ? -40 : 0),
    // English: a bright, warm female voice. Kid-friendly first (Edge "Ana" is a child voice), then the iPhone/Mac
    // Premium/Enhanced voices, Google US English. The iOS "Eloquence" voices (Eddy, Reed, Rocko, Sandy, Shelley, Flo,
    // Grandma, Grandpa) and the novelty Mac voices sound dry and robotic — pushed right down.
    en: v => (/^en[-_]US/i.test(v.lang) ? 100 : /^en[-_](GB|AU|IE|CA)/i.test(v.lang) ? 85 : /^en/i.test(v.lang) ? 70 : -999)
      + (/\bAna\b/i.test(v.name) ? 70 : 0) + (/Jenny|Aria|Ava|Zoe|Samantha|Allison|Susan|Nicky|Emma|Michelle|Karen|Serena|Kate|Libby|Sonia/i.test(v.name) ? 40 : 0)
      + (/Premium/i.test(v.name) ? 45 : 0) + (/Natural|Neural|Online/i.test(v.name) ? 40 : 0)
      + (/Enhanced|Siri/i.test(v.name) ? 35 : 0) + (/Google US English|Google UK English Female/i.test(v.name) ? 30 : 0)
      + (/Fred|Ralph|Alex|Daniel|Tom|Aaron|Arthur|Gordon|Guy|Davis|Tony|Evan|Nathan|Male/i.test(v.name) ? -25 : 0)
      // "compact" = the small built-in copy of a normal voice (iPad Samantha is one) — fine, just not the best
      + (/compact/i.test(v.name + ' ' + (v.voiceURI || '')) ? -15 : 0)
      + (/eSpeak|Eloquence|Eddy|Reed|Rocko|Sandy|Shelley|Flo\b|Grandma|Grandpa|Albert|Zarvox|Bad News|Bells|Whisper|Trinoids|Cellos|Bubbles|Boing|Jester|Organ|Superstar|Wobble|Junior|Kathy|Princess/i.test(v.name + ' ' + (v.voiceURI || '')) ? -120 : 0),
  };
  // a grown-up can pick the voice by ear (🎙️ button) — saved in the shared save as voiceEn / voiceTh
  const KEY = 'summerWorld.v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const chosen = l => load()[l === 'th' ? 'voiceTh' : 'voiceEn'] || '';
  function choose(l, name) {
    const s = load(); s[l === 'th' ? 'voiceTh' : 'voiceEn'] = name || '';
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
    pick();
  }
  function pick() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    ['th', 'en'].forEach(l => {
      let top = null, s0 = -500;           // any voice in the language beats "let the browser decide"
      vs.forEach(v => { const s = score[l](v); if (s > s0) { s0 = s; top = v; } });
      const mine = chosen(l), own = mine && vs.find(v => v.name === mine);
      best[l] = own || top;
    });
  }
  // 🎙️ the voice picker: every voice in that language, best first; ▶ to hear it, tap the name to use it
  function picker(lang = 'en') {
    if (!('speechSynthesis' in window)) return;
    pick();
    const old = document.getElementById('sv-pick'); if (old) old.remove();
    const bg = document.createElement('div'); bg.id = 'sv-pick';
    bg.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(30,35,50,.55);display:flex;align-items:center;justify-content:center;padding:14px;font-family:Fredoka,"Noto Sans Thai",sans-serif';
    const card = document.createElement('div');
    card.style.cssText = 'background:#fffaf1;border-radius:26px;width:min(460px,100%);max-height:86vh;overflow:auto;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);color:#2e3a59';
    bg.appendChild(card);
    const sample = { en: 'Hello Summer! Which one comes next?', th: 'สระอา กอ อา กา' };
    const hear = v => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(sample[lang]); u.summerThai = true; const keep = best[lang]; if (v) best[lang] = v; SummerVoice.tune(u, lang); best[lang] = keep; speechSynthesis.speak(u); };
    const tipFor = () => { const b = best[lang]; return lang === 'th' && b && !/Premium|Enhanced|Natural|Online|Google/i.test(b.name) && (b.localService !== false)
      ? `💡 เสียงตอนนี้ (${b.name}) เป็นแบบย่อ จึงฟังเหมือน AI · บน iPad/iPhone โหลดเสียงสวยฟรีได้ที่ ตั้งค่า → การช่วยการเข้าถึง → เนื้อหาที่พูด → เสียง → ไทย → Kanya (คุณภาพสูง / Premium) แล้วปิดเปิดเกมใหม่` : ''; };
    const draw = () => {
      const vs = speechSynthesis.getVoices().filter(v => score[lang](v) > -500).sort((a, b) => score[lang](b) - score[lang](a));
      const mine = chosen(lang);
      card.innerHTML = '';
      const head = document.createElement('div'); head.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:10px';
      head.innerHTML = `<b style="flex:1;font-size:22px">🎙️ เลือกเสียง${lang === 'th' ? 'ภาษาไทย' : 'ภาษาอังกฤษ'}</b>`;
      const sw = document.createElement('button'); sw.textContent = 'ไทย'; sw.style.display = 'none';
      const x = document.createElement('button'); x.textContent = '✕';
      [sw, x].forEach(b => { b.style.cssText = 'border:none;background:#fff;border-radius:999px;min-width:48px;height:48px;font:700 18px inherit;font-family:inherit;box-shadow:0 4px 0 #e6dcc9;cursor:pointer'; head.appendChild(b); });
      sw.onclick = () => { lang = lang === 'th' ? 'en' : 'th'; draw(); };
      x.onclick = () => { speechSynthesis.cancel(); bg.remove(); };
      card.appendChild(head);
      const tip = document.createElement('div'); tip.style.cssText = 'font-size:15px;color:#8a8fa3;margin-bottom:10px;font-weight:600';
      tip.textContent = 'กด ▶ ฟังก่อน แล้วแตะชื่อเสียงที่ชอบ · เสียงที่ดีที่สุดโหลดเพิ่มได้ใน ตั้งค่า → การช่วยการเข้าถึง → เนื้อหาที่พูด → เสียง';
      card.appendChild(tip);
      const t2 = tipFor(); if (t2) { const w = document.createElement('div'); w.style.cssText = 'font-size:15px;background:#fff3c4;border-radius:14px;padding:8px 10px;margin-bottom:10px;font-weight:600;color:#6b5200'; w.textContent = t2; card.appendChild(w); }
      const row = (label, v, on) => {
        const r = document.createElement('div');
        r.style.cssText = `display:flex;gap:8px;align-items:center;margin:6px 0;padding:6px;border-radius:16px;background:${on ? '#eaf7ec' : '#fff'};border:3px solid ${on ? '#5bb36a' : 'transparent'}`;
        const play = document.createElement('button'); play.textContent = '▶';
        play.style.cssText = 'border:none;background:#3b7dd8;color:#fff;border-radius:50%;width:44px;height:44px;font-size:18px;cursor:pointer;flex:none';
        const nm = document.createElement('button'); nm.innerHTML = label;
        nm.style.cssText = 'flex:1;text-align:left;border:none;background:none;font-family:inherit;font-size:17px;font-weight:700;color:#2e3a59;cursor:pointer;padding:6px';
        play.onclick = () => hear(v || best[lang]);
        nm.onclick = () => { choose(lang, v ? v.name : ''); hear(v || best[lang]); draw(); };
        r.append(play, nm); card.appendChild(r);
      };
      row(`✨ อัตโนมัติ <small style="color:#8a8fa3">(${(best[lang] && !mine ? best[lang].name : 'เลือกให้เอง')})</small>`, null, !mine);
      vs.forEach(v => row(`${v.name} <small style="color:#8a8fa3">${v.lang}${v.localService === false ? ' · ออนไลน์' : ''}${score[lang](v) < 0 ? ' · แหบ/แข็ง' : ''}</small>`, v, v.name === mine));
      if (!vs.length) { const n = document.createElement('div'); n.textContent = 'เครื่องนี้ไม่มีเสียงภาษานี้'; card.appendChild(n); }
    };
    draw();
    bg.addEventListener('click', e => { if (e.target === bg) { speechSynthesis.cancel(); bg.remove(); } });
    document.body.appendChild(bg);
  }
  // Thai text the way a girl says it: ครับ → ค่ะ, no emoji/symbols (they are read out or make stiff pauses), no "~"
  function teen(t) {
    return String(t || '')
      .replace(/นะครับ/g, 'นะคะ').replace(/ครับ/g, 'ค่ะ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, ' ')
      .replace(/[~*#_|<>\[\]{}]/g, ' ').replace(/\s{2,}/g, ' ').trim();
  }
  // v3.7.2: no Thai speech anywhere — the user found it a slow, robotic "AI" voice. Every page speaks through
  // speechSynthesis.speak, so any utterance in Thai (lang th or Thai letters) is dropped here.
  // The one exception is the Thai vowel page (sa_ra.html): an utterance marked u.summerThai = true is let through.
  const NO_THAI = true;
  if (NO_THAI && 'speechSynthesis' in window) {
    const speak0 = speechSynthesis.speak.bind(speechSynthesis);
    try { speechSynthesis.speak = u => { if (u && !u.summerThai && (/^th/i.test(u.lang || '') || /[\u0E00-\u0E7F]/.test(u.text || ''))) return; speak0(u); }; } catch (e) {}
  }
  if ('speechSynthesis' in window) { pick(); speechSynthesis.addEventListener('voiceschanged', pick); }
  window.SummerVoice = {
    tune(u, lang = 'th', rate = .95) {
      if (!best[lang]) pick();
      u.lang = lang === 'th' ? 'th-TH' : 'en-US';
      if (best[lang]) try { u.voice = best[lang]; } catch (e) {}
      // pitch stays exactly 1 on the device's own voices: on iPhone/iPad any other pitch is done by bending the sound, which
      // makes it rough and hoarse (1.2 made Thai robotic, 1.12 made English hoarse). Online neural voices (Edge "Natural")
      // change pitch cleanly, so there Thai gets a slightly higher, younger pitch.
      const v = best[lang], cloud = v && v.localService === false && /Natural|Neural|Online/i.test(v.name);
      u.pitch = lang === 'th' && cloud ? 1.1 : 1;
      // a teenager talks a bit quicker and livelier; slow reading (letters, rate < .85) keeps its pace
      u.rate = lang === 'en' ? (rate < .85 ? rate : Math.max(rate, 1)) : rate < .85 ? rate : Math.max(rate, 1.02);
      if (lang === 'th') u.text = teen(u.text);
      return u;
    },
    name: lang => (best[lang] ? best[lang].name : '(default)'),
    choose, picker,
  };
})();
