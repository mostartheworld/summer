/* =========================================================
   floor-kit.js — shared parts for the lift and the game floors
   (lift.html, arcade.html, maze.html, runner.html, space.html, truck.html, sub.html, blaster.html, sky.html, neon.html, astro.html)

     <script src="world-kit.js"></script>
     <script src="floor-kit.js"></script>
     const fk = FloorKit(kit);
     fk.mathGate(() => …)            a Grade-1 sum must be right before a game starts
     fk.chooser({ cats, … })         dress-up / build tray (options scroll sideways, 15 per part)
     fk.joystick(host, { onDir })    round joystick: j.x / j.y (−1…1, up = +), onDir('u'|'d'|'l'|'r'|null, old)
     fk.COLORS                       the 15 colours every game offers
     fk.say(en, th)                  speak a line: English by default, Thai after the EN/ไทย button (fk.langButton())
     fk.hud() · fk.result({ … })     hearts, score, end card
     fk.warpTo(href)                 white flash, then the next floor
     fk.exit(n)                      🕹️ ออก button (top left) + pause card (back to the Arcade / lift); check fk.paused in the game loop
     fk.liftDoor()                   3D lift door to put in a scene; fk.tapDoor(...) makes it tappable
     fk.doorsTo(href) / fk.arrive()  steel lift doors close / open between pages

   To add a game: add one entry to GAMES (the Arcade carousel reads it). FLOORS is what the lift offers.
   Saved in localStorage "summer_floors_v1": { whatsNew: '1.0', voice: 'en' | 'th', best: { maze, runner, space, truck, sub, blaster, sky, neon, neon_road, neon_paint, astro }, truck / sub / blaster / sky / neon / astro: last build, truckCups }
   ========================================================= */
(function () {
  // The lift goes to 2 floors: Summer's houses, and the Arcade with every game in it
  window.FLOORS = [
    { n: 1, href: 'index.html?floor=1', emoji: '🏠', th: 'บ้านของ Summer', en: 'HOUSES', color: '#2fb36a', news: 'เมืองจิ๋วโฉมใหม่ มีบ้านวิทยาศาสตร์ใหม่ 5 หลัง', newsEn: 'A new tiny town look, with five new science houses' },
    { n: 2, href: 'arcade.html', emoji: '🕹️', th: 'อาเขต', en: 'ARCADE', color: '#7a5cff', news: 'ใหม่! เกมทั้งหมดอยู่ที่ชั้นนี้ เลื่อนซ้ายขวาเลือกเกม แล้วกดเล่น', newsEn: 'New! Every game is on this floor. Slide left and right to pick one, then tap play' },
  ];
  // The games in the Arcade (n = the number the game passes to fk.exit; id = its best-score key)
  window.GAMES = [
    { id: 'maze', n: 2, href: 'maze.html',   emoji: '🌀', th: 'เขาวงกต',     en: 'MAZE',   color: '#8a5cc9', news: 'แต่งหุ่นยนต์ 15 แบบ แล้วเดินเขาวงกตที่ไม่ซ้ำกันเลย', newsEn: 'Dress a robot from 15 parts, then walk a new maze every time' },
    { id: 'runner', n: 3, href: 'runner.html', emoji: '🏃', th: 'วิ่งกระโดด',  en: 'RUNNER', color: '#e3793a', news: 'แต่งชุด 15 แบบ แล้ววิ่งกระโดดข้ามมอนสเตอร์บล็อก', newsEn: 'Pick from 15 outfits, then run and jump over block monsters' },
    { id: 'space', n: 4, href: 'space.html',  emoji: '🚀', th: 'ตะลุยอวกาศ', en: 'SPACE',  color: '#3f7cc9', news: 'สร้างยาน 15 แบบ แล้วบินหลบอุกกาบาต', newsEn: 'Build a spaceship from 15 parts, then dodge the meteors' },
    { id: 'truck', n: 5, href: 'truck.html',  emoji: '🛻', th: 'มอนสเตอร์ทรัค', en: 'TRUCK', color: '#e4574f', news: 'แต่งรถ 15 แบบ เลือกสนาม 15 แบบ แล้วแข่งเหยียบรถ ตีลังกา', newsEn: 'Build a truck from 15 parts, pick from 15 tracks, then race, crush cars and flip' },
    { id: 'sub', n: 6, href: 'sub.html',    emoji: '🐠', th: 'เรือดำน้ำ', en: 'SUBMARINE', color: '#1f8fb3', news: 'สร้างเรือดำน้ำ ดำลงทะเล หลบสัตว์ทะเล ชน 8 ครั้งเรือจม ต้องว่ายขึ้นฝั่ง', newsEn: 'Build a submarine, dive into the sea and dodge sea animals. Eight bumps and it sinks, so swim to the island' },
    { id: 'blaster', n: 7, href: 'blaster.html', emoji: '👾', th: 'ยานยิงดาว', en: 'BLASTER', color: '#6a4fd0', news: 'สร้างยาน เลือกปืน 15 แบบ บินยิงสัตว์ประหลาดอวกาศ เก็บสายฟ้าให้ปืนแรงขึ้น แล้วสู้กับบอส', newsEn: 'Build a fighter with fifteen kinds of guns, blast space critters, grab lightning to power up, and beat the boss' },
    { isNew: true, id: 'sky', n: 8, href: 'sky.html', emoji: '✈️', th: 'นักบินเวหา', en: 'SKY ACE', color: '#2f9be0', news: 'ใหม่! เลือกยาน 9 ลำแบบตู้เกม แต่ละลำมีท่าพิเศษ แล้วบินยิงบอส', newsEn: 'New! Select your fighter from nine ships, each with a special move, then fly and beat the boss' },
    { isNew: true, id: 'neon', n: 9, href: 'neon.html', emoji: '🏍️', th: 'มอเตอร์ไซค์แสง', en: 'NEON BIKES', color: '#7a5cff', bestKeys: ['neon_road', 'neon_paint'], news: 'แต่งมอเตอร์ไซค์แสง แล้วเลือกโหมด ระบายสีสนาม (ง่ายมาก) ทางตรง (ง่าย) หรือสนามสี่เหลี่ยม (ยาก)', newsEn: 'Build a light bike, then pick a mode: paint the floor, the straight road, or the hard square arena' },
    { isNew: true, id: 'astro', n: 10, href: 'astro.html', emoji: '🧑‍🚀', th: 'นักบินอวกาศ', en: 'ASTRONAUT', color: '#2e4fb8', news: 'แต่งชุดนักบินอวกาศ แล้วบินขึ้นไปอวกาศ ผ่านดวงจันทร์', newsEn: 'Dress up an astronaut, then fly up into space and past the Moon' },
    { isNew: true, id: 'yard', n: 11, href: 'truck_world.html', emoji: '🏜️', th: 'ลานซิ่งมอนสเตอร์', en: 'TRUCK PLAYGROUND', color: '#e8762f', news: 'แผนที่ใหญ่ สุ่มได้ 8 แบบ ขับไปชนกล่อง เล่นโบว์ลิ่ง ยิงประตู กระโดดไกล เก็บดาว', newsEn: 'A huge random map (8 looks): knock over crates, bowl, score goals, big jumps and find the stars' },
    { isNew: true, id: 'oneline', n: 13, href: 'one_line.html', emoji: '✍️', th: 'ลากเส้น', en: 'ONE LINE', color: '#e0a400', news: 'ใหม่! ลากนิ้วตามเส้นทาง ผ่านทุกจุดในเส้นเดียว ห้ามยกนิ้ว 60 ด่าน ถึงระดับโหดสุด มีปุ่มใบ้', newsEn: 'New! Slide along the tracks through every dot in one line without lifting your finger, sixty levels' },
    { isNew: true, id: 'typer', n: 14, href: 'typing.html', emoji: '⌨️', th: 'ฝึกพิมพ์', en: 'TYPING STAR', color: '#e8365f', news: 'ใหม่! ฝึกพิมพ์สัมผัส ไทย/อังกฤษ เริ่มจากแถวกลาง ฟหกด ่าสว · ปุ่มมีสีตามนิ้ว · พิมพ์ตัวอักษรบนลูกโป่งเพื่อเป่าแตก', newsEn: 'New! Learn to touch-type in Thai or English, then pop balloons by typing their letters' },
    { isNew: true, id: 'aliens', n: 15, href: 'shooter.html', emoji: '🛸', th: 'ยิงยานต่างดาว', en: 'ALIEN WAVE', color: '#2f9e5a', news: 'ใหม่! ฝูงยานต่างดาวเลื่อนลงมา เลื่อนยานแล้วยิงให้หมด เลือกยาน 6 ลำ ปืนไม่เหมือนกัน ทุก 3 ด่านมีบอส', newsEn: 'New! Slide your ship and shoot the alien fleet, pick from six ships with different guns, and beat a boss every third wave' },
    { isNew: true, id: 'defender', n: 16, href: 'world_defender.html', emoji: '🛡️', th: 'ป้องกันโลก', en: 'WORLD DEFENDER', color: '#e8762f', news: 'ใหม่! เจลลี่ต่างดาวลอยลงมา ทหารยิงขึ้นฟ้า วางป้อมปืนบนพื้น เลือกทหาร 30 แบบ ปืน 15 แบบ', newsEn: 'New! Jelly aliens float down. Your soldier shoots up, build turrets on the ground, pick from thirty soldiers and fifteen guns' },
    { isNew: true, id: 'missing', n: 17, href: 'missing_piece.html', emoji: '🧩', th: 'ชิ้นที่หายไป', en: 'MISSING PIECE', color: '#2f8fe0', news: 'ใหม่! ภาพจริงมีชิ้นจิ๊กซอว์หายไป ลากชิ้นที่ใช่มาใส่ 50 ด่าน สุ่มภาพ สุ่มช่องทุกครั้ง', newsEn: 'New! Jigsaw pieces are missing from a real picture. Drag the right ones back in, fifty levels, random every time' },
    { isNew: true, id: 'water', n: 12, href: 'water_sort.html', emoji: '🧪', th: 'เทน้ำแยกสี', en: 'WATER SORT', color: '#7a5cff', news: 'ใหม่! เทน้ำสีให้แต่ละขวดเหลือสีเดียว 100 ด่าน มีปุ่มย้อน ปุ่มช่วย', newsEn: 'New! Pour the colours so each tube has one colour, 100 levels' },
  ];
  // 15 colours, the same in every game (ids stay stable: they are saved)
  window.FLOOR_COLORS = [
    ['red', 'แดง', '#e4574f'], ['orange', 'ส้ม', '#f28c38'], ['yellow', 'เหลือง', '#ffc93c'], ['gold', 'ทอง', '#d9a82e'], ['lime', 'เขียวอ่อน', '#9be24a'],
    ['green', 'เขียว', '#4fb86a'], ['teal', 'เขียวทะเล', '#2bb5a0'], ['sky', 'ฟ้า', '#4aa8e8'], ['blue', 'น้ำเงิน', '#3f6fd8'], ['purple', 'ม่วง', '#9a6fd0'],
    ['pink', 'ชมพู', '#ff8fbf'], ['brown', 'น้ำตาล', '#9a6b3e'], ['white', 'ขาว', '#f4f7fa'], ['silver', 'เงิน', '#aeb8c4'], ['black', 'ดำ', '#3a3f4b'],
  ].map(([id, th, color]) => ({ id, th, color }));
  const KEY = 'summer_floors_v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const write = patch => { const s = Object.assign(load(), patch); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} return s; };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const pick = list => list[Math.floor(Math.random() * list.length)];

  // Grade-1 sums: + and − with every number from 0 to 20 (answers are never negative)
  function makeSum(last) {
    let q;
    do {
      const plus = Math.random() < .5;
      if (plus) { const a = 1 + Math.floor(Math.random() * 15), b = 1 + Math.floor(Math.random() * Math.min(9, 20 - a)); q = { a, b, op: '+', ans: a + b }; }
      else { const a = 2 + Math.floor(Math.random() * 18), b = 1 + Math.floor(Math.random() * Math.min(9, a)); q = { a, b, op: '−', ans: a - b }; }
    } while (last && last.a === q.a && last.b === q.b && last.op === q.op);
    return q;
  }

  // v3.27 the Arcade SHORTCUT (the user: "a box to type the answer, but hard — grade 6"): one grade-6 question with a
  // whole-number answer — order of operations, fraction / percent of a number, LCM / HCF, decimals, area, ratio, powers,
  // a simple equation, an average. Answer it right and the Arcade opens, the same as finding the 3 coins.
  function makeHard(last) {
    const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), P = l => l[Math.floor(Math.random() * l.length)];
    const gcd = (a, b) => b ? gcd(b, a % b) : a;
    const kinds = [
      () => { const e = R(3, 9), q = R(4, 12), b = R(4, 12), c = R(3, 9), a = R(10, 60), d = R(5, 30); const ans = a + b * c + q - d; return { t: `${a} + ${b} × ${c} + ${e * q} ÷ ${e} − ${d}`, ans }; },
      () => { const d = P([3, 4, 5, 6, 8]), n = R(2, d - 1), k = R(6, 25); return { t: `${n}/${d} ของ ${d * k}`, ans: n * k }; },
      () => { const pc = P([15, 25, 35, 45, 60, 75, 12, 8]), base = pc % 5 === 0 ? 20 * R(3, 30) : 25 * R(2, 16); return { t: `${pc}% ของ ${base}`, ans: pc * base / 100 }; },
      () => { const g = R(2, 9), x = R(2, 7), y = R(2, 7); if (gcd(x, y) !== 1 || x === y) return null; return { t: `ค.ร.น. ของ ${g * x} และ ${g * y}`, ans: g * x * y }; },
      () => { const g = R(4, 15), x = R(2, 9), y = R(2, 9); if (gcd(x, y) !== 1 || x === y) return null; return { t: `ห.ร.ม. ของ ${g * x} และ ${g * y}`, ans: g }; },
      () => { const [a, b, ans] = P([[2.5, 16, 40], [1.25, 8, 10], [0.75, 24, 18], [3.5, 12, 42], [2.4, 15, 36], [1.5, 26, 39], [0.25, 96, 24], [4.5, 18, 81], [1.2, 35, 42], [0.6, 45, 27]]); return { t: `${a} × ${b}`, ans }; },
      () => { const b = R(6, 24), h = 2 * R(3, 12); return { t: `สามเหลี่ยม ฐาน ${b} ซม. สูง ${h} ซม. พื้นที่กี่ ตร.ซม.?`, ans: b * h / 2, w: 1 }; },
      () => { const x = R(2, 7), y = R(2, 8), k = R(4, 15); if (x === y) return null; return { t: `แบ่งลูกแก้ว ${(x + y) * k} ลูก เป็นอัตราส่วน ${x} : ${y} คนที่ได้มากกว่าได้กี่ลูก?`, ans: Math.max(x, y) * k, w: 1 }; },
      () => { const a = P([2, 3, 4, 5]), m = a === 2 ? R(4, 7) : a === 3 ? R(3, 4) : 3, b = R(2, 9); return { t: `${a}<sup>${m}</sup> + ${b}<sup>2</sup>`, ans: a ** m + b * b }; },
      () => { const a = R(3, 9), x = R(4, 15), b = R(5, 40), sub = Math.random() < .5; return { t: `${a}x ${sub ? '−' : '+'} ${b} = ${sub ? a * x - b : a * x + b} &nbsp;→&nbsp; x = ?`, ans: x, w: 1 }; },
      () => { const n = 4, mean = R(20, 80), xs = []; let sum = 0; for (let i = 0; i < n - 1; i++) { const v = mean + R(-15, 15); xs.push(v); sum += v; } const lastV = mean * n - sum; if (lastV < 1) return null; xs.push(lastV); return { t: `ค่าเฉลี่ยของ ${xs.join(', ')}`, ans: mean }; },
    ];
    let q; do q = P(kinds)(); while (!q || q.ans < 0 || q.ans > 9999 || (last && last.t === q.t));
    return q;
  }
  window.makeHardSum = makeHard;

  window.FloorKit = function (kit) {
    const fk = { load, write, el, pick, makeSum, COLORS: window.FLOOR_COLORS };
    fk.colorOf = (id, fallback = '#c9ced6') => (fk.COLORS.find(c => c.id === id) || { color: fallback }).color;

    // ── Voice: spoken lines are English unless the player picks ไทย (saved, shared by every floor) ──
    fk.voice = () => 'en';   // v3.7.2: Thai speech removed at the user's request (it sounded like a slow AI voice)
    let enVoice = null;
    const pickVoice = () => {
      const vs = speechSynthesis.getVoices();
      enVoice = vs.find(v => /en[-_]US/i.test(v.lang) && /Samantha|Google US|Aria|Jenny|Ava/i.test(v.name))
        || vs.find(v => /en[-_]US/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null;
    };
    if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.addEventListener('voiceschanged', pickVoice); }
    fk.utter = function (en, th) {          // a ready utterance in the chosen language (for chained talks)
      const u = new SpeechSynthesisUtterance(fk.voice() === 'th' ? th : en);
      if (window.SummerVoice) SummerVoice.tune(u, fk.voice());
      else if (fk.voice() === 'th') { u.lang = 'th-TH'; u.rate = .9; }
      else { u.lang = 'en-US'; if (enVoice) u.voice = enVoice; u.rate = .9; }
      return u;
    };
    fk.say = function (en, th) {
      if (!kit.soundOn() || !('speechSynthesis' in window)) return;
      speechSynthesis.cancel(); speechSynthesis.speak(fk.utter(en, th));
    };
    fk.langButton = function (onChange) {
      return null;   // no EN/ไทย switch any more — the voice is English only
      if (document.querySelector('.f-lang')) return;
      const b = el('button', 'w-pill w-icon f-lang'); b.title = 'ภาษาเสียงพูด Voice language';
      const show = () => { b.textContent = fk.voice() === 'th' ? 'ไทย' : 'EN'; };
      b.onclick = () => {
        write({ voice: fk.voice() === 'th' ? 'en' : 'th' }); show(); kit.tones([660], .06);
        if (onChange) onChange(); else fk.say('I will speak English', 'พูดภาษาไทยนะ');
      };
      show();
      const icons = document.querySelector('.w-top .w-icons') || document.querySelector('.w-top');
      icons.prepend(b);
      return b;
    };


    // ── v3.27 the Arcade shortcut: a hard question (grade 6) in a card over the page; onPass when it is right ──
    fk.hardGate = function (onPass, onClose) {
      if (document.querySelector('.f-hard')) return;
      if (!document.getElementById('fHardCss')) { const st = el('style'); st.id = 'fHardCss'; st.textContent = `
        .f-hard { position: fixed; inset: 0; z-index: 90; background: rgba(20,16,50,.55); display: flex; align-items: center; justify-content: center; font-family: 'Noto Sans Thai', Fredoka, sans-serif; touch-action: none; }
        .f-hard .bx { background: #fffaf0; color: #3a2a1a; width: min(94vw, 420px); border-radius: 26px; padding: 16px 16px 14px; box-shadow: 0 10px 0 #e6d6b4, 0 20px 40px rgba(0,0,0,.3); text-align: center; animation: fHardPop .35s cubic-bezier(.3,1.6,.6,1); }
        @keyframes fHardPop { from { transform: scale(.8); opacity: 0; } }
        .f-hard h2 { margin: 0; font-size: 21px; } .f-hard .tip { font-size: 14px; opacity: .7; margin: 2px 0 8px; }
        .f-hard .q { background: #fff; border: 3px solid #f0dcb0; border-radius: 18px; padding: 12px 10px; font: 700 24px Fredoka, 'Noto Sans Thai', sans-serif; line-height: 1.35; min-height: 64px; display: flex; align-items: center; justify-content: center; }
        .f-hard .ans { margin: 10px auto 8px; width: 170px; height: 54px; border: 3px dashed #e0a400; border-radius: 16px; font: 700 30px Fredoka, sans-serif; display: flex; align-items: center; justify-content: center; background: #fff; }
        .f-hard.wrong .ans { animation: fHardShake .12s linear 3; border-color: #e4574f; } @keyframes fHardShake { 25% { transform: translateX(-7px); } 75% { transform: translateX(7px); } }
        .f-hard.ok .ans { border-style: solid; border-color: #2fb36a; background: #e3f8ea; color: #1f8a4f; }
        .f-hard .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
        .f-hard .keys button, .f-hard .row button { border: none; border-radius: 14px; padding: 11px 0; font: 700 22px Fredoka, 'Noto Sans Thai', sans-serif; background: #fff1d0; color: #3a2a1a; box-shadow: 0 4px 0 #e6d6b4; cursor: pointer; touch-action: manipulation; }
        .f-hard .keys button:active, .f-hard .row button:active { transform: translateY(3px); box-shadow: 0 1px 0 #e6d6b4; }
        .f-hard .keys .go { background: #2fb36a; color: #fff; box-shadow: 0 4px 0 #1f8a4f; }
        .f-hard .row { display: flex; gap: 8px; margin-top: 9px; } .f-hard .row button { flex: 1; font-size: 15px; padding: 9px 0; }`; document.head.appendChild(st); }
      let q = makeHard(), typed = '', done = false, miss = 0;
      const g = el('div', 'f-hard', `<div class="bx"><h2>🧮 ทางลัดเข้าอาเขต</h2><div class="tip">โจทย์ระดับ ป.6 · ตอบถูกแล้วลิฟต์ไปอาเขตเปิดเลย</div>
        <div class="q"></div><div class="ans">?</div><div class="keys"></div>
        <div class="row"><button class="nw">🔄 ข้อใหม่</button><button class="cl">✖ ปิด · ไปเก็บ 🪙 แทน</button></div></div>`);
      document.body.appendChild(g);
      const $ = c => g.querySelector(c), show = () => { $('.q').innerHTML = q.t + (q.w ? '' : ' = ?'); $('.ans').textContent = typed || '?'; };
      const close = () => { g.remove(); removeEventListener('keydown', onKey, true); if (onClose && !done) onClose(); };
      const type = d => { if (done || typed.length >= 4) return; typed = (typed === '0' ? '' : typed) + d; show(); kit.tones([520 + d * 30], .05, 'triangle', .12); };
      const del = () => { if (done) return; typed = typed.slice(0, -1); show(); };
      const submit = () => {
        if (done || !typed) return;
        if (+typed === q.ans) {
          done = true; g.classList.add('ok'); $('.tip').textContent = '✅ ถูกต้อง! เก่งมาก อาเขตเปิดแล้ว'; kit.cheer(); fk.say('Correct! The arcade is open!', '');
          setTimeout(() => { close(); onPass(); }, 1200);
        } else {
          miss++; typed = ''; g.classList.remove('wrong'); void g.offsetWidth; g.classList.add('wrong'); kit.tones([300, 260], .12);
          if (miss >= 2) { miss = 0; q = makeHard(q); $('.tip').textContent = 'ยังไม่ถูก ลองข้อใหม่นะ 💪'; } else $('.tip').textContent = 'ยังไม่ถูก ลองคิดอีกทีนะ 💪';
          show();
        }
      };
      [1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].forEach(k => { const b = el('button', k === '✓' ? 'go' : '', String(k)); b.onclick = () => k === '⌫' ? del() : k === '✓' ? submit() : type(k); $('.keys').appendChild(b); });
      $('.nw').onclick = () => { if (done) return; q = makeHard(q); typed = ''; miss = 0; $('.tip').textContent = 'โจทย์ระดับ ป.6 · ตอบถูกแล้วลิฟต์ไปอาเขตเปิดเลย'; show(); kit.tones([600], .05); };
      $('.cl').onclick = close;
      const onKey = e => { if (/^[0-9]$/.test(e.key)) type(+e.key); else if (e.key === 'Backspace') del(); else if (e.key === 'Enter') submit(); else if (e.key === 'Escape') close(); else return; e.preventDefault(); e.stopImmediatePropagation(); };
      addEventListener('keydown', onKey, true);
      show(); fk.say('Solve this to open the arcade!', '');
      return (window.__hardGate = { answer: () => q.ans, question: () => q.t });   // (test hook)
    };
    // ── Best scores ──
    fk.best = id => (load().best || {})[id] || 0;
    fk.saveBest = function (id, value) {            // returns true when it's a new record
      const best = load().best || {};
      if (value <= (best[id] || 0)) return false;
      best[id] = value; write({ best });
      return true;
    };

    // ── Warp light ──
    fk.warpTo = function (href, ms = 950) {
      const w = el('div', 'f-warp'); document.body.appendChild(w);
      requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('on')));
      kit.tones([330, 440, 587, 784, 1047, 1397], .11, 'sine', .2);
      setTimeout(() => { location.href = href; }, ms);
    };
    fk.warpIn = function () {
      const w = el('div', 'f-warp arrive'); document.body.appendChild(w);
      setTimeout(() => w.remove(), 1100);
    };
    // Coming back with the browser's Back button can restore the page under a white flash → clear it
    addEventListener('pageshow', e => { if (e.persisted) document.querySelectorAll('.f-warp, .w-fade-out, .f-doors').forEach(w => w.remove()); });

    // ── Steel lift doors across the screen ──
    const doors = cls => { const d = el('div', 'f-doors ' + cls, '<i></i><i></i>'); document.body.appendChild(d); return d; };
    fk.doorsTo = function (href) {
      if (document.querySelector('.f-doors.close')) return;   // already leaving
      doors('close'); kit.tones([659, 523], .18, 'sine', .2);
      setTimeout(() => { location.href = href; }, 900);
    };
    fk.doorsIn = function (cls) { const d = doors(cls); setTimeout(() => d.remove(), 1300); };   // 'open' = slide apart, 'fade' = fade away
    // Arriving on a floor by lift: the doors slide open with light behind them
    fk.markRide = () => { try { sessionStorage.setItem('summerWorld.ride', '1'); } catch (e) {} };
    fk.arrive = function () {
      try { if (sessionStorage.getItem('summerWorld.ride') !== '1') return; sessionStorage.removeItem('summerWorld.ride'); } catch (e) { return; }
      fk.doorsIn('open'); kit.tones([784, 1047], .14, 'sine', .16);
    };

    // ── Way out: the same 🛗 ออก button on every game floor; it pauses the game and asks first ──
    fk.paused = false;
    let exitCard = null;
    fk.closeExit = function () { if (exitCard) exitCard.remove(); exitCard = null; fk.paused = false; };
    // v3.1: a game opened from a cabinet on the island goes back to the island (arcade.html resets this)
    try { fk.viaIsland = sessionStorage.getItem('summerWorld.via') === 'island'; } catch (e) { fk.viaIsland = false; }
    fk.exit = function (n) {
      fk.game = GAMES.find(g => g.n === n) || null; fk.floor = 2;          // every game lives on floor 2, the Arcade
      const b = el('button', 'w-pill f-exit', '🕹️ <span>ออก</span>'); b.title = fk.viaIsland ? 'กลับเกาะ Back to the island' : 'กลับอาเขต Back to the arcade';
      b.onclick = fk.askExit;
      document.querySelector('.w-top').prepend(b);
      fk.langButton();
      fk.arrive();
    };
    fk.askExit = function () {
      if (exitCard) return;
      fk.paused = true; kit.tones([523], .1);
      document.querySelectorAll('.f-pad.held, .f-joy.held').forEach(p => p.dispatchEvent(new Event('pointercancel')));
      exitCard = fk.result({
        emoji: '🕹️', title: 'ออกจากเกมไหม?', lines: ['เกมหยุดรออยู่นะ'],
        buttons: fk.viaIsland ? [
          { text: '▶ เล่นต่อ', fn: fk.closeExit },
          { text: '🕹️ กลับอาเขต', white: true, fn: fk.toArcade },
        ] : [
          { text: '▶ เล่นต่อ', fn: fk.closeExit },
          { text: '🕹️ กลับอาเขต', white: true, fn: fk.toArcade },
          { text: '🛗 กลับลิฟต์', white: true, fn: () => fk.doorsTo('lift.html?from=2') },
        ],
      });
      if (fk.viaIsland) fk.say('Back to the island, or keep playing?', 'กลับไปเกาะไหม หรือเล่นต่อ');
      else fk.say('Back to the arcade, or keep playing?', 'กลับไปอาเขตไหม หรือเล่นต่อ');
    };
    fk.toArcade = () => kit.fadeTo(fk.viaIsland ? 'index.html' : 'arcade.html' + (fk.game ? '?from=' + fk.game.id : ''));
    fk.toLift = () => fk.doorsTo('lift.html?from=2');
    // While the card is open the game must not hear the keyboard (Escape = open / keep playing)
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && fk.floor) { exitCard ? fk.closeExit() : fk.askExit(); e.stopImmediatePropagation(); }
      else if (exitCard) e.stopImmediatePropagation();
    }, true);

    // ── 3D lift door, 1 wide × 1.5 tall, facing +z ──
    fk.liftDoor = function (scale = 1, text = '🛗 ทางออก') {
      const { THREE, box } = kit, g = new THREE.Group();
      box(g, 1.1, 1.6, .16, '#f59e0b', 0, .8, -.06);
      box(g, .86, 1.36, .06, '#dfe6ee', 0, .7, .03);
      [-.21, .21].forEach(x => { box(g, .4, 1.32, .05, '#f2f6fa', x, .69, .06, false); box(g, .22, .7, .02, '#9fd4ee', x, .82, .09, false); });
      box(g, .03, 1.32, .06, '#8e98a6', 0, .69, .07, false);
      box(g, .5, .16, .04, '#1c2233', 0, 1.49, .04, false);
      const n = FLOORS.length, gap = .4 / n;   // one light per floor
      FLOORS.forEach((f, i) => box(g, Math.min(.06, gap * .75), .07, .02, f.n === fk.floor ? '#ffd23f' : '#5b6a86', (i - (n - 1) / 2) * gap, 1.49, .07, false));
      const sign = kit.labelSprite(text, .34, { bg: '#f59e0b', fg: '#ffffff' }); sign.position.set(0, 1.85, .05); g.add(sign);
      g.scale.setScalar(scale);
      g.traverse(o => { o.userData.liftDoor = true; });
      return g;
    };
    // Tap the door (while active() is true) → ask to leave
    fk.tapDoor = function (canvas, camera, door, active) {
      const ray = new kit.THREE.Raycaster(); let p0 = null;
      canvas.addEventListener('pointerdown', e => { p0 = [e.clientX, e.clientY]; });
      canvas.addEventListener('pointerup', e => {
        if (!p0 || fk.paused || !active() || Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) > 12) return;
        ray.setFromCamera(new kit.THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera);
        if (ray.intersectObject(door, true).length) fk.askExit();
      });
    };

    // ── Maths gate: type the answer; a wrong answer shows a counting picture and you try again ──
    let gate = null;
    fk.mathGate = function (onPass) {
      let q = makeSum(), typed = '', locked = false;
      gate = el('div', 'f-gate show', `
        <div class="w-card">
          <h2>🔢 ตอบเลขก่อนเข้าเกม</h2>
          <div class="tip">Solve it to open the door</div>
          <div class="f-sum"><span class="q"></span><div class="f-answer"></div></div>
          <div class="f-hint"></div>
          <div class="f-keys"></div>
          <button class="helpBtn">💡 ดูรูปช่วยนับ</button>
        </div>`);
      document.body.appendChild(gate);
      const $ = s => gate.querySelector(s);
      const say = () => fk.say(`What is ${q.a} ${q.op === '+' ? 'plus' : 'minus'} ${q.b}?`, `${q.a} ${q.op === '+' ? 'บวก' : 'ลบ'} ${q.b} เท่ากับเท่าไร`);
      const show = () => { $('.q').textContent = `${q.a} ${q.op} ${q.b} =`; $('.f-answer').textContent = typed || '?'; };
      // Pictures to count, in groups of ten; for − the ones taken away are crossed out
      const hint = () => {
        const item = (cls, e, i) => `<i class="${cls}${(i + 1) % 10 === 0 ? ' ten' : (i + 1) % 5 === 0 ? ' ten' : ''}">${e}</i>`;
        let html = '';
        if (q.op === '+') {
          for (let i = 0; i < q.a; i++) html += item('', '🍎', i);
          html += '<br>➕<br>';
          for (let i = 0; i < q.b; i++) html += item('', '🍏', i);
        } else for (let i = 0; i < q.a; i++) html += item(i >= q.a - q.b ? 'gone' : '', '🍎', i);
        $('.f-hint').innerHTML = html;
      };
      const type = d => { if (locked || typed.length >= 2) return; typed = (typed === '0' ? '' : typed) + d; show(); kit.tones([520 + d * 30], .05, 'triangle', .12); };
      const del = () => { if (locked) return; typed = typed.slice(0, -1); show(); };
      const submit = () => {
        if (locked || !typed) return;
        if (+typed === q.ans) {
          locked = true;
          $('.f-answer').style.cssText = 'background:#e3f8ea;border-color:#2fb36a;color:#1f8a4f';
          $('.tip').textContent = '✅ ถูกต้อง! เก่งมาก'; kit.cheer(); fk.say('Correct! Great job!', 'ถูกต้อง เก่งมาก');
          removeEventListener('keydown', onKey);
          setTimeout(() => { gate.remove(); gate = null; onPass(); }, 1100);
        } else {
          typed = ''; show(); hint();
          $('.tip').textContent = 'เกือบแล้ว! ลองนับรูปดูนะ 💪';
          gate.classList.remove('wrong'); void gate.offsetWidth; gate.classList.add('wrong');
          kit.tones([300, 260], .12); fk.say('Try again!', 'ลองใหม่นะ');
        }
      };
      const onKey = e => {
        if (/^[0-9]$/.test(e.key)) type(+e.key);
        else if (e.key === 'Backspace') del();
        else if (e.key === 'Enter') submit();
        else return;
        e.preventDefault();
      };
      addEventListener('keydown', onKey);
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 'del', 0, 'ok'].forEach(k => {
        const b = el('button', typeof k === 'string' ? k : '', k === 'del' ? '⌫' : k === 'ok' ? 'ตอบ ✓' : k);
        b.setAttribute('aria-label', k === 'del' ? 'ลบ Delete' : k === 'ok' ? 'ตอบ Answer' : k);
        b.onclick = () => k === 'del' ? del() : k === 'ok' ? submit() : type(k);
        $('.f-keys').appendChild(b);
      });
      $('.helpBtn').onclick = hint;
      show(); setTimeout(say, 500);
      fk._gate = { q: () => q, type, submit };   // for tests
    };

    // ── Dress-up / build tray ──
    // cats: [{ id, th, emoji, options: [{ id, th, emoji | color }] }]; every category must be picked before "done" works
    fk.chooser = function ({ cats, value = {}, onPick, onComplete, onDone, doneText }) {
      const tray = el('div', 'f-tray show'), tabs = el('div', 'f-cats'), opts = el('div', 'f-opts'), done = el('button', 'w-btn big', doneText);
      tray.append(tabs, opts, done);
      document.body.appendChild(tray);
      let cur = cats[0].id, completed = false;
      const full = () => cats.every(c => value[c.id]);
      // a mouse wheel scrolls the option row sideways too
      opts.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { opts.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
      let lastCat = null;
      function draw() {
        const keep = lastCat === cur ? opts.scrollLeft : null; lastCat = cur;
        tabs.innerHTML = ''; opts.innerHTML = '';
        cats.forEach(c => {
          const b = el('button', (c.id === cur ? 'on ' : '') + (value[c.id] ? 'done' : ''), `<span class="em">${c.emoji}</span>${c.th}`);
          b.onclick = () => { cur = c.id; draw(); };
          tabs.appendChild(b);
        });
        cats.find(c => c.id === cur).options.forEach(o => {
          const b = el('button', value[cur] === o.id ? 'on' : '', (o.color ? `<span class="dot" style="background:${o.color}"></span>` : `<span class="em">${o.emoji}</span>`) + o.th);
          b.onclick = () => choose(cur, o.id);
          opts.appendChild(b);
        });
        done.disabled = !full();
        // stay where you were; on a new tab show the chosen one
        if (keep != null) opts.scrollLeft = keep;
        else { const on = opts.querySelector('.on'); opts.scrollLeft = on ? on.offsetLeft - opts.clientWidth / 2 + on.offsetWidth / 2 : 0; }
      }
      function choose(cat, id) {
        const first = !value[cat];
        value[cat] = id; kit.tones([660, 880], .06);
        onPick(cat, id, value);
        if (full() && !completed) { completed = true; if (onComplete) onComplete(value); }
        else if (first) { const next = cats.find(c => !value[c.id]); if (next) cur = next.id; }   // move on to the next empty part
        draw();
      }
      done.onclick = () => { if (full()) { tray.classList.remove('show'); onDone(value); } };
      draw();
      return { value, cats, choose, show: v => tray.classList.toggle('show', v), done: () => done.click() };
    };

    // ── v3.14 SELECT screen for every game: ready-made models (presets) + MY BUILD (the custom one, saved) ──
    // presets: [{ id, en, th, c, parts, note? }]; partsInfo: the game's PARTS (to show emoji chips of each part)
    // thumb(parts) → dataURL; onGo(parts, preset) starts the game; onBuild() opens the dress-up chooser
    fk.presetSelect = function ({ key, customKey, t1 = 'SELECT', t2, th, presets, partsInfo = [], customName = ['MY BUILD', 'แบบของฉัน'], thumb, onGo, onBuild, onCursor, extra }) {
      const root = el('div', 'f-sel', `<div class="head"><div class="t1">${t1}</div><div class="t2">${t2}</div><div class="th">${th}</div></div>
        <div class="grid"></div><div class="panel"><img alt=""><div class="info"><b></b><div class="chips"></div><div class="xtra"></div></div><button class="go">เล่นเลย! ▶</button></div>`);
      document.body.appendChild(root);
      const grid = root.querySelector('.grid'), img = root.querySelector('.panel img');
      const thumbs = {};
      let cur = fk.load()[key] || presets[0].id;
      const all = () => presets.concat([{ id: 'custom', en: customName[0], th: customName[1], c: '#ffffff', custom: true, parts: (() => { const v = fk.load()[customKey]; return v && Object.keys(v).length ? v : null; })() }]);
      const chips = parts => partsInfo.map(c => { const o = c.options.find(q => q.id === (parts || {})[c.id]); if (!o) return ''; return `<span>${o.color ? `<i style="background:${o.color}"></i>` : o.emoji}${o.th}</span>`; }).join('');
      function cursor(id, sayIt) {
        cur = id; const p = all().find(q => q.id === id) || presets[0];
        grid.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.id === id));
        img.src = thumbs[id] || ''; img.style.visibility = thumbs[id] ? 'visible' : 'hidden';
        root.querySelector('.info b').textContent = p.custom ? (p.parts ? '🔧 ' + p.th + ' · ' + p.en : '🔧 แต่งเอง · BUILD YOUR OWN') : p.th + ' · ' + p.en;
        root.querySelector('.chips').innerHTML = p.custom && !p.parts ? '<span>✨ เลือกชิ้นส่วนเองทุกชิ้น</span>' : chips(p.parts);
        root.querySelector('.xtra').innerHTML = extra && p.parts ? extra(p.parts) || '' : '';
        root.querySelector('.go').textContent = p.custom ? (p.parts ? '🔧 แต่ง / เล่น ▶' : '🔧 เริ่มแต่ง ▶') : 'เล่นเลย! ▶';
        if (onCursor && p.parts) onCursor(p.parts, p);
        if (sayIt) { kit.tones([660], .05, 'square', .05); fk.say(p.custom ? 'Build your own!' : p.en, p.th); }
      }
      function go() {
        const p = all().find(q => q.id === cur) || presets[0];
        root.classList.remove('show'); kit.tones([523, 784, 1047], .07, 'square', .08);
        fk.write({ [key]: p.id });
        if (p.custom) onBuild(); else onGo(Object.assign({}, p.parts), p);
      }
      root.querySelector('.go').onclick = go;
      function show() {
        const list = all();
        list.forEach(p => { if (p.parts && thumb) { const k = JSON.stringify(p.parts); if (thumbs[p.id + k] === undefined) { try { thumbs[p.id + k] = thumb(p.parts); } catch (e) { thumbs[p.id + k] = ''; } } thumbs[p.id] = thumbs[p.id + k]; } else thumbs[p.id] = ''; });
        grid.innerHTML = '';
        list.forEach(p => {
          const b = el('button', 'card' + (p.custom ? ' custom' : ''), `${thumbs[p.id] ? `<img src="${thumbs[p.id]}" alt="">` : '<div class="ph">🔧</div>'}<div class="nm">${p.custom ? '🔧 ' : ''}${p.en}<span>${p.th}</span></div>`);
          b.style.setProperty('--c', p.c); b.dataset.id = p.id;
          b.onclick = () => { if (cur === p.id) go(); else cursor(p.id, true); };
          grid.appendChild(b);
        });
        if (!list.some(p => p.id === cur)) cur = presets[0].id;
        root.classList.add('show'); cursor(cur);
        const on = grid.querySelector('.card.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
        fk.say('Choose one, or build your own!', 'เลือกแบบเลย หรือแต่งเอง'); kit.tones([392, 523, 659], .07, 'square', .07);
      }
      return { show, hide: () => root.classList.remove('show'), el: root, cursor, go, pick: () => cur };
    };
    // Pictures for the select cards: make(parts) builds the model (in place is fine); it is moved into a little
    // scene of its own, photographed from the front-side, and put back where it was.
    fk.thumbMaker = function (THREE, make, { yaw = -2.35, pitch = .38, w = 230, h = 200 } = {}) {
      let R = null, sc = null, cam = null;
      return parts => {
        if (!R) {
          R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(w, h, false); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
          sc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(28, w / h, .05, 400);
          sc.add(new THREE.HemisphereLight('#ffffff', '#5a4030', 1.9)); const l = new THREE.DirectionalLight('#ffffff', 2.6); l.position.set(5, 8, 6); sc.add(l);
        }
        const o = make(parts), par = o.parent, pos = o.position.clone(), rot = o.rotation.clone(), vis = o.visible;
        o.position.set(0, 0, 0); o.rotation.set(0, yaw, 0); o.visible = true; sc.add(o); o.updateMatrixWorld(true);
        const bb = new THREE.Box3(); o.traverse(m => { if (m.isMesh && m.visible) bb.expandByObject(m); });
        const c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.y, sz.z) * .55, dist = r / Math.tan(14 * Math.PI / 180);
        cam.position.set(c.x, c.y + dist * pitch, c.z + dist * .92); cam.lookAt(c);
        R.render(sc, cam); const url = R.domElement.toDataURL('image/png');
        sc.remove(o); if (par) par.add(o); o.position.copy(pos); o.rotation.copy(rot); o.visible = vis;
        return url;
      };
    };
    // ── v3.14 Real weapons: every gun shoots its own way (shared by the shooting games) ──
    fk.WEAPONS = {
      laser:   { th: 'ยิงรัว', d: 'ยิงเร็วมาก', gap: .11, dmg: 1, sp: 26 },
      blue:    { th: 'เลเซอร์ทะลุ', d: 'ทะลุได้ 3 ตัว', gap: .2, dmg: 1, sp: 30, pierce: 3, long: true },
      rainbow: { th: 'กระจาย 5 ทาง', d: 'ยิงพัด 5 ทาง', gap: .3, dmg: 1, sp: 22, fan: 5 },
      bubble:  { th: 'ฟองยักษ์', d: 'ลูกใหญ่ ช้า โดนง่าย', gap: .3, dmg: 2, sp: 11, size: 1.9 },
      star:    { th: 'ดาว 3 ทาง', d: 'ยิงพัด 3 ทาง', gap: .2, dmg: 1, sp: 24, fan: 3 },
      heart:   { th: 'หัวใจตามเป้า', d: 'วิ่งตามศัตรูเอง', gap: .26, dmg: 1, sp: 15, home: true },
      fire:    { th: 'ลูกไฟระเบิด', d: 'ระเบิดโดนตัวข้าง ๆ', gap: .32, dmg: 2, sp: 20, splash: 2.4 },
      ice:     { th: 'แช่แข็ง', d: 'ศัตรูช้าลง', gap: .2, dmg: 1, sp: 22, freeze: 2.5 },
      bolt:    { th: 'สายฟ้าโซ่', d: 'ช็อตต่อไปอีกตัว', gap: .26, dmg: 1, sp: 30, chain: 5 },
      note:    { th: 'คลื่นเสียง', d: 'วิ่งเป็นคลื่น ทะลุ 2', gap: .16, dmg: 1, sp: 20, wave: true, pierce: 2 },
      candy:   { th: 'ลูกอมคู่', d: 'ยิงทีละ 2 ลูก', gap: .15, dmg: 1, sp: 24, twin: true },
      donut:   { th: 'โดนัทยักษ์', d: 'ทะลุทุกตัว', gap: .45, dmg: 1, sp: 13, pierce: 99, size: 1.6 },
      flower:  { th: 'ดอกไม้ 4 ทิศ', d: 'หน้า 2 + บน + ล่าง', gap: .24, dmg: 1, sp: 22, cross: true },
      ball:    { th: 'บอลเด้ง', d: 'เด้งขอบจอ', gap: .26, dmg: 2, sp: 18, bounce: true },
      rocket:  { th: 'จรวดหนัก', d: 'แรงมาก ตามเป้า', gap: .5, dmg: 4, sp: 16, home: true, splash: 1.6 },
    };
    fk.weaponInfo = id => { const w = fk.WEAPONS[id]; return w ? `<span class="wpn">🔫 ${w.th}</span> ${w.d}` : ''; };

    // ── Joystick: press and push; it keeps working when the finger slides off it (pointer capture) ──
    fk.joystick = function (host, { onDir } = {}) {
      const j = { x: 0, y: 0, dir: null };
      const base = el('div', 'f-joy', '<b class="u">▲</b><b class="d">▼</b><b class="l">◀</b><b class="r">▶</b><i></i>');
      base.setAttribute('role', 'application'); base.setAttribute('aria-label', 'จอยสติ๊ก Joystick');
      host.appendChild(base);
      const knob = base.querySelector('i'), marks = {};
      base.querySelectorAll('b').forEach(b => { marks[b.className] = b; });
      let id = null;
      const setDir = d => { if (d === j.dir) return; const old = j.dir; j.dir = d; Object.entries(marks).forEach(([k, b]) => b.classList.toggle('on', k === d)); if (onDir) onDir(d, old); };
      const set = (x, y) => {
        const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
        j.x = x; j.y = y;
        const r = base.clientWidth * .3; knob.style.transform = `translate(${x * r}px, ${-y * r}px)`;
        const k = Math.hypot(x, y);
        setDir(k < .42 ? (j.dir && k > .3 ? j.dir : null) : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'l' : 'r') : (y > 0 ? 'u' : 'd'));
      };
      const at = e => { const b = base.getBoundingClientRect(), r = b.width * .36; set((e.clientX - b.left - b.width / 2) / r, -(e.clientY - b.top - b.height / 2) / r); };
      j.reset = () => { id = null; base.classList.remove('held'); set(0, 0); };
      base.addEventListener('pointerdown', e => {
        e.preventDefault(); if (fk.paused) return;
        id = e.pointerId; try { base.setPointerCapture(id); } catch (err) {}
        base.classList.add('held'); at(e);
      });
      base.addEventListener('pointermove', e => { if (e.pointerId === id) at(e); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => base.addEventListener(ev, e => { if (e.pointerId === id || ev === 'pointercancel') j.reset(); }));
      base.addEventListener('contextmenu', e => e.preventDefault());
      addEventListener('blur', j.reset);
      j.el = base;
      return j;
    };

    // On phones held sideways the tray sits on the right, so pages move their camera aside
    fk.sideTray = () => innerHeight < 560 && innerWidth > innerHeight;

    // ── HUD: hearts left, big number in the middle, score right ──
    fk.hud = function (label) {
      const h = el('div', 'f-hud', `<div class="box hearts"></div><div class="box main"><b>0</b><span>${label}</span></div><div class="box score"></div>`);
      document.body.appendChild(h);
      return {
        show(v) { h.classList.toggle('show', v); document.body.classList.toggle('f-playing', v); },
        set(hearts, main, score) {
          const put = (s, t) => { const e = h.querySelector(s); if (e.innerHTML !== String(t)) e.innerHTML = t; };
          put('.hearts', hearts); put('.main b', main); put('.score', score);
        },
      };
    };

    // ── End card ──  buttons: [{ text, white, fn }]
    fk.result = function ({ emoji, title, lines, buttons }) {
      const bg = el('div', 'w-modal-bg show f-result', `<div class="w-card"><div class="em">${emoji}</div><h2>${title}</h2><div class="lines">${lines.map(l => `<div>${l}</div>`).join('')}</div><div class="btns"></div></div>`);
      buttons.forEach(b => { const x = el('button', 'w-btn' + (b.white ? ' white' : ''), fk.viaIsland && b.text === '🕹️ กลับอาเขต' ? '🏝️ กลับเกาะ' : b.text); x.onclick = () => { bg.remove(); b.fn(); }; bg.querySelector('.btns').appendChild(x); });
      document.body.appendChild(bg);
      return bg;
    };

    // ── Buttons that can be held down ──
    fk.hold = function (btn, down, up) {
      btn.addEventListener('pointerdown', e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (err) {} btn.classList.add('held'); down(); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, () => { btn.classList.remove('held'); if (up) up(); }));
      btn.addEventListener('contextmenu', e => e.preventDefault());
    };

    const cap = document.getElementById('caption'), ban = document.getElementById('banner');
    let capT, banT;
    fk.caption = (t, ms = 2600) => { if (!cap) return; cap.textContent = t; cap.classList.add('show'); clearTimeout(capT); capT = setTimeout(() => cap.classList.remove('show'), ms); };
    fk.banner = (t, ms = 1600) => { if (!ban) return; ban.textContent = t; ban.classList.add('show'); clearTimeout(banT); banT = setTimeout(() => ban.classList.remove('show'), ms); };
    return fk;
  };
})();
