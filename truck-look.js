/* =========================================================
   truck-look.js — the monster trucks: garage parts, the 20 ready-made trucks and the 3D truck builder.
   Shared by truck.html (the race) and truck_world.html (the open-world playground), v3.8.
     import { TruckLook } from './truck-look.js?v=3.8';
     const T = TruckLook(THREE, kit, fk);  →  T.makeTruck(parts), T.PRESETS, T.PARTS, T.valid(cat, id), T.TRACKS …
   ========================================================= */
export function TruckLook(THREE, kit, fk) {
const { mat, shade } = kit;
const box = (parent, w, h, d, c, x, y, z, shadows = true) => { const m = new THREE.Mesh(kit.UNIT, typeof c === 'string' ? mat(c) : c); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = shadows; m.receiveShadow = true; parent.add(m); return m; };
// ── Garage: what you can choose (15 of each) ──
const COLORS = fk.COLORS;
const TRACKS = {
  desert: { th: 'ทะเลทราย', short: 'ทราย', emoji: '🏜️', sky: '#bfe6ff', fog: '#f6dcae', ground: '#e8c17a', road: '#c99a55', dash: '#fff3d6', slow: '#9b6a37', hemi: ['#fff4d6', '#c9a46a', 1.25] },
  snow:   { th: 'หิมะ', short: 'หิมะ', emoji: '❄️', sky: '#d9efff', fog: '#eef6ff', ground: '#f4f9ff', road: '#cdd9e6', dash: '#6f94bb', slow: '#9fbad6', hemi: ['#ffffff', '#a9c4dd', 1.3] },
  jungle: { th: 'ป่า', short: 'ป่า', emoji: '🌴', sky: '#b8f0d0', fog: '#d4f5dc', ground: '#5fb860', road: '#8a6a45', dash: '#ffe9a8', slow: '#4e321c', hemi: ['#fffbe0', '#5a8a3a', 1.25] },
  city:   { th: 'เมือง', short: 'เมือง', emoji: '🏙️', sky: '#cfe3ff', fog: '#e3edfb', ground: '#a7b0ba', road: '#4a4f5a', dash: '#ffd23f', slow: '#4f97d6', hemi: ['#ffffff', '#8a93a0', 1.3] },
  lava:   { th: 'ภูเขาไฟ', short: 'ภูเขาไฟ', emoji: '🌋', sky: '#3a2230', fog: '#4a2a36', ground: '#3b3340', road: '#5c4c55', dash: '#ff8a3d', slow: '#24201f', hemi: ['#ffd0b0', '#6a3040', 1.45] },
};
// Every place comes at three times of day → 15 tracks
const TIMES = {
  day: {},
  sunset: { sky: '#ffb58a', fog: '#ffc8a2', hemi: ['#ffd0a0', '#6a4a40', 1], sun: ['#ffb070', 1.5], sunAt: [26, 10, -36] },
  night: { sky: '#121a3a', fog: '#18224a', hemi: ['#8aa0ff', '#1c2040', .6], sun: ['#a8b8ff', .45], sunAt: [10, 24, 12] },
};
const trackOf = id => { const [biome, time = 'day'] = String(id).split('_'); return { biome, time, B: TRACKS[biome], T: TIMES[time] }; };
const TRACK_OPTIONS = [];
Object.entries(TRACKS).forEach(([b, B]) => ['day', 'sunset', 'night'].forEach(t => TRACK_OPTIONS.push({ id: t === 'day' ? b : `${b}_${t}`, th: t === 'day' ? B.th : `${B.short} ${t === 'sunset' ? 'ตอนเย็น' : 'กลางคืน'}`, emoji: t === 'day' ? B.emoji : t === 'sunset' ? '🌅' : '🌙' })));
const BODIES = [['pickup', 'กระบะ', '🛻'], ['dino', 'ไดโนเสาร์', '🦖'], ['shark', 'ฉลาม', '🦈'], ['police', 'ตำรวจ', '🚓'], ['fire', 'ดับเพลิง', '🚒'], ['taxi', 'แท็กซี่', '🚕'], ['bull', 'กระทิง', '🐂'], ['monster', 'ตาโต', '👀'],
  ['robot', 'หุ่นยนต์', '🤖'], ['dragon', 'มังกร', '🐉'], ['tiger', 'เสือ', '🐯'], ['unicorn', 'ยูนิคอร์น', '🦄'], ['pirate', 'โจรสลัด', '🏴‍☠️'], ['race', 'รถแข่ง', '🏎️'], ['icecream', 'ไอติม', '🍦']];
const WHEELS = {
  big: { th: 'ล้อยักษ์', emoji: '🛞', R: .98, W: .86 }, spike: { th: 'ล้อหนาม', emoji: '🦔', rim: '#9aa3ae', spikes: true }, gold: { th: 'ล้อทอง', emoji: '🥇', rim: 'gold' },
  glow: { th: 'ล้อไฟ', emoji: '💡', rim: '*#5ff7ff', ring: '#ff7af0' }, fire: { th: 'ล้อเปลวไฟ', emoji: '🔥', rim: '#ff7a1a', ring: '#ffb13d' }, star: { th: 'ล้อดาว', emoji: '⭐', rim: '#ffd23f', star: true },
  candy: { th: 'ล้อลูกกวาด', emoji: '🍬', tire: '#ff8fbf', tread: '#ffffff', rim: '#ffffff' }, snow: { th: 'ล้อหิมะ', emoji: '❄️', tire: '#eef5fc', tread: '#cfe3f5', rim: '#4aa8e8' },
  chrome: { th: 'ล้อโครเมียม', emoji: '🪞', rim: 'chrome' }, rainbow: { th: 'ล้อสายรุ้ง', emoji: '🌈', rim: 'rainbow' }, tractor: { th: 'ล้อแทรกเตอร์', emoji: '🚜', R: 1.06, W: .92, bigTread: true, rim: '#ffd23f' },
  flower: { th: 'ล้อดอกไม้', emoji: '🌸', rim: '#ff8fbf', petals: true }, soccer: { th: 'ล้อฟุตบอล', emoji: '⚽', rim: '#ffffff', dots: true },
  donut: { th: 'ล้อโดนัท', emoji: '🍩', tire: '#c98a4b', tread: '#a8703a', rim: '#ff8fbf', sprinkles: true }, lava: { th: 'ล้อลาวา', emoji: '🌋', tire: '#2a2328', tread: '*#ff7a1a', rim: '#3a3038', ring: '#ff7a1a' },
};
const RAINBOW = ['#e4574f', '#f28c38', '#ffd23f', '#4fb86a', '#4aa8e8', '#9a6fd0'];
const PIPES = {
  twin: { th: 'ท่อคู่', emoji: '💨', kind: 'up', xs: [-.62, .62], m: 'chrome', smoke: '#dde2e8' },
  giant: { th: 'ท่อยักษ์', emoji: '🏭', kind: 'up', xs: [0], r: .22, h: 1.6, m: '#3a3f4b', flare: .3, smoke: '#4a4f5a', big: true },
  fire: { th: 'ท่อไฟ', emoji: '🔥', kind: 'side', m: 'chrome', smoke: '#ff9a3d', always: true },
  rainbow: { th: 'ท่อสายรุ้ง', emoji: '🌈', kind: 'up', xs: [-.62, .62], stripes: RAINBOW, m: 'chrome', smoke: 'rainbow' },
  quad: { th: 'ท่อสี่', emoji: '4️⃣', kind: 'up', xs: [-.75, -.25, .25, .75], r: .08, h: 1.2, m: 'chrome', smoke: '#dde2e8' },
  gold: { th: 'ท่อทอง', emoji: '👑', kind: 'up', xs: [-.62, .62], m: 'gold', smoke: '#fff1a8' },
  side: { th: 'ท่อข้าง', emoji: '➡️', kind: 'side', m: 'chrome', smoke: '#c9ced6' },
  bubble: { th: 'ท่อฟองสบู่', emoji: '🫧', kind: 'up', xs: [0], r: .16, h: 1.1, m: '#4aa8e8', smoke: 'bubble' },
  heart: { th: 'ท่อหัวใจ', emoji: '💖', kind: 'up', xs: [-.5, .5], m: '#ff8fbf', smoke: '#ff6f9f' },
  star: { th: 'ท่อดาว', emoji: '✨', kind: 'up', xs: [0], r: .14, m: '#ffd23f', flare: .24, smoke: '#ffe066' },
  trumpet: { th: 'ท่อแตร', emoji: '🎺', kind: 'up', xs: [-.62, .62], m: 'gold', flare: .34, smoke: '#f4f7fa' },
  dragon: { th: 'ท่อมังกร', emoji: '🐉', kind: 'back', m: '#2f7a4f', smoke: '#7dffa0', flame: '#5dff7a', always: true },
  snow: { th: 'ท่อหิมะ', emoji: '❄️', kind: 'up', xs: [-.62, .62], m: '#e8f4ff', smoke: '#ffffff' },
  candy: { th: 'ท่อลูกกวาด', emoji: '🍭', kind: 'up', xs: [-.62, .62], stripes: ['#ffffff', '#ff5a8a', '#ffffff', '#ff5a8a', '#ffffff', '#ff5a8a'], m: '#ffffff', smoke: '#ffb3cc' },
  rocket: { th: 'ท่อจรวด', emoji: '🚀', kind: 'rear', m: '#5b6472', smoke: '#cfe9ff', flame: '#6fd3ff', always: true },
};
const toOpts = o => Object.entries(o).map(([id, x]) => ({ id, th: x.th, emoji: x.emoji }));
const PARTS = [
  { id: 'body', th: 'ตัวรถ', emoji: '🛻', options: BODIES.map(([id, th, emoji]) => ({ id, th, emoji })) },
  { id: 'color', th: 'สี', emoji: '🎨', options: COLORS },
  { id: 'wheel', th: 'ล้อ', emoji: '🛞', options: toOpts(WHEELS) },
  { id: 'pipe', th: 'ท่อไอเสีย', emoji: '💨', options: toOpts(PIPES) },
  { id: 'track', th: 'สนามแข่ง', emoji: '🏁', options: TRACK_OPTIONS },
];
const valid = (cat, id) => PARTS.find(p => p.id === cat).options.some(o => o.id === id);

// ── v3.8 SELECT YOUR TRUCK: 20 ready-made trucks (our own combos of the garage parts) + MY TRUCK (the garage) ──
// speed / crush / nitro 1–5: speed = top speed, crush = how fast you keep going after hitting things, nitro = 🔥 at the start
const PRESETS = [
  { id: 'rex',      en: 'T-REX',        th: 'ทีเร็กซ์',      c: '#7dff8a', parts: { body: 'dino', color: 'green', wheel: 'spike', pipe: 'dragon' }, speed: 3, crush: 5, nitro: 2 },
  { id: 'jaws',     en: 'BIG JAWS',     th: 'ฉลามยักษ์',     c: '#5fd0ff', parts: { body: 'shark', color: 'sky', wheel: 'chrome', pipe: 'bubble' }, speed: 4, crush: 3, nitro: 3 },
  { id: 'cop',      en: 'SUPER COP',    th: 'ตำรวจสายฟ้า',   c: '#6f9bff', parts: { body: 'police', color: 'blue', wheel: 'glow', pipe: 'twin' }, speed: 5, crush: 2, nitro: 3 },
  { id: 'blaze',    en: 'FIRE BLAZE',   th: 'ดับเพลิงเปลวไฟ', c: '#ff6a4a', parts: { body: 'fire', color: 'red', wheel: 'fire', pipe: 'fire' }, speed: 3, crush: 4, nitro: 4 },
  { id: 'cab',      en: 'TURBO TAXI',   th: 'แท็กซี่เทอร์โบ', c: '#ffd23f', parts: { body: 'taxi', color: 'yellow', wheel: 'big', pipe: 'quad' }, speed: 4, crush: 3, nitro: 2 },
  { id: 'bull',     en: 'BULL DOZER', th: 'กระทิงดุ',     c: '#ff5a5a', parts: { body: 'bull', color: 'black', wheel: 'tractor', pipe: 'giant' }, speed: 2, crush: 5, nitro: 3 },
  { id: 'eyes',     en: 'GOGGLE EYES',  th: 'ตาโตจอมซน',     c: '#c18bff', parts: { body: 'monster', color: 'purple', wheel: 'soccer', pipe: 'star' }, speed: 4, crush: 3, nitro: 3 },
  { id: 'robo',     en: 'ROBO CRUSH',   th: 'หุ่นยนต์บดขยี้', c: '#cfd8e3', parts: { body: 'robot', color: 'silver', wheel: 'chrome', pipe: 'rocket' }, speed: 3, crush: 5, nitro: 2 },
  { id: 'drago',    en: 'JADE DRAGON',  th: 'มังกรหยก',      c: '#2bd5a0', parts: { body: 'dragon', color: 'teal', wheel: 'lava', pipe: 'dragon' }, speed: 4, crush: 4, nitro: 2 },
  { id: 'tiger',    en: 'TIGER CLAW',   th: 'เสือกรงเล็บ',    c: '#ff9a3d', parts: { body: 'tiger', color: 'orange', wheel: 'spike', pipe: 'side' }, speed: 5, crush: 3, nitro: 2 },
  { id: 'uni',      en: 'RAINBOW UNI',  th: 'ยูนิคอร์นสายรุ้ง', c: '#ff8fbf', parts: { body: 'unicorn', color: 'pink', wheel: 'rainbow', pipe: 'rainbow' }, speed: 4, crush: 2, nitro: 5 },
  { id: 'pirate',   en: 'SEA PIRATE',   th: 'โจรสลัดทะเล',   c: '#e2c48a', parts: { body: 'pirate', color: 'brown', wheel: 'gold', pipe: 'trumpet' }, speed: 3, crush: 4, nitro: 3 },
  { id: 'racer',    en: 'RACE ROCKET',  th: 'รถแข่งจรวด',    c: '#ff4a6a', parts: { body: 'race', color: 'red', wheel: 'chrome', pipe: 'rocket' }, speed: 5, crush: 1, nitro: 5 },
  { id: 'cone',     en: 'ICE CREAM',    th: 'ไอติมหวานเย็น',  c: '#ffd0ea', parts: { body: 'icecream', color: 'white', wheel: 'candy', pipe: 'candy' }, speed: 3, crush: 2, nitro: 5 },
  { id: 'gold',     en: 'GOLD KING',    th: 'ราชาทองคำ',     c: '#ffcc33', parts: { body: 'pickup', color: 'gold', wheel: 'gold', pipe: 'gold' }, speed: 4, crush: 4, nitro: 3 },
  { id: 'frosty',   en: 'FROSTY',       th: 'หิมะใส',        c: '#d8fbff', parts: { body: 'shark', color: 'white', wheel: 'snow', pipe: 'snow' }, speed: 4, crush: 3, nitro: 3 },
  { id: 'lava',     en: 'LAVA BEAST',   th: 'สัตว์ร้ายลาวา',  c: '#ff7a1a', parts: { body: 'dino', color: 'black', wheel: 'lava', pipe: 'fire' }, speed: 3, crush: 5, nitro: 3 },
  { id: 'bloom',    en: 'FLOWER POWER', th: 'พลังดอกไม้',     c: '#ffb3d9', parts: { body: 'monster', color: 'lime', wheel: 'flower', pipe: 'heart' }, speed: 3, crush: 2, nitro: 5 },
  { id: 'donut',    en: 'DONUT DASH',   th: 'โดนัทซิ่ง',      c: '#e8a86a', parts: { body: 'pickup', color: 'pink', wheel: 'donut', pipe: 'bubble' }, speed: 4, crush: 3, nitro: 4 },
  { id: 'night',    en: 'NIGHT STAR',   th: 'ดาวราตรี',       c: '#a0b4ff', parts: { body: 'race', color: 'black', wheel: 'star', pipe: 'star' }, speed: 5, crush: 3, nitro: 2 },
];
const MY_TRUCK = { id: 'custom', en: 'MY TRUCK', th: 'แต่งรถเอง', c: '#ffffff', speed: 3, crush: 3, nitro: 3, custom: true };
PRESETS.forEach(p => Object.keys(p.parts).forEach(k => { if (!valid(k, p.parts[k])) console.warn('truck preset part', p.id, k, p.parts[k]); }));

// ── Shared bits ──
const add = (parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0, shadow = true) => {
  const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
};
const glow = {}; const glowMat = c => glow[c] || (glow[c] = new THREE.MeshBasicMaterial({ color: c }));
const GLASS = new THREE.MeshLambertMaterial({ color: '#bfe7ff', transparent: true, opacity: .45 });
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16), CONE = new THREE.ConeGeometry(1, 1, 8), OCTA = new THREE.OctahedronGeometry(.36);
const cyl = (parent, r, h, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = add(parent, CYL, m, x, y, z, rx, ry, rz); o.scale.set(r, h, r); return o; };
// Many boxes of the same colour drawn as one InstancedMesh (scenery, curbs, crowd); a colour starting with * glows
function Batch() {
  const lists = new Map();
  return {
    add(c, w, h, d, x, y, z, ry = 0, rx = 0) { if (!lists.has(c)) lists.set(c, []); lists.get(c).push([w, h, d, x, y, z, ry, rx]); },
    build(parent, shadow = true) {
      const o = new THREE.Object3D();
      lists.forEach((list, c) => {
        const m = new THREE.InstancedMesh(kit.UNIT, c[0] === '*' ? glowMat(c.slice(1)) : mat(c), list.length);
        list.forEach(([w, h, d, x, y, z, ry, rx], i) => { o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.scale.set(w, h, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
        m.castShadow = shadow && c[0] !== '*'; m.receiveShadow = true; parent.add(m);
      });
    },
  };
}
// Flat sign with text on it (unlike label sprites it hides behind things)
function textPlane(text, w, h, bg, fg, size = .62) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.draw = (t, b = bg, f = fg) => {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = b; g.beginPath(); if (g.roundRect) g.roundRect(4, 4, c.width - 8, c.height - 8, 36); else g.rect(4, 4, c.width - 8, c.height - 8); g.fill();
    g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke();
    g.fillStyle = f; g.font = `700 ${Math.round(c.height * size)}px Fredoka, "Noto Sans Thai", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, c.width / 2, c.height * .54); tex.needsUpdate = true;
  };
  m.draw(text); return m;
}

// ── Monster truck (faces −z). g → rig (jumps, flips around its middle) → inner (wheels + top) ──
// 'chrome' / 'gold' = polished metal, '*#rrggbb' = glowing, other colours = glossy paint
const M = c => c === 'chrome' ? kit.chrome('#d5dbe3') : c === 'gold' ? kit.chrome('#ffcc33') : c[0] === '*' ? glowMat(c.slice(1)) : kit.shiny(c);
function makeTruck(v) {
  const T = { g: new THREE.Group(), rig: new THREE.Group(), inner: new THREE.Group(), top: new THREE.Group(), wheels: [], tips: [], flames: [], lights: [], lightCols: ['#ff4a4a', '#4a8bff'], v };
  T.g.add(T.rig); T.rig.add(T.inner); T.inner.add(T.top); T.rig.position.y = 1.2; T.inner.position.y = -1.2;
  const NO = '#c9ced6', C = v.color ? fk.colorOf(v.color) : NO, D = shade(C, .72), K = '#2b2f38', CH = M('chrome');
  const P = v.color ? kit.shiny(C) : mat(NO), PD = v.color ? kit.shiny(D) : mat(shade(NO, .8));
  const WH = WHEELS[v.wheel] || {}, R = WH.R || .82, W = WH.W || .72, b = R + .62;   // wheel size, body height
  T.R = R;
  // wheels
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], wi) => {
    const wg = new THREE.Group(); wg.position.set(sx * 1.12, R, sz * 1.2); T.inner.add(wg); T.wheels.push(wg);
    add(wg, CYL, WH.tire || K, 0, 0, 0, 0, 0, Math.PI / 2).scale.set(R, W, R);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2, m = box(wg, W + .06, WH.bigTread ? .26 : .14, WH.bigTread ? .38 : .3, WH.tread ? M(WH.tread) : '#1e2128', 0, Math.sin(a) * R, Math.cos(a) * R);
      m.rotation.x = Math.PI / 2 - a;
    }
    const rim = !v.wheel ? mat(NO) : WH.rim === 'rainbow' ? M(RAINBOW[wi]) : M(WH.rim || C);
    add(wg, CYL, rim, sx * .04, 0, 0, 0, 0, Math.PI / 2).scale.set(R * .52, W + .03, R * .52);
    add(wg, CYL, v.wheel === 'gold' ? M('gold') : CH, sx * .08, 0, 0, 0, 0, Math.PI / 2).scale.set(R * .18, W + .04, R * .18);
    const face = sx * (W / 2 + .04);
    if (WH.ring) { const t = add(wg, new THREE.TorusGeometry(R * .78, .05, 6, 28), glowMat(WH.ring), face, 0, 0, 0, Math.PI / 2); t.castShadow = false; }
    if (WH.spikes) for (let i = 0; i < 12; i++) {
      const a = (i + .5) / 12 * Math.PI * 2, s = add(wg, CONE, CH, (i % 2 ? .2 : -.2), Math.sin(a) * (R + .13), Math.cos(a) * (R + .13), Math.PI / 2 - a);
      s.scale.set(.09, .3, .09);
    }
    if (WH.star) [0, Math.PI / 4].forEach(r => { const s = box(wg, .04, R * .62, R * .62, glowMat('#fff3a0'), face, 0, 0, false); s.rotation.x = r; });
    if (WH.petals) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; box(wg, .05, .2, .2, '#ffffff', face, Math.sin(a) * R * .34, Math.cos(a) * R * .34, false); }
    if (WH.dots) for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; box(wg, .05, .14, .14, K, face, Math.sin(a) * R * .32, Math.cos(a) * R * .32, false); }
    if (WH.sprinkles) for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, m = box(wg, .05, .05, .16, RAINBOW[k % 6], face, Math.sin(a) * R * .7, Math.cos(a) * R * .7, false); m.rotation.x = a * 1.7; }
  });
  // chassis, axles, springs
  const t = T.top;
  box(t, 1.7, .22, 2.9, '#3a3f4b', 0, R, 0); [-1.2, 1.2].forEach(z => box(t, 2.3, .14, .14, '#2b2f38', 0, R, z));
  [[-.7, -1.2], [.7, -1.2], [-.7, 1.2], [.7, 1.2]].forEach(([x, z]) => cyl(t, .1, .62, M('#ffd23f'), x, R + .32, z));
  // body
  box(t, 2.1, .56, 3.1, P, 0, b, 0); box(t, 2.14, .12, 3.02, PD, 0, b - .12, 0);
  box(t, 1.4, .3, .06, K, 0, b, -1.57);
  [-.72, .72].forEach(x => box(t, .32, .2, .06, glowMat('#fff6c2'), x, b + .06, -1.58, false));
  [-1.64, 1.64].forEach(z => box(t, 2.24, .18, .2, CH, 0, b - .3, z));
  [-.72, .72].forEach(x => box(t, .28, .16, .05, glowMat('#ff5a4f'), x, b + .04, 1.57, false));
  // cab: roof, pillars, glass, Summer's yellow helmet inside
  box(t, 1.72, .12, 1.25, P, 0, b + .95, .2);
  [[-.8, -.38], [.8, -.38], [-.8, .78], [.8, .78]].forEach(([x, z]) => box(t, .1, .64, .1, PD, x, b + .6, z));
  add(t, kit.UNIT, GLASS, 0, b + .6, .2, 0, 0, 0, false).scale.set(1.62, .62, 1.15);
  box(t, .4, .38, .38, '#ffd23f', -.36, b + .56, .18); box(t, .32, .12, .03, '#34495e', -.36, b + .6, -.02, false);
  [-.47, 0, .47].forEach(x => box(t, .1, .1, .1, glowMat('#fff3a0'), x, b + 1.06, -.3, false));
  // bed at the back
  [-1, 1].forEach(x => box(t, .1, .34, .78, PD, x, b + .45, 1.18)); box(t, 2.1, .34, .1, PD, 0, b + .45, 1.55);
  const B = v.body, light = (c, x, y, z, w = .55) => T.lights.push(box(t, w, .18, .3, glowMat(c).clone(), x, y, z, false));
  if (B === 'dino') {
    for (let i = 0; i < 6; i++) { const m = box(t, .3, .3, .3, '#ffd23f', 0, b + (i < 3 ? 1.04 : .5), -.1 + i * .38); m.rotation.x = Math.PI / 4; }
    [-.5, .5].forEach(x => { box(t, .36, .34, .3, '#ffffff', x, b + .42, -1.15); box(t, .16, .2, .05, K, x, b + .42, -1.31, false); });
    for (let i = 0; i < 6; i++) { const m = box(t, .14, .14, .14, '#ffffff', -.6 + i * .24, b - .14, -1.62, false); m.rotation.z = Math.PI / 4; }
    box(t, .6, .36, .9, P, 0, b + .2, 2.0); box(t, .36, .24, .7, PD, 0, b + .26, 2.7);
  }
  if (B === 'shark') {
    const f = box(t, .16, 1.0, .9, P, 0, b + 1.4, .45); f.rotation.x = -.45;
    box(t, 2.16, .2, 2.2, '#f4f7fa', 0, b - .2, -.4);
    for (let i = 0; i < 7; i++) { const m = box(t, .16, .16, .16, '#ffffff', -.66 + i * .22, b - .1, -1.62, false); m.rotation.z = Math.PI / 4; }
    [-1.07, 1.07].forEach(x => [0, 1, 2].forEach(i => box(t, .03, .3, .06, PD, x, b + .05, -.9 + i * .18, false)));
    [-.5, .5].forEach(x => box(t, .2, .2, .06, K, x, b + .3, -1.57, false));
  }
  if (B === 'police') {
    box(t, 2.16, .32, 1.1, '#ffffff', 0, b + .02, .1);
    box(t, .3, .3, .05, '#ffd23f', 1.09, b + .05, .1, false); box(t, .3, .3, .05, '#ffd23f', -1.09, b + .05, .1, false);
    light('#ff4a4a', -.3, b + 1.1, .2); light('#4a8bff', .3, b + 1.1, .2);
  }
  if (B === 'fire') {
    [-.45, .45].forEach(x => box(t, .08, .08, 2.6, CH, x, b + 1.14, .55)); for (let i = 0; i < 7; i++) box(t, .9, .06, .06, CH, 0, b + 1.14, -.6 + i * .36);
    box(t, 2.16, .12, 3.04, '#ffffff', 0, b + .12, 0);
    T.lightCols = ['#ff4a4a', '#ff4a4a']; light('#ff4a4a', -.55, b + 1.08, -.36, .3); light('#ff4a4a', .55, b + 1.08, -.36, .3);
  }
  if (B === 'taxi') {
    for (let i = 0; i < 12; i++) box(t, 2.16, .12, .25, i % 2 ? '#111111' : '#ffffff', 0, b + .1, -1.38 + i * .25);
    box(t, .7, .26, .3, '#ffd23f', 0, b + 1.15, .2); box(t, .5, .08, .02, K, 0, b + 1.15, .04, false);
  }
  if (B === 'bull') {
    [-1, 1].forEach(s => { const h = box(t, .8, .14, .14, '#fff3d6', s * .8, b + .45, -1.45); h.rotation.z = s * .3; box(t, .14, .42, .14, '#fff3d6', s * 1.18, b + .72, -1.45); });
    const r = add(t, new THREE.TorusGeometry(.14, .035, 6, 16), M('gold'), 0, b - .22, -1.68); r.castShadow = false;
    [-.25, .25].forEach(x => box(t, .12, .1, .03, K, x, b - .05, -1.61, false));
  }
  if (B === 'monster') {
    [-.42, .42].forEach(x => { add(t, new THREE.SphereGeometry(.32, 16, 12), '#ffffff', x, b + 1.28, -.2); add(t, new THREE.SphereGeometry(.14, 12, 8), K, x, b + 1.3, -.48); });
    for (let i = 0; i < 5; i++) { const m = box(t, .16, .5, .16, '#9a6fd0', -.5 + i * .25, b + 1.25, .6); m.rotation.z = (i - 2) * .25; }
    for (let i = 0; i < 7; i++) { const m = box(t, .14, .14, .14, '#ffffff', -.66 + i * .22, b - .12, -1.62, false); m.rotation.z = Math.PI / 4; }
  }
  if (B === 'robot') {
    cyl(t, .03, .8, CH, .5, b + 1.4, .6); add(t, new THREE.SphereGeometry(.1, 10, 8), glowMat('#ff5f6d'), .5, b + 1.82, .6, 0, 0, 0, false);
    box(t, 1.5, .14, .04, glowMat('#5ff7ff'), 0, b + .74, -.43, false);
    [-1.06, 1.06].forEach(x => [-.9, -.3, .3, .9].forEach(z => cyl(t, .06, .04, CH, x, b + .12, z, 0, 0, Math.PI / 2)));
  }
  if (B === 'dragon') {
    [-1, 1].forEach(s => { const w = box(t, 1.1, .08, 1.0, PD, s * 1.5, b + .62, .4); w.rotation.z = s * .5; add(t, CONE, '#fff3d6', s * .5, b + 1.25, -.1).scale.set(.1, .4, .1); });
    for (let i = 0; i < 5; i++) { const m = box(t, .26, .26, .26, '#e4574f', 0, b + (i < 2 ? 1.04 : .5), .3 + i * .34); m.rotation.x = Math.PI / 4; }
  }
  if (B === 'tiger') {
    for (let i = 0; i < 6; i++) box(t, 2.16, .44, .1, K, 0, b, -1.25 + i * .5);
    [-1, 1].forEach(s => { box(t, .28, .26, .12, P, s * .55, b + 1.14, .1); box(t, .14, .14, .13, '#ffb3c8', s * .55, b + 1.12, .1, false); });
    [-.5, .5].forEach(x => box(t, .2, .2, .06, '#7dff7a', x, b + .3, -1.57, false));
  }
  if (B === 'unicorn') {
    add(t, CONE, M('gold'), 0, b + .62, -1.62, -1).scale.set(.12, .8, .12);
    RAINBOW.forEach((c, i) => box(t, .22, .3, .28, c, 0, b + 1.1, -.28 + i * .2));
  }
  if (B === 'pirate') {
    cyl(t, .06, 1.9, '#8a5a2a', 0, b + 1.2, 1.15); box(t, .04, .64, .9, K, 0, b + 1.82, 1.62);
    [-1, 1].forEach(s => { box(t, .02, .2, .2, '#ffffff', s * .03, b + 1.88, 1.62, false); box(t, .02, .06, .3, '#ffffff', s * .03, b + 1.72, 1.62, false); });
    box(t, 2.16, .06, 3.12, M('gold'), 0, b + .28, 0, false);
  }
  if (B === 'race') {
    [-.7, .7].forEach(x => box(t, .08, .4, .1, K, x, b + .66, 1.45)); box(t, 2.3, .08, .5, PD, 0, b + .9, 1.45);
    [-1.07, 1.07].forEach(x => { cyl(t, .3, .04, '#ffffff', x, b + .02, .1, 0, 0, Math.PI / 2); box(t, .05, .3, .07, K, x * 1.02, b + .02, .1, false); });
    [-.18, .18].forEach(x => box(t, .14, .02, 3.12, '#ffffff', x, b + .29, 0, false));
  }
  if (B === 'icecream') {
    add(t, CONE, '#d9a05b', 0, b + .9, 1.15, Math.PI).scale.set(.45, 1.0, .45);
    add(t, new THREE.SphereGeometry(.48, 16, 12), '#ff8fbf', 0, b + 1.48, 1.15); add(t, new THREE.SphereGeometry(.38, 16, 12), '#9fe8c8', 0, b + 1.9, 1.15);
    add(t, new THREE.SphereGeometry(.12, 10, 8), '#e4574f', 0, b + 2.3, 1.15);
  }
  // exhaust: where the smoke comes out (tips) + flames for nitro
  const PI = PIPES[v.pipe];
  const tip = (x, y, z, dir) => { const o = new THREE.Object3D(); o.position.set(x, y, z); t.add(o); T.tips.push({ o, dir });
    const f = add(t, CONE, new THREE.MeshBasicMaterial({ color: (PI && PI.flame) || '#ffb13d', transparent: true, opacity: .9 }), x, dir === 'up' ? y + .35 : y, dir === 'up' ? z : z + .35, dir === 'up' ? 0 : Math.PI / 2, 0, 0, false);
    f.scale.set(PI && PI.kind === 'rear' ? .3 : .16, .7, PI && PI.kind === 'rear' ? .3 : .16); f.visible = false; T.flames.push(f); };
  if (!PI) cyl(t, .1, .5, NO, .6, b + .5, .85);
  else if (PI.kind === 'up') PI.xs.forEach(x => {
    const r = PI.r || .1, h = PI.h || 1.4, y0 = b + .2;
    if (PI.stripes) PI.stripes.forEach((c, i) => cyl(t, r + .01, h / PI.stripes.length, M(c), x, y0 + (i + .5) * h / PI.stripes.length, .86));
    else cyl(t, r, h, M(PI.m), x, y0 + h / 2, .86);
    cyl(t, PI.flare || r + .03, .14, M(PI.m), x, y0 + h, .86);
    tip(x, y0 + h + .06, .86, 'up');
  });
  else if (PI.kind === 'side') [-1.13, 1.13].forEach(x => { cyl(t, .12, 1.7, M(PI.m), x, b - .18, .72, Math.PI / 2); tip(x, b - .18, 1.58, 'back'); });
  else if (PI.kind === 'back') [-.6, .6].forEach(x => { cyl(t, .14, .6, M(PI.m), x, b - .16, 1.85, Math.PI / 2); box(t, .36, .2, .2, '#ffd23f', x, b - .16, 2.1, false); tip(x, b - .16, 2.2, 'back'); });
  else { cyl(t, .3, .6, M(PI.m), 0, b + .26, 1.8, Math.PI / 2); cyl(t, .4, .16, CH, 0, b + .26, 2.12, Math.PI / 2); tip(0, b + .26, 2.2, 'back'); }
  T.smoke = PI ? PI.smoke : '#dde2e8'; T.always = !!(PI && PI.always); T.bigSmoke = !!(PI && PI.big);
  T.g.traverse(o => { if (o.isMesh) o.userData.truck = true; });
  return T;
}


return { GLASS, CONE, OCTA, COLORS, TRACKS, TIMES, trackOf, TRACK_OPTIONS, BODIES, WHEELS, PIPES, RAINBOW, PARTS, valid, PRESETS, MY_TRUCK, add, glow, glowMat, cyl, Batch, textPlane, M, makeTruck, CYL };
}
