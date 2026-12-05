/* =========================================================
   voice-kit.js — picks the most natural voice the phone / computer has, for every page
   Classic script, load it before the other kits:  <script src="voice-kit.js?v=3.4"></script>
     SummerVoice.tune(u, 'th' | 'en', rate?)  set voice, language, rate and a natural pitch on a SpeechSynthesisUtterance
     SummerVoice.name('th')                   the voice in use (for checking)
   Why: the old setting (no voice chosen, pitch 1.2) made Thai sound robotic. Pitch stays at 1 now, and the best voice wins:
   Edge "Achara / Premwadee Online (Natural)", iPhone "Premium / Enhanced" voices (Settings → Accessibility → Spoken Content
   → Voices → Thai → Kanya Enhanced), Google voices on Android / Chrome, then whatever Thai voice exists.
   ========================================================= */
(function () {
  if (window.SummerVoice) return;
  const best = { th: null, en: null };
  const score = {
    th: v => (/^th/i.test(v.lang) ? 100 : -999)
      + (/Achara/i.test(v.name) ? 60 : 0) + (/Premwadee|Niwat/i.test(v.name) ? 50 : 0)
      + (/Premium/i.test(v.name) ? 45 : 0) + (/Natural|Neural|Online/i.test(v.name) ? 40 : 0)
      + (/Enhanced|Siri/i.test(v.name) ? 35 : 0) + (/Google/i.test(v.name) ? 25 : 0)
      + (/network/i.test(v.voiceURI || '') ? 15 : 0) + (/Kanya|Narisa/i.test(v.name) ? 10 : 0)
      + (/compact|eSpeak/i.test(v.name + (v.voiceURI || '')) ? -40 : 0),
    en: v => (/^en[-_]US/i.test(v.lang) ? 100 : /^en/i.test(v.lang) ? 80 : -999)
      + (/Premium/i.test(v.name) ? 45 : 0) + (/Natural|Neural|Online/i.test(v.name) ? 40 : 0)
      + (/Enhanced|Siri/i.test(v.name) ? 35 : 0) + (/Samantha|Ava|Aria|Jenny|Google US/i.test(v.name) ? 20 : 0)
      + (/compact|eSpeak|Fred|Albert|Zarvox|Bad News|Bells|Whisper|Trinoids|Cellos|Bubbles|Boing|Jester|Organ|Superstar|Wobble/i.test(v.name + (v.voiceURI || '')) ? -60 : 0),
  };
  function pick() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    ['th', 'en'].forEach(l => {
      let top = null, s0 = 0;
      vs.forEach(v => { const s = score[l](v); if (s > s0) { s0 = s; top = v; } });
      best[l] = top;
    });
  }
  if ('speechSynthesis' in window) { pick(); speechSynthesis.addEventListener('voiceschanged', pick); }
  window.SummerVoice = {
    tune(u, lang = 'th', rate = .95) {
      if (!best[lang]) pick();
      u.lang = lang === 'th' ? 'th-TH' : 'en-US';
      if (best[lang]) try { u.voice = best[lang]; } catch (e) {}
      u.rate = rate; u.pitch = 1;
      return u;
    },
    name: lang => (best[lang] ? best[lang].name : '(default)'),
  };
})();
