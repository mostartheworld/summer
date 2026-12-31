// island.js — the 3D island (Summer's World home page). Loaded by index.html as an ES module.
// v3.23: moved out of index.html so the page is small, the code is cached separately and is easy to read/edit.
// Sections (search for "// ── "): world layout & PLACES · tile grid · rides (FUN) · hunt · Three.js setup · ground/terrain ·
// river & bridges · fun-ride meshes · lighthouse · lifts · houses · props · sky train · Summer & townsfolk · sky & weather ·
// cards/UI · update loop · GFX auto-quality · debug hooks (window.__island)
/* =========================================================
   Summer's World — 3D voxel town on a floating island
   - v3.9 spiral island: the ground (front: plaza + lake) and three terraces stacked like a wedding cake (RINGS),
     the peak towards the back. v3.9.1: stone stairways on all four sides of every level lead up to the summit,
     where the big lift to the Arcade stands. Houses stand in rows along straight streets on every level.
   - Each building = one activity page (PLACES below), each with its own shape (HOUSE_STYLE → neon-look.js fl.house: its own body + roof)
   - Drag = rotate camera, pinch/scroll = zoom. While the island turns, signs swing and Summer turns to wave
   - Walk: tap the ground (path-finding), arrow keys/WASD, d-pad, or tap the round mini-map
   - Sky buttons (right side): time of day, weather (rain → umbrella, snow → snowmen), festival (Christmas)
   - v3.9: no more stars for visiting houses (Summer didn't care) — only the game coins 🪙 that open the Arcade
   To add a new activity: add one entry to PLACES on a free 3×2 spot (the floor is worked out from x, y).
   ========================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TownLook } from './town-look.js?v=3.0';
import { islandFX } from './island-fx.js?v=3.28';
const kit = WorldKit(THREE, OrbitControls);   // shared Summer model, voxel helpers, sounds (world-kit.js)
const fk = FloorKit(kit);               // only the lift doors are used here
const look = TownLook(THREE, kit);      // roofs, windows, trees, water, clouds (town-look.js)
// v3.24 themes: 'neon' = the cyberpunk city (default, neon-look.js) · 'fantasy' = the v3.21 painted village (fantasy-look.js), kept
// as a spare. The 🎨 sky button swaps them (saved in localStorage) and reloads the page. Everything that looks different
// branches on NEON; the layout, rides and games are the same in both.
// v3.33 the user found neon too dark → it is retired. 'meadow' = a bright storybook meadow (default): sunny yellow-green
// grass, teal water, cream boulders, white brush doodles — our own painting, built on the fantasy code with its own
// colours. 'fantasy' stays as the spare. (neon-look.js is kept in the repo but no longer chosen.)
const THEME = (() => { try { return localStorage.getItem('summerWorld.theme') === 'fantasy' ? 'fantasy' : 'meadow'; } catch (e) { return 'meadow'; } })();
const NEON = false, MEADOW = THEME === 'meadow';
const MEADOW_PAL = {
  grass: '#d2c83a', grassLight: '#e8dc56', grassDark: '#93ad34', grassTeal: '#5fa66a',
  path: '#f4ecd2', pathEdge: '#ddd2a2', sand: '#f2e4ae', wetSand: '#d9c98c',
  rockA: '#ece7d6', rockB: '#3d5c4c', rockC: '#f6f2e4', rockMoss: '#86b44a',
  sea: '#1fa58c', seaDeep: '#11645f', foam: '#f7f4e6',
  autumn: ['#e8603c', '#f08a3a', '#eab43c', '#d9533f'], round: ['#6fae3f', '#8cc04a', '#4f9a5a', '#a8c94a'],
  pine: ['#2f6f5a', '#3a7f5f', '#26594f'], bush: ['#7fb848', '#9cc850', '#5fa04f'],
};
await import('./fantasy-look.js?v=3.37');
const fl = window.FantasyLook(THREE, kit, MEADOW ? MEADOW_PAL : null);

// ── World layout (tile grid; 1 tile = 1 unit in 3D) ──
const MAP_W = 68, MAP_H = 56;   // v3.8: bigger again (v3.5 was 56×46, before that 40×33)
const FLOOR_Y = [0, 2.5, 5, 7.5];          // v3.9 spiral island: ground, terrace 1, terrace 2, the summit
// Each terrace is a rectangle of tiles (inclusive), stacked like a wedding cake. The peak sits towards the back,
// so from the usual camera (looking from the front) the high rings don't hide the low ones.
const RINGS = [null, { x0: 6, y0: 5, x1: 61, y1: 41 }, { x0: 13, y0: 11, x1: 54, y1: 33 }, { x0: 20, y0: 17, x1: 47, y1: 26 }];
const PLAZA = { x: 31, y: 47, w: 6, h: 5 };
const FOUNTAIN = { x: 33, y: 49 };
const LAKE = { cx: 10, cy: 50.5, rx: 4.6, ry: 2.4 };
const SPAWN = { x: 33.5, y: 52.5 };
// Floor of each tile: how many terrace rectangles it is inside (0 = ground … 3 = summit)
function levelOf(x, y) {
  let L = 0;
  for (let k = 1; k < RINGS.length; k++) { const r = RINGS[k]; if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) L = k; }
  return L;
}
// Stairways: a block of stair tiles (x, y, w, h) on the LOWER floor, climbing in direction dir ('n' = towards the back,
// 's' = towards the front, 'e', 'w'); the top end joins floor hi, the bottom end joins floor lo.
// v3.9.1: a stairway on every side of every level (front, back, left, right) — 12 in all.
const RUNS = [
  // ground → terrace 1
  { x: 33, y: 42, w: 2, h: 3, dir: 'n', lo: 0, hi: 1 },     // front, above the plaza
  { x: 33, y: 3,  w: 2, h: 2, dir: 's', lo: 0, hi: 1 },     // back
  { x: 4,  y: 22, w: 2, h: 2, dir: 'e', lo: 0, hi: 1 },     // left
  { x: 62, y: 22, w: 2, h: 2, dir: 'w', lo: 0, hi: 1 },     // right
  // terrace 1 → terrace 2
  { x: 33, y: 34, w: 2, h: 3, dir: 'n', lo: 1, hi: 2 },     // front
  { x: 33, y: 9,  w: 2, h: 2, dir: 's', lo: 1, hi: 2 },     // back
  { x: 10, y: 22, w: 3, h: 2, dir: 'e', lo: 1, hi: 2 },     // left
  { x: 55, y: 22, w: 3, h: 2, dir: 'w', lo: 1, hi: 2 },     // right
  // terrace 2 → summit
  { x: 33, y: 27, w: 2, h: 3, dir: 'n', lo: 2, hi: 3 },     // front
  { x: 33, y: 14, w: 2, h: 3, dir: 's', lo: 2, hi: 3 },     // back
  { x: 17, y: 21, w: 3, h: 2, dir: 'e', lo: 2, hi: 3 },     // left
  { x: 48, y: 21, w: 3, h: 2, dir: 'w', lo: 2, hi: 3 },     // right
]
const CLIMB = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
RUNS.forEach(r => { r.c = CLIMB[r.dir]; r.len = r.c[0] ? r.w : r.h; });
const STAIRS = [];
RUNS.forEach(r => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) STAIRS.push([x, y]); });
const runAt = (x, y) => RUNS.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
// how far up the stairway a point is: 0 at the bottom edge, 1 at the top edge
function runT(r, px, py) {
  const t = r.dir === 'n' ? (r.y + r.h - py) / r.h : r.dir === 's' ? (py - r.y) / r.h : r.dir === 'w' ? (r.x + r.w - px) / r.w : (px - r.x) / r.w;
  return Math.min(1, Math.max(0, t));
}
const LIFTS = [];   // v3.8: the small glass lifts are gone (the big lift to the Arcade is a building)
// A waterfall pours off terrace 1 into a little pool on the ground (tiles x..x+1, rows FALL_Y-1 .. FALL_Y+2)
const FALLS = { x: 20 }, FALL_Y = RINGS[1].y1;
// Straight streets, paved first so the town is laid out in tidy rows ([x0, y0, x1, y1], only on tiles of one floor)
const STREETS = [
  [3, 2, 64, 2], [3, 2, 3, 45], [64, 2, 64, 45], [1, 45, 66, 45],   // ground: a loop round the rim
  [17, 45, 17, 54], [50, 45, 50, 54],                               // ground: avenues to the front
  [7, 8, 58, 8], [7, 8, 7, 39], [58, 8, 58, 39], [7, 39, 60, 39],   // terrace 1: a loop
  [14, 13, 53, 13], [14, 13, 14, 31], [51, 13, 51, 31], [14, 31, 53, 31],   // terrace 2: a loop
  [21, 19, 46, 19], [21, 24, 46, 24], [21, 19, 21, 24], [46, 19, 46, 24],   // summit: a loop
  // short links from each stairway's ends to the loops
  [33, 39, 34, 41], [33, 5, 34, 8], [6, 22, 7, 23], [58, 22, 61, 23],
  [33, 37, 34, 39], [33, 30, 34, 33], [33, 11, 34, 13], [8, 22, 9, 23], [13, 22, 14, 23], [51, 22, 54, 23],
  [33, 24, 34, 26], [33, 17, 34, 19], [14, 21, 16, 22], [20, 21, 21, 22], [46, 21, 47, 22],
]

// Buildings are 3×2 tiles; the door is the tile just below the middle (x+1, y+2)
// HOUSE_STYLE (further down) = its body + roof shape — every house has its own pair
const PLACES = [
  { id: 'satit',   href: 'satit_exam.html',  emoji: '📝', th: 'โรงเรียนสาธิต', en: 'EXAM SCHOOL',   desc: 'ลุยโจทย์ฝึกสอบหลายหมวด',       x: 38, y: 29,  style: 'school',    color: '#8ec5f5', roof: '#3f7cc9' },
  { id: 'library', href: 'knowledge.html',   emoji: '📚', th: 'ห้องสมุด',      en: 'LIBRARY',       desc: 'คำศัพท์ไทย-อังกฤษ เก็บดาว',     x: 28, y: 29,  style: 'dome',      color: '#d2b4f5', roof: '#8a5cc9' },
  { id: 'sara',    href: 'sa_ra.html',       emoji: '🗣️', th: 'บ้านสระ',       en: 'VOWEL HOUSE',   desc: 'ฝึกอ่าน กา มา ตา',             x: 16, y: 29,  style: 'cottage',   color: '#ffc58f', roof: '#e3793a' },
  { id: 'chinese', href: 'chinese.html',     emoji: '🏮', th: 'ศาลาจีน',       en: 'CHINESE',       desc: 'แตะโคมไฟ ฟังเสียงจีน',     x: 22, y: 29,  style: 'pagoda',    color: '#ffaaa2', roof: '#c9433a' },
  { id: 'gravity', href: 'gravity.html',     emoji: '🚀', th: 'ฐานจรวด',       en: 'ROCKET BASE',   desc: 'จรวด ดูดาว ระบบสุริยะ',    x: 37, y: 22,  style: 'rocket',    color: '#b0b5f5', roof: '#4a4fa8' },
  { id: 'clock',   href: 'clock_game.html',  emoji: '🕐', th: 'หอนาฬิกา',      en: 'CLOCK TOWER',   desc: 'อ่านเวลาจากเข็มนาฬิกา',        x: 27, y: 22,  style: 'tower',     color: '#c5b0f5', roof: '#6d4fc0' },
  { id: 'math',    href: 'math_2digit.html', emoji: '🔢', th: 'บ้านตัวเลข',    en: 'NUMBER HOUSE',  desc: 'บวกลบเลขสองหลัก',             x: 45, y: 37, style: 'blocks',    color: '#ffe080', roof: '#d19a1a' },
  { id: 'talk',    href: '24_question.html', emoji: '🎲', th: 'ลานปิกนิก',     en: 'PICNIC TALK',   desc: 'คุยเล่นกับพ่อแม่ 24 คำถาม',     x: 51, y: 37, style: 'tent',      color: '#ffbfd8', roof: '#d6538a' },
  { id: 'coins',   href: 'thai_money.html',  emoji: '🏦', th: 'ธนาคารเงินไทย', en: 'MONEY BANK',    desc: 'รู้จักเหรียญ ธนบัตร แลกเงิน',    x: 10, y: 43, style: 'bank',      color: '#ffdc96', roof: '#b8781a' },
  { id: 'shop',    href: 'pay_money.html',   emoji: '🛒', th: 'ร้านค้า',        en: 'MINI MART',     desc: 'จ่ายด้วยเหรียญ ธนบัตร รับเงินทอน',    x: 15, y: 43, style: 'shop',      color: '#9fe8da', roof: '#2a9a86' },
  { id: 'farm',    href: 'farm_kid.html',    emoji: '🌾', th: 'ฟาร์มฝึกคิด',   en: 'FARM',          desc: 'โจทย์ฝึกคิดสนุกๆ',             x: 4, y: 43, style: 'barn',      color: '#f5dea8', roof: '#b5452e' },
  { id: 'robot',   href: 'robot_game.html',  emoji: '🤖', th: 'โรงงานหุ่นยนต์', en: 'ROBOT FACTORY', desc: 'หุ่นเมคา 20 ตัว แปลงร่างแล้วออกลุยโลกกว้าง 20 แผนที่',       x: 56, y: 43, style: 'factory',   color: '#d2dbe6', roof: '#5a6b80' },
  { id: 'homework', href: 'homework.html',  emoji: '📒', th: 'ห้องการบ้าน',   en: 'HOMEWORK',      desc: 'ฝึกพูดบนเวที เตรียม ป.1',       x: 44, y: 29,  style: 'classroom', color: '#ffc2d1', roof: '#c9385f' },
  { id: 'reward',  href: 'rewards.html',     emoji: '🏆', th: 'ห้องสมบัติ',    en: 'TREASURE ROOM', desc: 'เก็บดาวเด็กดี เปิดหีบรางวัล',     x: 22, y: 22,  style: 'castle',    color: '#e8d2ff', roof: '#d19a1a' },
  { id: 'art',     href: 'color_mix.html',   emoji: '🎨', th: 'บ้านศิลปะ',     en: 'ART HOUSE',     desc: 'ผสมสี 4 โหมด',            x: 38, y: 37, style: 'studio',    color: '#ffbcc8', roof: '#d6456a' },
  // STEM street (v3.0): press, turn and see what happens — no scores, no losing
  { id: 'electric', href: 'stem_electric.html', emoji: '💡', th: 'บ้านไฟฟ้า',  en: 'ELECTRIC HOUSE', desc: 'ต่อวงจร เปิดไฟ พัดลม กริ่ง',    x: 25, y: 43, style: 'shop', color: '#fff0b3', roof: '#e09a00' },
  { id: 'gears',   href: 'stem_gears.html',   emoji: '⚙️', th: 'โรงเฟือง',      en: 'GEAR WORKS',    desc: 'หมุนเฟือง รอก คานงัด',          x: 9, y: 37, style: 'shop', color: '#ffd9c2', roof: '#e8641e' },
  { id: 'water',   href: 'stem_water.html',   emoji: '💧', th: 'บ้านน้ำ',       en: 'WATER WORKS',   desc: 'เปิดวาล์ว น้ำแข็ง ไอน้ำ',        x: 37, y: 43, style: 'shop', color: '#cdeefc', roof: '#2a8fd6' },
  { id: 'weather', href: 'stem_weather.html', emoji: '🌦️', th: 'สถานีอากาศ',    en: 'WEATHER STATION', desc: 'แดด ลม ฝน รุ้ง หิมะ',         x: 42, y: 22,  style: 'shop', color: '#e0f2e9', roof: '#2f9e75' },
  { id: 'sound',   href: 'stem_sound.html',   emoji: '🔊', th: 'บ้านเสียง',     en: 'SOUND HOUSE',   desc: 'กลอง ระนาด คลื่นเสียง',         x: 15, y: 37, style: 'shop', color: '#eadcff', roof: '#7c4dcc' },
  // v3.6: IQ-style thinking puzzles (from a "ทดสอบ IQ 15 ข้อ" video the user showed) — has a score, unlike the STEM toys
  { id: 'puzzle',  href: 'stem_puzzle.html',  emoji: '🧩', th: 'บ้านปริศนา',    en: 'PUZZLE HOUSE',  desc: 'ปริศนาฝึกสมอง 15 ข้อ 3 ระดับ',   x: 25, y: 37, style: 'shop', color: '#d7f0ff', roof: '#1f8fbf' },
  // v3.19: three more learning houses (the user picked them): the body, first English, recycling + safety
  { id: 'body',    href: 'stem_body.html',    emoji: '🫀', th: 'บ้านร่างกายเรา', en: 'BODY HOUSE',    desc: 'อวัยวะ 5 ประสาทสัมผัส แปรงฟัน อาหารดี', x: 29, y: 37, style: 'shop', color: '#ffe0e0', roof: '#e8553e' },
  { id: 'english', href: 'english.html',      emoji: '🔤', th: 'บ้านภาษาอังกฤษ', en: 'ENGLISH HOUSE', desc: 'ABC สะกดคำ ฟังแล้วเลือกรูป',     x: 19, y: 37, style: 'shop', color: '#e3edff', roof: '#3b7dd8' },
  { id: 'safety',  href: 'stem_safety.html',  emoji: '♻️', th: 'บ้านรักษ์โลก',   en: 'SAFE & GREEN',  desc: 'แยกขยะ 4 ถัง ข้ามถนน เบอร์ฉุกเฉิน', x: 45, y: 43, style: 'shop', color: '#dff5e3', roof: '#3f9e54' },
  // v3.29: coding with arrows (the user showed an "unplugged coding" activity book) — our own robot Bip, 5 modes × 10 levels
  { id: 'coding',  href: 'coding.html',       emoji: '🧭', th: 'บ้านโค้ดดิ้ง',   en: 'CODE HOUSE',    desc: 'สั่งโรบอตเดินด้วยลูกศร ฝึกคิดเป็นขั้นตอน', x: 55, y: 37, style: 'shop', color: '#d6f5ef', roof: '#2bb3a3' },
  // v3.37: Thai riddles + silly pun questions (the user sent screenshots of riddle lists), read aloud in Thai
  { id: 'riddle',  href: 'riddle.html',       emoji: '🤔', th: 'บ้านอะไรเอ่ย',   en: 'RIDDLE HOUSE',  desc: 'มุขถาม-ตอบกวนๆ ทายกับพ่อแม่', x: 50, y: 43, style: 'shop', color: '#efe6ff', roof: '#8c6bd6' },
];
window.__placePages = PLACES.map(p => p.href).filter(Boolean);   // for the 🧹 clear-cache button
// The big lift to floor 2, the Arcade (every game is there): a building too, but it has no star
const BIG_LIFT = { id: 'lift', gate: true, href: 'lift.html?from=1', emoji: '🛗', th: 'ลิฟต์ใหญ่', en: 'TO THE ARCADE', desc: 'ขึ้นลิฟต์ไปชั้น 2 อาเขต มีเกมให้เลือกเล่นเยอะเลย', x: 32, y: 22, style: 'bigLift', color: '#fff1c9', roof: '#f59e0b' };
const SPOTS = [...PLACES, BIG_LIFT];
SPOTS.forEach(p => { p.w = 3; p.h = 2; p.door = { x: p.x + 1, y: p.y + 2 }; p.level = levelOf(p.x, p.y); });

// EDGE = the road round the ground floor's rim (a tuk-tuk drives on it), PROP = a street prop (cart, vending machine…)
const T = { GRASS: 0, PATH: 1, PLAZA: 2, WATER: 3, TREE: 4, BUILDING: 5, FOUNTAIN: 6, STAIR: 7, LIFT: 8, EDGE: 9, PROP: 10 };
const BLOCKING = new Set([T.WATER, T.TREE, T.BUILDING, T.FOUNTAIN, T.EDGE, T.PROP]);

// ── Save data (localStorage — per device only) ──
const SAVE_KEY = 'summerWorld.v1';
let save = { visited: [], sound: true, celebrated: false, pos: null };
try { Object.assign(save, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); } catch (e) {}
if (save.map !== 5) save.pos = null;   // v3.5 / v3.8 / v3.9 / v3.22 (river): the island changed — a spot saved on the old map means nothing now
function persist() {
  save.pos = { x: player.x, y: player.y }; save.map = 5;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
}

// Seeded random so the map (trees, flowers) is the same every visit
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ── Build the tile grid ──
const grid = [], flowers = [], lvl = [];
for (let y = 0; y < MAP_H; y++) {
  grid.push(new Array(MAP_W).fill(T.GRASS));
  flowers.push(new Array(MAP_W).fill(null));
  lvl.push(Array.from({ length: MAP_W }, (_, x) => levelOf(x, y)));
}
const inMap = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
const isBorder = (x, y) => x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1;
const inLake = (x, y) => ((x + .5 - LAKE.cx) / LAKE.rx) ** 2 + ((y + .5 - LAKE.cy) / LAKE.ry) ** 2 <= 1;
const inPlaza = (x, y) => x >= PLAZA.x && x < PLAZA.x + PLAZA.w && y >= PLAZA.y && y < PLAZA.y + PLAZA.h;

for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
  if (inLake(x, y)) grid[y][x] = T.WATER;
  else if (inPlaza(x, y)) grid[y][x] = T.PLAZA;
}
grid[FOUNTAIN.y][FOUNTAIN.x] = T.FOUNTAIN;
STAIRS.forEach(([x, y]) => { grid[y][x] = T.STAIR; lvl[y][x] = runAt(x, y).hi; });
LIFTS.forEach(([x, y]) => { grid[y][x] = T.LIFT; });
for (let y = FALL_Y - 1; y <= FALL_Y + 2; y++) for (let x = FALLS.x; x <= FALLS.x + 1; x++) grid[y][x] = T.WATER;   // stream (deck) + pool (ground)
// v3.22 the river: a spring on the summit, a waterfall off every floor, wooden bridges where the loop streets cross, out to the sea
const RIVER = { x: 41, y0: 25, y1: MAP_H - 1, bridges: [31, 39, 45], falls: [26, 33, 41] };   // falls = last row of the floor it pours off
for (let y = RIVER.y0; y <= RIVER.y1; y++) for (let x = RIVER.x; x <= RIVER.x + 1; x++) grid[y][x] = RIVER.bridges.includes(y) ? T.PATH : T.WATER;

// v3.22 fun ways up and down (stand still on the start spot → ride): a tube slide off the summit, a hot-air balloon
// between the beach and the summit (both ways), and bouncy mushrooms that hop you up one floor at a time
const FUN = [
  { id: 'slide', emoji: '🛝', th: 'สไลเดอร์', kind: 'slide', from: [46, 25], to: [65, 38], dur: 7,
    pts: [[46.5, 25.5, 8.3], [49.5, 25.6, 8.0], [53, 26.3, 7.3], [56, 25.7, 6.3], [59, 26.6, 5.3], [61.6, 28.4, 4.3], [63.6, 30.8, 3.0], [65, 33.2, 1.8], [65.4, 35.6, .8], [65.5, 37.6, .25]] },
  { id: 'balloon', emoji: '🎈', th: 'บอลลูน', kind: 'balloon', from: [24, 49], to: [30, 25], dur: 9, both: true,
    pts: [[24.5, 49.5, 0], [24.5, 49.4, 3], [25.6, 44.5, 9.5], [27.8, 36, 13], [29.6, 29.5, 11.6], [30.5, 25.8, 9.4], [30.5, 25.5, 7.5]] },
  ...[[42, 40], [34, 32], [27, 25]].map(([y0, y1], i) => ({ id: 'mush' + i, emoji: '🍄', th: 'เห็ดเด้ง', kind: 'mush', from: [32, y0], to: [32, y1], dur: 1.1 })),
];
FUN.forEach(r => {
  const [fx, fy] = r.from, [tx, ty] = r.to;
  if (r.kind === 'mush') {
    const a = FLOOR_Y[lvl[fy][fx]], b = FLOOR_Y[lvl[ty][tx]];
    r.pts = [[fx + .5, fy + .5, a], [fx + .5, fy - .2, b + 1.6], [tx + .5, ty + 1, b + 1.9], [tx + .5, ty + .5, b]];
  }
  r.curve = new THREE.CatmullRomCurve3(r.pts.map(([u, v, h]) => new THREE.Vector3(u - MAP_W / 2, h, v - MAP_H / 2)), false, 'centripetal');   // (WX/WZ are defined further down)
});
const FUN_KEY = (x, y) => y * MAP_W + x;
const FUN_CLEAR = new Set();   // no trees, props or cabinets here (start/end spots and under the low parts of the slide)
FUN.forEach(r => {
  [r.from, r.to].forEach(([x, y]) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) FUN_CLEAR.add(FUN_KEY(x + i, y + j)); });
  if (r.kind !== 'slide') return;
  for (let i = 0; i <= 200; i++) {
    const p = r.curve.getPoint(i / 200), u = p.x + MAP_W / 2, v = p.z + MAP_H / 2;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const x = Math.floor(u) + k, y = Math.floor(v) + j;
      if (inMap(x, y) && p.y - FLOOR_Y[lvl[y][x]] < 3.6) FUN_CLEAR.add(FUN_KEY(x, y));
    }
  }
});
PLACES.forEach(p => {
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) grid[y][x] = T.BUILDING;
});
// ── v3.5 Sky train stations round the rim. tower = the glass lift tile up to the platform, door = where you stand to ride,
// out = which way the track is from the tower ([dx, dy] in tiles)
const STATIONS = [
  { id: 'st-lib',   th: 'สถานีห้องสมุด', en: 'LIBRARY STATION',  emoji: '📚', tower: [14, 1],  out: [0, -1] },
  { id: 'st-robot', th: 'สถานีหุ่นยนต์', en: 'ROBOT STATION',    emoji: '🤖', tower: [66, 40], out: [1, 0] },
  { id: 'st-fount', th: 'สถานีน้ำพุ',    en: 'FOUNTAIN STATION', emoji: '⛲', tower: [33, 54], out: [0, 1] },
  { id: 'st-farm',  th: 'สถานีฟาร์ม',    en: 'FARM STATION',     emoji: '🌾', tower: [1, 40],  out: [-1, 0] },
].map(st => {
  const [tx, ty] = st.tower, [ox, oy] = st.out;
  grid[ty][tx] = T.BUILDING;
  return Object.assign(st, { station: true, w: 1, h: 1, x: tx - 1, y: ty - 1, door: { x: tx - ox, y: ty - oy }, level: levelOf(tx, ty),
    desc: 'นั่งรถไฟฟ้าลอยฟ้า รอบเกาะ เลือกสถานีที่อยากไปได้เลย' });
});

// Can you step from tile a to the next tile b? Same floor = yes.
// A different floor only through a stair (in at its top end or its bottom end)
// or a lift (in from the ground in front of it, or from the upper-deck landing behind it).
const isStair = (x, y) => grid[y][x] === T.STAIR;
const isLift = (x, y) => grid[y][x] === T.LIFT;
function canStep(ax, ay, bx, by) {
  if (ax === bx && ay === by) return true;
  if (isLift(ax, ay) || isLift(bx, by)) {
    if (isLift(ax, ay) && isLift(bx, by)) return false;
    const [lx, ly, ox, oy] = isLift(ax, ay) ? [ax, ay, bx, by] : [bx, by, ax, ay];
    return ox === lx && ((oy === ly + 1 && lvl[oy][ox] === 0) || (oy === ly - 1 && lvl[oy][ox] === 1));
  }
  const la = lvl[ay][ax], lb = lvl[by][bx], sa = isStair(ax, ay), sb = isStair(bx, by);
  if (!sa && !sb) return la === lb;
  if (sa && sb) return runAt(ax, ay) === runAt(bx, by);  // up, down or across inside one stairway
  const [sx, sy, ox, oy, lo] = sa ? [ax, ay, bx, by, lb] : [bx, by, ax, ay, la];
  const r = runAt(sx, sy), [cx, cy] = r.c, dx = ox - sx, dy = oy - sy;
  if (dx === cx && dy === cy) return lo === r.hi;        // off the top end
  if (dx === -cx && dy === -cy) return lo === r.lo;      // off the bottom end
  return false;                                          // no stepping off the side of a stair
}

// Breadth-first search on the grid; returns list of tiles from start to goal (or null)
function bfs(sx, sy, isGoal, isBlocked) {
  const prev = new Map(), key = (x, y) => y * MAP_W + x;
  const queue = [[sx, sy]];
  prev.set(key(sx, sy), null);
  while (queue.length) {
    const [x, y] = queue.shift();
    if (isGoal(x, y)) {
      const out = [];
      for (let k = key(x, y); k !== null; k = prev.get(k)) out.unshift({ x: k % MAP_W, y: Math.floor(k / MAP_W) });
      return out;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(nx, ny) || prev.has(key(nx, ny)) || isBlocked(nx, ny, x, y)) continue;
      prev.set(key(nx, ny), key(x, y));
      queue.push([nx, ny]);
    }
  }
  return null;
}

// v3.8: the straight streets first (only grass tiles of the floor the street starts on)
STREETS.forEach(([x0, y0, x1, y1]) => {
  const L = lvl[y0][x0];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inMap(x, y) && !isBorder(x, y) && lvl[y][x] === L && grid[y][x] === T.GRASS) grid[y][x] = T.PATH;
});
// Dirt paths: from every door to the plaza, going around the lake and buildings and using the stairs
SPOTS.concat(STATIONS).forEach(p => {
  const route = bfs(p.door.x, p.door.y, inPlaza,
    (x, y, fx, fy) => isBorder(x, y) || grid[y][x] === T.WATER || grid[y][x] === T.BUILDING || !canStep(fx, fy, x, y));
  (route || []).forEach(c => { if (grid[c.y][c.x] === T.GRASS) grid[c.y][c.x] = T.PATH; });
});

// Trees and flowers — keep a 1-tile clear margin around paths, stairs, plaza and doors
const rand = mulberry32(2026);
function nearOpenArea(x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const nx = x + dx, ny = y + dy;
    if (inMap(nx, ny) && [T.PATH, T.PLAZA, T.BUILDING, T.STAIR, T.LIFT].includes(grid[ny][nx])) return true;
  }
  return false;
}
const FLOWER_COLORS = ['#ff8fbf', '#ffffff', '#ffd166', '#b8a4ff', '#ff8a7a'];
// a street tree: on grass right beside a straight street, every 4th tile, away from doors, stairs and buildings
function streetTree(x, y) {
  const P = (a, b) => inMap(a, b) && grid[b][a] === T.PATH && lvl[b][a] === lvl[y][x];
  const horiz = (P(x, y - 1) || P(x, y + 1)) && x % 4 === 1, vert = (P(x - 1, y) || P(x + 1, y)) && y % 4 === 1;
  if (!horiz && !vert) return false;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const nx = x + dx, ny = y + dy;
    if (!inMap(nx, ny)) continue;
    if ([T.BUILDING, T.STAIR, T.WATER, T.PLAZA, T.FOUNTAIN].includes(grid[ny][nx]) || lvl[ny][nx] !== lvl[y][x]) return false;
    if (SPOTS.concat(STATIONS).some(p => p.door.x === nx && p.door.y === ny)) return false;
  }
  return true;
}
for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
  if (grid[y][x] !== T.GRASS) continue;
  const r = rand();
  if (FUN_CLEAR.has(FUN_KEY(x, y)) && !isBorder(x, y)) continue;   // v3.22 keep ride spots clear
  if (isBorder(x, y)) grid[y][x] = lvl[y][x] ? T.TREE : T.EDGE;   // a hedge round the decks, a road round the ground
  else if (streetTree(x, y)) grid[y][x] = T.TREE;                     // v3.8: trees in neat rows along the streets
  else if (!nearOpenArea(x, y) && r < 0.06) grid[y][x] = T.TREE;      // and only a few loose ones (was 0.2 — too busy)
  else if (r > 0.95) flowers[y][x] = FLOWER_COLORS[Math.floor(rand() * FLOWER_COLORS.length)];
}

// Street life on the pavement beside the roads: food carts, vending machines, parked tuk-tuks… (each fills a tile)
// and power poles (thin, you can walk past them) with wires sagging from pole to pole
const PROP_KINDS = fl.PROPS;   // v3.21: barrels, bench, crates, flowers, hay cart, signpost (was carts, vending machines, tuk-tuks…)
const props = [], poles = [];
{
  const pr = mulberry32(404), N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const nearDoor = (x, y) => SPOTS.concat(STATIONS).some(p => Math.abs(p.door.x - x) <= 1 && Math.abs(p.door.y - y) <= 2);
  const roadSide = (x, y) => N4.find(([dx, dy]) => inMap(x + dx, y + dy) && grid[y + dy][x + dx] === T.PATH && lvl[y + dy][x + dx] === lvl[y][x]);
  const far = (list, x, y, d) => list.every(q => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) >= d);
  for (let y = 1; y < MAP_H - 1; y++) for (let x = 1; x < MAP_W - 1; x++) {
    if (grid[y][x] !== T.GRASS || flowers[y][x] || nearDoor(x, y) || isLift(x, y) || FUN_CLEAR.has(FUN_KEY(x, y))) continue;
    const side = roadSide(x, y);
    if (!side) continue;
    if (pr() < .1 && far(props, x, y, 7)) {
      props.push({ x, y, kind: PROP_KINDS[props.length % PROP_KINDS.length], face: Math.atan2(side[0], side[1]) });
      grid[y][x] = T.PROP;
    }   // v3.21: no power poles or wires in the fantasy village
  }
}

// ── v3.1 hunt: 3 game cabinets + 3 game coins at random places, chosen once per visit (kept in sessionStorage
// so coming back from a game finds them where they were). 3 coins open the big lift to the Arcade.
const HUNT_KEY = 'summerWorld.hunt';
const hunt = (() => {
  let h = null;
  try { h = JSON.parse(sessionStorage.getItem(HUNT_KEY)); } catch (e) {}
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const games = window.GAMES || [];
  const free = (x, y) => inMap(x, y) && grid[y][x] === T.GRASS && !flowers[y][x] && !poles.some(q => q.x === x && q.y === y) && !FUN_CLEAR.has(FUN_KEY(x, y));
  const pathy = (x, y) => inMap(x, y) && (grid[y][x] === T.PATH || grid[y][x] === T.PLAZA);
  const nearDoor = (x, y) => SPOTS.concat(STATIONS).some(p => Math.abs(p.door.x - x) <= 1 && Math.abs(p.door.y - y) <= 1);
  // tiles Summer can walk to from the start
  const sx = Math.floor(SPAWN.x), sy = Math.floor(SPAWN.y), reach = new Set([sy * MAP_W + sx]), q = [[sx, sy]];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy, k = ny * MAP_W + nx;
      if (!inMap(nx, ny) || reach.has(k) || BLOCKING.has(grid[ny][nx]) || !canStep(x, y, nx, ny)) continue;
      reach.add(k); q.push([nx, ny]);
    }
  }
  const ok = (x, y) => reach.has(y * MAP_W + x);
  const cabOk = c => free(c.x, c.y) && pathy(c.fx, c.fy) && ok(c.fx, c.fy) && lvl[c.fy][c.fx] === lvl[c.y][c.x] && !nearDoor(c.fx, c.fy) && !nearDoor(c.x, c.y);
  const coinOk = c => pathy(c.x, c.y) && ok(c.x, c.y);
  const valid = h && Array.isArray(h.cabs) && h.cabs.length === 3 && h.cabs.every(c => cabOk(c) && games.some(g => g.id === c.id))
    && Array.isArray(h.coins) && h.coins.length === 3 && h.coins.every(coinOk) && Array.isArray(h.found);
  if (!valid) {
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const dist = (a, x, y) => Math.abs(a.x - x) + Math.abs(a.y - y);
    const pick = (cands, n, gap, away) => {
      for (let g = gap; g >= 2; g--) {
        const out = [];
        for (const c of cands) if (out.length < n && away(c, g) && out.every(o => dist(o, c.x, c.y) >= g)) out.push(c);
        if (out.length === n) return out;
      }
      return cands.slice(0, n);
    };
    const cc = [];
    for (let y = 1; y < MAP_H - 1; y++) for (let x = 1; x < MAP_W - 1; x++) for (const [dx, dy] of N4) {
      const c = { x, y, fx: x + dx, fy: y + dy };
      if (cabOk(c)) { cc.push(c); break; }
    }
    const ids = shuffle(games.map(g => g.id)).slice(0, 3);
    const cabs = pick(shuffle(cc), 3, 10, c => dist({ x: sx, y: sy }, c.x, c.y) >= 5).map((c, i) => Object.assign(c, { id: ids[i] }));
    const pc = [];
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (coinOk({ x, y }) && !SPOTS.some(p => p.door.x === x && p.door.y === y)) pc.push({ x, y });
    const coins = pick(shuffle(pc), 3, 10, (c, g) => dist({ x: sx, y: sy }, c.x, c.y) >= 4 && cabs.every(k => dist({ x: k.fx, y: k.fy }, c.x, c.y) >= Math.min(g, 3)))
      .map(c => ({ x: c.x, y: c.y, got: false }));
    h = { cabs, coins, found: [] };
  }
  h.cabs.forEach(c => { grid[c.y][c.x] = T.PROP; });   // a cabinet fills its tile; you play it from the path in front
  return h;
})();
const coinsGot = () => hunt.coins.filter(c => c.got).length;
// v3.27: or the shortcut — a grade-6 question answered right (fk.hardGate) opens it too, for this visit
const shortcutOpen = () => { try { return sessionStorage.getItem('summerWorld.arcadeShortcut') === '1'; } catch (e) { return false; } };
// v3.34 the island is big now → ONE game coin opens the Arcade lift (3 are still hidden, so the nearest one is enough)
const COIN_NEED = 1;
const arcadeOpen = () => coinsGot() >= COIN_NEED || shortcutOpen();
function saveHunt() {
  try {
    sessionStorage.setItem(HUNT_KEY, JSON.stringify(hunt));
    if (arcadeOpen()) sessionStorage.setItem('summerWorld.arcadeOpen', '1');
  } catch (e) {}
}
saveHunt();
// Each cabinet behaves like a little building: walk up to the tile in front of it to open its card
const CABS = hunt.cabs.map(c => {
  const g = (window.GAMES || []).find(q => q.id === c.id);
  return { cab: true, id: 'cab-' + c.id, game: g, href: g.href, emoji: g.emoji, th: g.th, en: g.en, desc: g.news,
    x: c.x, y: c.y, w: 1, h: 1, door: { x: c.fx, y: c.fy }, level: lvl[c.y][c.x], face: Math.atan2(c.fx - c.x, c.fy - c.y) };
});

const blocked = (x, y) => !inMap(x, y) || BLOCKING.has(grid[y][x]);
const blockedAt = (px, py) => blocked(Math.floor(px), Math.floor(py));
// Height of the ground at a point (stairs are a smooth ramp, a lift tile is wherever its cabin is)
const lifts = [];
const liftAt = (x, y) => lifts.find(l => l.x === x && l.y === y);
function groundY(px, py) {
  const x = Math.floor(px), y = Math.floor(py);
  if (!inMap(x, y)) return 0;
  if (isLift(x, y)) return liftAt(x, y).cabinY;
  if (!isStair(x, y)) return FLOOR_Y[lvl[y][x]];
  const r = runAt(x, y), lo = FLOOR_Y[r.lo], hi = FLOOR_Y[r.hi];
  return lo + (hi - lo) * runT(r, px, py);
}

// Tile coords → 3D coords (map centred on the origin; tile y becomes 3D z)
const WX = tx => tx - MAP_W / 2;
const WZ = ty => ty - MAP_H / 2;

// ── Three.js setup ──
const canvas = document.getElementById('world');
const small = Math.min(innerWidth, innerHeight) < 700;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;   // v3.23: the shadow map is redrawn every 2nd frame (or less on slow devices) — see GFX
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;   // film-like colour

const scene = new THREE.Scene();
kit.skyEnv(renderer, scene, '#9fd0ff', '#fff4e0', '#6f7f55');   // soft sky reflections on glass, water and paint
scene.fog = NEON ? new THREE.Fog(0xf8dc95, 90, 245) : new THREE.Fog(0xf8dc95, 75, 165);   // (colour follows the sky every frame)   // neon: further out so the skyline across the harbour shows
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, .1, 300);
// v3.28 film look (ambient occlusion + bloom + grade, island-fx.js): only on the top GFX level; ?fx=0 / ?fx=1 forces it
const FX_ASK = new URLSearchParams(location.search).get('fx');
const fx = islandFX(THREE, { renderer, scene, camera, neon: NEON });
let fxBad = (() => { try { return localStorage.getItem('summerWorld.fxBad') === '1'; } catch (e) { return false; } })();
const fxWanted = () => FX_ASK === '1' || (FX_ASK !== '0' && !fxBad);

const controls = new OrbitControls(camera, canvas);
controls.enablePan = false;
controls.enableDamping = true; controls.dampingFactor = .05;   // low damping = the island keeps gliding after a swipe
controls.rotateSpeed = .6;
controls.minDistance = 9; controls.maxDistance = 70;
controls.minPolarAngle = .45; controls.maxPolarAngle = 1.42;   // v3.21: the island sits in the sea now (was 2.55 to look under the floating island)
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.autoRotate = true; controls.autoRotateSpeed = .8;   // slow spin behind the title screen
// v3.33 first-person view (the user asked for it as the default): the camera sits at Summer's eyes. Same OrbitControls,
// but orbiting a tiny circle round the eye point = looking around (drag), no zoom; Summer's own body is hidden.
// 👀 swaps to the old view from above (saved as summerWorld.cam = 'top').
let camFP = (() => { try { return localStorage.getItem('summerWorld.cam') !== 'top'; } catch (e) { return true; } })();
const EYE = 1.2;
function applyCam(fp, snap) {
  camFP = fp;
  if (fp) {
    Object.assign(controls, { minDistance: .05, maxDistance: .05, enableZoom: false, minPolarAngle: .55, maxPolarAngle: 1.95, rotateSpeed: .45 });
    camera.fov = innerWidth < innerHeight ? 70 : 60; camera.near = .05;
  } else {
    Object.assign(controls, { minDistance: 9, maxDistance: 70, enableZoom: true, minPolarAngle: .45, maxPolarAngle: 1.42, rotateSpeed: .6 });
    camera.fov = innerWidth < innerHeight ? 45 : 35; camera.near = .1;
  }
  camera.updateProjectionMatrix();
  if (snap && typeof player !== 'undefined') {   // jump straight to the new spot (eyes, or up behind Summer)
    const sy = groundY(player.x, player.y), yaw = fp ? Math.atan2(-WX(player.x), -WZ(player.y)) : player.yaw || 0;   // first person starts facing the middle of the island
    if (fp) { controls.target.set(WX(player.x), sy + EYE, WZ(player.y)); camera.position.copy(controls.target).add(new THREE.Vector3(-Math.sin(yaw) * .045, .02, -Math.cos(yaw) * .045)); }   // eyes tipped a little down
    else { controls.target.set(WX(player.x), sy + .8, WZ(player.y)); camera.position.set(WX(player.x) - Math.sin(yaw) * 14, sy + 13, WZ(player.y) - Math.cos(yaw) * 14); }
    controls.update();
  }
}

const hemi = new THREE.HemisphereLight(0xfff4d6, 0xc9a46a, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.7);   // the sun by day, the moon by night (see applySky)
sun.position.set(18, 32, 14);
sun.castShadow = true;
sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 110 });
sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
scene.add(sun, sun.target);
// v3.5: the island is bigger, so the shadow box follows the camera (sharp shadows near Summer, the whole island when zoomed out)
let shadowExt = 28;
function followShadow() {
  const t = controls.target, ext = THREE.MathUtils.clamp(Math.round(camera.position.distanceTo(t) * .9), 24, 42);
  sun.position.x += t.x; sun.position.z += t.z; sun.target.position.set(t.x, 0, t.z); sun.target.updateMatrixWorld();
  if (ext !== shadowExt) { shadowExt = ext; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix(); }
}

// Shared voxel helpers and sprites come from world-kit.js
const { UNIT, mat, box, labelSprite, emojiSprite, shade } = kit;
function part(parent, geo, material, x, y, z, shadows = true) {
  const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
  m.position.set(x, y, z); m.castShadow = shadows; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const cyl = (parent, r, h, color, x, y, z, seg = 16) => part(parent, new THREE.CylinderGeometry(r, r, h, seg), color, x, y, z);
function cone(parent, r, h, color, x, y, z, seg = 4) {
  const m = part(parent, new THREE.ConeGeometry(r, h, seg), color, x, y, z);
  if (seg === 4) m.rotation.y = Math.PI / 4;   // square cone lines up with the walls
  return m;
}
const halfBall = (parent, r, color, x, y, z) => part(parent, new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), color, x, y, z);
// Material with a picture drawn on a canvas (number blocks, shop sign)
function canvasMat(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshLambertMaterial({ map: tex });
}
const textMat = (text, bg, size) => canvasMat(size === 'sq' ? 64 : 256, 64, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.font = `900 ${size === 'sq' ? 46 : 36}px Fredoka, "Apple Color Emoji", sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
});

// Materials that light up at night (windows, lanterns, lamps) — brightness is set by the sky every frame
const glowMats = [];
function glowMat(color, glow) {
  const m = new THREE.MeshStandardMaterial({ color, emissive: glow, emissiveIntensity: 0, roughness: .5 });
  glowMats.push(m);
  return m;
}
// window glass: dark and shiny by day (reflects the sky), warm light at night
const winMat = glowMat('#3d5566', '#ffc65a');
Object.assign(winMat, { roughness: .06, metalness: .3, envMapIntensity: 1.6 });
const lanternMat = glowMat('#e63946', '#ff4a2a');
const lampMat = glowMat('#fff6d8', '#ffd27a');
// Snow cover on the ground and trees (fades in while it snows)
const snowMat = new THREE.MeshStandardMaterial({ color: '#f7fbff', roughness: .9, transparent: true, opacity: 0 });

// ── The island: a little town on a display base ──
const island = new THREE.Group();
scene.add(island);
// v3.21: the island sits in a painted sea (was a floating island, v3.1) — the terrain runs past the map into a sandy beach
const SEA_Y = -.32, COAST = 7;   // sea level; how many tiles of beach + sea floor the terrain reaches past the map
const sea = fl.sea(240, { w: MAP_W, d: MAP_H }); sea.position.y = SEA_Y; scene.add(sea);
// v3.24: the big city round the harbour — towers with lit windows, billboards, flying cars (neon-look.js)
if (NEON) scene.add(fl.skyline({ r0: 92, r1: 138, n: small ? 48 : 72 }).group);   // beyond the camera's reach (maxDistance 70)

// Ground: earth blocks under every tile (their sides show at the island's edge), covered by one painted
// surface per floor — grass with soft patches, worn dirt paths, stone plaza, sandy lake shore, soft shade under trees
const dummy = new THREE.Object3D();
const col = new THREE.Color();
const groundMeshes = [];   // what a tap on the ground can hit
let terrainH = () => 0;     // v3.21: height of the painted terrain at tile coords (set when the ground is built)
let snowCover;
const isWayTile = (x, y) => inMap(x, y) && [T.PATH, T.PLAZA, T.FOUNTAIN, T.STAIR, T.LIFT].includes(grid[y][x]);
// v3.24: one painted picture for the whole island + quay (neon city): dark street tiles, lit grey walkways, a hex-tiled
// square, concrete quay round the edge. A second, half-size picture is the glow map: neon lines along every walkway,
// a pink ring round the square, cyan rims on the water — they light up at night. Coordinates: tile + COAST.
function paintGroundNeon() {
  const PX = small ? 20 : 28, CW = MAP_W + COAST * 2, CH = MAP_H + COAST * 2, W = CW * PX, H = CH * PX;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const gc = document.createElement('canvas'); gc.width = W / 2; gc.height = H / 2;
  const g = c.getContext('2d'), q = gc.getContext('2d'), r = mulberry32(100), P = fl.PAL;
  q.scale(.5, .5); q.fillStyle = '#000'; q.fillRect(0, 0, W, H);
  const X = u => (u + COAST) * PX, Y = v => (v + COAST) * PX;
  const blob = (x, y, rad, rgba) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, rgba); gr.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  const dot = (ctx, x, y, rad, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill(); };
  // harbour floor and the concrete quay, from the real terrain height
  g.fillStyle = '#1d3f5a'; g.fillRect(0, 0, W, H);
  const Q = .25;
  for (let v = -COAST; v < MAP_H + COAST; v += Q) for (let u = -COAST; u < MAP_W + COAST; u += Q) {
    if (inMap(Math.floor(u), Math.floor(v))) continue;
    const h = terrainH(u + Q / 2, v + Q / 2), k = r() * 8;
    g.fillStyle = h > SEA_Y + .06 ? `rgb(${128 + k},${134 + k},${148 + k})` : h > SEA_Y - .12 ? `rgb(${96 + k},${102 + k},${116 + k})` : h > SEA_Y - .6 ? `rgb(${36 + k},${84 + k},${110 + k})` : `rgb(${22 + k},${52 + k},${84 + k})`;
    g.fillRect(X(u), Y(v), Q * PX + 1, Q * PX + 1);
  }
  // quay slabs: a darker seam every tile
  g.strokeStyle = 'rgba(40,44,56,.35)'; g.lineWidth = PX * .04;
  for (let u = -COAST; u <= MAP_W + COAST; u++) { g.beginPath(); g.moveTo(X(u), 0); g.lineTo(X(u), H); g.stroke(); }
  for (let v = -COAST; v <= MAP_H + COAST; v++) { g.beginPath(); g.moveTo(0, Y(v)); g.lineTo(W, Y(v)); g.stroke(); }
  // dark street tiles over the whole map
  g.fillStyle = P.grass; g.fillRect(X(0), Y(0), MAP_W * PX, MAP_H * PX);
  g.save(); g.beginPath(); g.rect(X(0), Y(0), MAP_W * PX, MAP_H * PX); g.clip();
  for (let i = 0; i < MAP_W * MAP_H * .2; i++) {
    const k = r();
    blob(X(r() * MAP_W), Y(r() * MAP_H), PX * (1 + r() * 2.5), k < .4 ? 'rgba(70,82,110,.35)' : k < .7 ? 'rgba(30,34,48,.3)' : 'rgba(60,72,100,.25)');
  }
  // tile seams (two tiles a slab) and little drain grates
  g.strokeStyle = 'rgba(22,25,34,.55)'; g.lineWidth = PX * .05;
  for (let u = 0; u <= MAP_W; u += 2) { g.beginPath(); g.moveTo(X(u), Y(0)); g.lineTo(X(u), Y(MAP_H)); g.stroke(); }
  for (let v = 0; v <= MAP_H; v += 2) { g.beginPath(); g.moveTo(X(0), Y(v)); g.lineTo(X(MAP_W), Y(v)); g.stroke(); }
  for (let i = 0; i < MAP_W * MAP_H * .02; i++) { const x = X(Math.floor(r() * MAP_W) + .3), y = Y(Math.floor(r() * MAP_H) + .4); g.fillStyle = 'rgba(20,22,30,.7)'; g.fillRect(x, y, PX * .4, PX * .22); }
  // puddles that catch the light (wet street)
  for (let i = 0; i < MAP_W * MAP_H * .03; i++) blob(X(r() * MAP_W), Y(r() * MAP_H), PX * (.4 + r() * .8), r() < .5 ? 'rgba(120,150,200,.25)' : 'rgba(200,120,220,.18)');
  // soft shade under the trees
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (grid[y][x] === T.TREE) blob(X(x + .5), Y(y + .6), PX * .7, 'rgba(10,12,20,.4)');
  // tiny glowing floor lights here and there on the dark tiles
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (grid[y][x] !== T.GRASS || r() > .08) continue;
    const cx = X(x + .5), cy = Y(y + .5), col = fl.NEON[Math.floor(r() * 4)];
    dot(g, cx, cy, PX * .06, col); dot(q, cx, cy, PX * .08, col);
  }
  // house lots: a dark pad with a thin glowing outline
  SPOTS.forEach(p => {
    g.fillStyle = 'rgba(30,33,44,.85)'; g.beginPath(); g.roundRect(X(p.x + .1), Y(p.y + .1), PX * 2.8, PX * 1.8, PX * .2); g.fill();
    q.strokeStyle = 'rgba(160,92,255,.8)'; q.lineWidth = PX * .05; q.beginPath(); q.roundRect(X(p.x + .1), Y(p.y + .1), PX * 2.8, PX * 1.8, PX * .2); q.stroke();
  });
  // walkways: smooth grey strips; on the glow map a neon line runs along both edges
  const walk = t => t === T.PATH || t === T.EDGE || t === T.STAIR || t === T.LIFT;
  const segs = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (!walk(grid[y][x])) continue;
    segs.push([x, y, x, y]);
    for (const [dx, dy] of [[1, 0], [0, 1]]) if (inMap(x + dx, y + dy) && walk(grid[y + dy][x + dx])) segs.push([x, y, x + dx, y + dy]);
  }
  const dab = (ctx, rad, col) => segs.forEach(([x1, y1, x2, y2]) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / .18));
    for (let i = 0; i <= n; i++) { const t = i / n; dot(ctx, X(x1 + .5 + (x2 - x1) * t), Y(y1 + .5 + (y2 - y1) * t), PX * rad, col); }
  });
  dab(g, .46, P.pathEdge);
  dab(g, .4, P.path);
  dab(q, .45, '#2ff3ff'); dab(q, .4, '#000');
  // centre dashes on the walkways
  segs.forEach(([x1, y1, x2, y2]) => { if (x1 !== x2 || y1 !== y2) { g.strokeStyle = 'rgba(230,236,248,.5)'; g.lineWidth = PX * .04; g.setLineDash([PX * .18, PX * .22]); g.beginPath(); g.moveTo(X(x1 + .5), Y(y1 + .5)); g.lineTo(X(x2 + .5), Y(y2 + .5)); g.stroke(); } });
  g.setLineDash([]);
  // town square: hexagon tiles, a pink neon ring round the fountain
  {
    const x0 = X(PLAZA.x), y0 = Y(PLAZA.y), w = PLAZA.w * PX, h = PLAZA.h * PX;
    g.fillStyle = '#5a6074'; g.beginPath(); g.roundRect(x0, y0, w, h, PX * .8); g.fill();
    const S = PX * .3;
    for (let y = y0 + S / 2, row = 0; y < y0 + h; y += S * .87, row++) for (let x = x0 + S / 2 + (row % 2) * S / 2; x < x0 + w; x += S) {
      const k = r() * 14; g.fillStyle = `rgb(${110 + k},${118 + k},${138 + k})`;
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(x + Math.cos(a) * S * .47, y + Math.sin(a) * S * .47); } g.fill();
    }
    q.lineWidth = PX * .12; q.strokeStyle = '#ff3fb4'; q.beginPath(); q.arc(X(FOUNTAIN.x + .5), Y(FOUNTAIN.y + .5), PX * 1.15, 0, 7); q.stroke();
    q.lineWidth = PX * .06; q.strokeStyle = '#2ff3ff'; q.beginPath(); q.roundRect(x0 + PX * .15, y0 + PX * .15, w - PX * .3, h - PX * .3, PX * .7); q.stroke();
    g.lineWidth = PX * .12; g.strokeStyle = '#ff8ad8'; g.beginPath(); g.arc(X(FOUNTAIN.x + .5), Y(FOUNTAIN.y + .5), PX * 1.15, 0, 7); g.stroke();
  }
  // ponds and the canal: concrete rim, dark water, cyan glow round the edge
  waterAreas.forEach(a => {
    if (a.lake) {
      g.fillStyle = P.sand; g.beginPath(); g.ellipse(X(a.cx), Y(a.cy), (a.rx + .45) * PX, (a.ry + .45) * PX, 0, 0, 7); g.fill();
      const gr = g.createRadialGradient(X(a.cx), Y(a.cy), 0, X(a.cx), Y(a.cy), (a.rx + .1) * PX);
      gr.addColorStop(0, '#0f2a48'); gr.addColorStop(.75, '#1d4a6e'); gr.addColorStop(1, '#3f7fa0');
      g.save(); g.translate(X(a.cx), Y(a.cy)); g.scale(1, (a.ry + .1) / (a.rx + .1)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, (a.rx + .1) * PX, 0, 7); g.fill(); g.restore();
      q.strokeStyle = '#2ff3ff'; q.lineWidth = PX * .08; q.beginPath(); q.ellipse(X(a.cx), Y(a.cy), (a.rx + .35) * PX, (a.ry + .35) * PX, 0, 0, 7); q.stroke();
    } else {
      g.fillStyle = P.sand; g.beginPath(); g.roundRect(X(a.x0) - PX * .2, Y(a.y0) - PX * .2, a.w * PX + PX * .4, a.h * PX + PX * .4, PX * .4); g.fill();
      g.fillStyle = '#1d4a6e'; g.beginPath(); g.roundRect(X(a.x0) + 2, Y(a.y0) + 2, a.w * PX - 4, a.h * PX - 4, PX * .3); g.fill();
      q.strokeStyle = '#2ff3ff'; q.lineWidth = PX * .06; q.beginPath(); q.roundRect(X(a.x0) - PX * .1, Y(a.y0) - PX * .1, a.w * PX + PX * .2, a.h * PX + PX * .2, PX * .35); q.stroke();
    }
  });
  g.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const glowTex = new THREE.CanvasTexture(gc); glowTex.colorSpace = THREE.SRGBColorSpace;
  return { tex, glow: glowTex };
}
// v3.21: one painted picture for the whole island + beach (was one per floor): soft teal-green grass with brush
// flecks and white flower patches, curvy cream dirt paths, cobbled square, sandy shores. Coordinates: tile + COAST.
function paintGroundFantasy() {
  const PX = small ? 20 : 28, CW = MAP_W + COAST * 2, CH = MAP_H + COAST * 2, W = CW * PX, H = CH * PX;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), r = mulberry32(100), P = fl.PAL;
  const X = u => (u + COAST) * PX, Y = v => (v + COAST) * PX;
  const blob = (x, y, rad, rgba) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, rgba); gr.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
  const dot = (x, y, rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  // sea floor and beach, from the real terrain height
  g.fillStyle = MEADOW ? '#2f9f8c' : '#5c9fa6'; g.fillRect(0, 0, W, H);
  const Q = .25;
  for (let v = -COAST; v < MAP_H + COAST; v += Q) for (let u = -COAST; u < MAP_W + COAST; u += Q) {
    if (inMap(Math.floor(u), Math.floor(v))) continue;
    const h = terrainH(u + Q / 2, v + Q / 2), k = r() * 10;
    g.fillStyle = MEADOW
      ? (h > SEA_Y + .06 ? `rgb(${238 + k},${226 + k},${170 + k})` : h > SEA_Y - .12 ? `rgb(${214 + k},${204 + k},${140 + k})` : h > SEA_Y - .6 ? `rgb(${70 + k},${178 + k},${150 + k})` : `rgb(${36 + k},${136 + k},${126 + k})`)
      : (h > SEA_Y + .06 ? `rgb(${232 + k},${214 + k},${160 + k})` : h > SEA_Y - .12 ? `rgb(${200 + k},${184 + k},${132 + k})` : h > SEA_Y - .6 ? `rgb(${120 + k},${178 + k},${170 + k})` : `rgb(${80 + k},${140 + k},${160 + k})`);
    g.fillRect(X(u), Y(v), Q * PX + 1, Q * PX + 1);
  }
  // grass over the whole map
  g.fillStyle = P.grass; g.fillRect(X(0), Y(0), MAP_W * PX, MAP_H * PX);
  g.save(); g.beginPath(); g.rect(X(0), Y(0), MAP_W * PX, MAP_H * PX); g.clip();
  for (let i = 0; i < MAP_W * MAP_H * .25; i++) {
    const k = r();
    blob(X(r() * MAP_W), Y(r() * MAP_H), PX * (1 + r() * 2.5), MEADOW
      ? (k < .3 ? 'rgba(140,176,44,.5)' : k < .65 ? 'rgba(244,218,70,.5)' : 'rgba(92,158,84,.4)')   // meadow: sunny yellow and fresh green washes
      : (k < .3 ? 'rgba(95,154,128,.35)' : k < .6 ? 'rgba(160,196,122,.3)' : 'rgba(80,128,84,.25)'));
  }
  // brush flecks: short strokes in light and dark greens
  g.lineCap = 'round';
  for (let i = 0; i < MAP_W * MAP_H * (small ? 8 : 14); i++) {
    const x = X(r() * MAP_W), y = Y(r() * MAP_H), a = -1.2 + r() * .5, l = PX * (.08 + r() * .12), k = r();
    g.strokeStyle = MEADOW ? (k < .45 ? 'rgba(240,232,120,.6)' : k < .85 ? 'rgba(120,160,60,.5)' : 'rgba(250,248,230,.45)')
      : k < .45 ? 'rgba(168,204,128,.55)' : k < .85 ? 'rgba(78,124,82,.45)' : 'rgba(110,170,150,.5)';
    g.lineWidth = PX * (.04 + r() * .04); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // soft shade under the trees
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (grid[y][x] === T.TREE) blob(X(x + .5), Y(y + .6), PX * .7, 'rgba(30,60,40,.35)');
  // white and lilac flower patches on the lawns
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (grid[y][x] !== T.GRASS || r() > .12) continue;
    const cx = X(x + r()), cy = Y(y + r()), col = r() < .75 ? 'rgba(250,248,236,.95)' : 'rgba(200,180,240,.95)';
    for (let k = 0; k < 9; k++) dot(cx + (r() - .5) * PX * .7, cy + (r() - .5) * PX * .45, PX * (.03 + r() * .03), col);
  }
  // v3.33 meadow: white storybook doodles drawn on the grass — little leaf outlines, curls and tall grass strokes
  if (MEADOW) {
    g.strokeStyle = 'rgba(255,253,240,.85)'; g.lineWidth = PX * .035; g.lineCap = 'round';
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      if (grid[y][x] !== T.GRASS || r() > .1) continue;
      const cx = X(x + .2 + r() * .6), cy = Y(y + .2 + r() * .6), s = PX * (.14 + r() * .08), a = r() * 6.28, k = r();
      g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath();
      if (k < .45) { g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .8, s, 0); g.quadraticCurveTo(0, s * .8, -s, 0); g.moveTo(-s * .9, 0); g.lineTo(s * .7, 0); }   // a leaf
      else if (k < .75) { g.arc(0, 0, s * .45, .5, 5.6); g.moveTo(s * .9, 0); g.arc(s * .55, 0, s * .35, 0, 4.5); }   // a curl
      else { for (let i = -1; i <= 1; i++) { g.moveTo(i * s * .35, s * .5); g.quadraticCurveTo(i * s * .45, -s * .2, i * s * .7, -s); } }   // grass blades
      g.stroke(); g.restore();
    }
  }
  // house lots: a soft patch of packed earth
  SPOTS.forEach(p => { for (let k = 0; k < 14; k++) dot(X(p.x + .3 + r() * 2.4), Y(p.y + .3 + r() * 1.5), PX * (.45 + r() * .25), 'rgba(214,193,148,.55)'); });
  // dirt paths and the rim road: overlapping wobbly dabs → organic edges
  const walk = t => t === T.PATH || t === T.EDGE || t === T.STAIR || t === T.LIFT;
  const segs = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (!walk(grid[y][x])) continue;
    segs.push([x, y, x, y]);
    for (const [dx, dy] of [[1, 0], [0, 1]]) if (inMap(x + dx, y + dy) && walk(grid[y + dy][x + dx])) segs.push([x, y, x + dx, y + dy]);
  }
  const dab = (rad, col, jit) => segs.forEach(([x1, y1, x2, y2]) => {
    const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / .18));
    for (let i = 0; i <= n; i++) { const t = i / n; dot(X(x1 + .5 + (x2 - x1) * t + (r() - .5) * jit), Y(y1 + .5 + (y2 - y1) * t + (r() - .5) * jit), PX * rad * (.85 + r() * .3), col); }
  });
  dab(.5, 'rgba(120,150,96,.5)', .14);   // a darker grass fringe
  dab(.44, P.pathEdge, .1);
  dab(.37, P.path, .08);
  segs.forEach(([x, y]) => { if (r() < .5) for (let k = 0; k < 3; k++) dot(X(x + .2 + r() * .6), Y(y + .2 + r() * .6), PX * (.025 + r() * .03), r() < .5 ? 'rgba(170,146,104,.6)' : 'rgba(255,248,226,.7)'); });
  // town square: rounded cobbles
  {
    const x0 = X(PLAZA.x), y0 = Y(PLAZA.y), w = PLAZA.w * PX, h = PLAZA.h * PX;
    g.fillStyle = '#b8a888'; g.beginPath(); g.roundRect(x0, y0, w, h, PX * .8); g.fill();
    const S = PX * .26;
    for (let y = y0 + S / 2; y < y0 + h; y += S) for (let x = x0 + S / 2 + (Math.round((y - y0) / S) % 2) * S / 2; x < x0 + w; x += S) {
      const k = r() * 22; g.fillStyle = `rgb(${212 + k},${200 + k},${176 + k})`;
      g.beginPath(); g.ellipse(x, y, S * .44, S * .4, r() * 3, 0, 7); g.fill();
    }
    g.lineWidth = PX * .14; g.strokeStyle = '#efe3c6'; g.beginPath(); g.arc(X(FOUNTAIN.x + .5), Y(FOUNTAIN.y + .5), PX * 1.15, 0, 7); g.stroke();
  }
  // ponds and the stream: sandy shore, teal bed
  waterAreas.forEach(a => {
    if (a.lake) {
      g.fillStyle = P.sand; g.beginPath(); g.ellipse(X(a.cx), Y(a.cy), (a.rx + .45) * PX, (a.ry + .45) * PX, 0, 0, 7); g.fill();
      const gr = g.createRadialGradient(X(a.cx), Y(a.cy), 0, X(a.cx), Y(a.cy), (a.rx + .1) * PX);
      gr.addColorStop(0, '#1f5f78'); gr.addColorStop(.75, '#3f8aa0'); gr.addColorStop(1, '#8cbfb0');
      g.save(); g.translate(X(a.cx), Y(a.cy)); g.scale(1, (a.ry + .1) / (a.rx + .1)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, (a.rx + .1) * PX, 0, 7); g.fill(); g.restore();
    } else {
      g.fillStyle = P.sand; g.beginPath(); g.roundRect(X(a.x0) - PX * .2, Y(a.y0) - PX * .2, a.w * PX + PX * .4, a.h * PX + PX * .4, PX * .4); g.fill();
      g.fillStyle = '#2f748c'; g.beginPath(); g.roundRect(X(a.x0) + 2, Y(a.y0) + 2, a.w * PX - 4, a.h * PX - 4, PX * .3); g.fill();
    }
  });
  g.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, glow: null };
}
// Water areas: the lake is a smooth oval; the stream and the pool are rectangles (worked out from the grid)
const waterAreas = [{ lake: true, level: 0, cx: LAKE.cx, cy: LAKE.cy, rx: LAKE.rx - .1, ry: LAKE.ry - .1 }];
{
  const seen = new Set();
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (grid[y][x] !== T.WATER || inLake(x, y) || seen.has(y * MAP_W + x)) continue;
    const L = lvl[y][x]; let x1 = x, y1 = y;
    while (inMap(x1 + 1, y) && grid[y][x1 + 1] === T.WATER && lvl[y][x1 + 1] === L) x1++;
    while (inMap(x, y1 + 1) && grid[y1 + 1][x] === T.WATER && lvl[y1 + 1][x] === L) y1++;
    for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) seen.add(yy * MAP_W + xx);
    waterAreas.push({ level: L, x0: x, y0: y, w: x1 - x + 1, h: y1 - y + 1 });
  }
  waterAreas.push({ level: 0, x0: RIVER.x, y0: MAP_H, w: 2, h: 2.2, mouth: true });   // v3.22 the river runs over the beach into the sea
}
{
  // v3.21: ONE soft height field for the whole island instead of a block per tile: terraces get rocky cliffs with
  // wobbly edges (an upper floor only ever grows a little outward, so railings and doors stay on solid ground),
  // ponds sink into soft basins, and past the map the ground slopes into a sandy beach and the sea.
  const near = (x, y, f) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (inMap(x + i, y + j) && f(x + i, y + j)) return true; return false; };
  const calm = [];   // tiles where the cliff edge must stay straight (next to stairs, lifts and water)
  for (let y = 0; y < MAP_H; y++) calm.push(Array.from({ length: MAP_W }, (_, x) => near(x, y, (a, b) => isStair(a, b) || isLift(a, b) || grid[b][a] === T.WATER)));
  const outside = (u, v) => Math.hypot(Math.max(0, -u, u - MAP_W), Math.max(0, -v, v - MAP_H));
  const dip = (u, v) => {   // how far the ground sinks under the ponds and the stream (0..1)
    let d = 0;
    waterAreas.forEach(a => {
      if (a.lake) { const e = Math.hypot((u - a.cx) / (a.rx + .35), (v - a.cy) / (a.ry + .35)); d = Math.max(d, THREE.MathUtils.smoothstep(1, .78, e)); }
      else { const ex = Math.max(a.x0 - u, u - a.x0 - a.w), ey = Math.max(a.y0 - v, v - a.y0 - a.h); d = Math.max(d, THREE.MathUtils.smoothstep(.05, -.3, Math.max(ex, ey))); }
    });
    return d;
  };
  const tileTop = (x, y) => FLOOR_Y[lvl[y][x]];
  terrainH = (u, v) => {
    const x = Math.floor(u), y = Math.floor(v);
    if (!inMap(x, y)) {   // the beach: flat sand for a bit, then down under the sea
      const d = outside(u, v) + (fl.noise(u * .35, v * .35) - .5) * 2.2;
      return (d < 1.4 ? -.04 - d * .05 : Math.max(-2.6, -.11 - (d - 1.4) * .55)) - dip(u, v) * .3;
    }
    if (isStair(x, y)) return groundY(u, v) - .04;   // tucked under the steps
    let h = tileTop(x, y);
    if (!calm[y][x]) {   // borrow the height of a nudged neighbour → organic cliff outline (lawns bulge more than walkways)
      const amp = [T.GRASS, T.TREE].includes(grid[y][x]) ? 1.3 : .55;
      const wu = u + (fl.noise(u * .45, v * .45) - .5) * amp, wv = v + (fl.noise(u * .45 + 17, v * .45 + 9) - .5) * amp;
      const xw = Math.floor(wu), yw = Math.floor(wv);
      if (inMap(xw, yw) && !isStair(xw, yw) && !calm[yw][xw]) h = Math.max(h, tileTop(xw, yw));
    }
    return h - dip(u, v) * .38;
  };
  const ground = fl.terrain({ x0: WX(-COAST), z0: WZ(-COAST), w: MAP_W + COAST * 2, d: MAP_H + COAST * 2, res: small ? 3 : 4,
    height: (wx, wz) => terrainH(wx + MAP_W / 2, wz + MAP_H / 2), ...(() => { const pg = NEON ? paintGroundNeon() : paintGroundFantasy(); return { map: pg.tex, glow: pg.glow }; })() });
  island.add(ground);
  groundMeshes.push(ground);
  snowCover = new THREE.Mesh(ground.geometry, snowMat);
  snowCover.position.y = .03; snowCover.receiveShadow = true; snowCover.visible = false;
  island.add(snowCover);

  // boulders along the foot of every cliff and on the beach (they hide the seams and look hand-placed)
  const rocks = [], rr = mulberry32(91);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (isStair(x, y) || grid[y][x] === T.WATER) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(nx, ny) || lvl[ny][nx] >= lvl[y][x] || isStair(nx, ny) || calm[y][x] || rr() > .45) continue;
      if (![T.GRASS, T.TREE].includes(grid[ny][nx])) continue;   // keep walkways clear
      rocks.push([x + .5 + dx * (.62 + rr() * .2) + (rr() - .5) * .6 * !dx, y + .5 + dy * (.62 + rr() * .2) + (rr() - .5) * .6 * !dy, .5 + rr() * .7, lvl[ny][nx]]);
    }
  }
  for (let i = 0; i < 140; i++) {   // beach and shallow-water rocks around the coast
    const side = rr() * (MAP_W * 2 + MAP_H * 2); let u, v;
    if (side < MAP_W) { u = side; v = -1.2 - rr() * 3.5; } else if (side < MAP_W * 2) { u = side - MAP_W; v = MAP_H + 1.2 + rr() * 3.5; }
    else if (side < MAP_W * 2 + MAP_H) { v = side - MAP_W * 2; u = -1.2 - rr() * 3.5; } else { v = side - MAP_W * 2 - MAP_H; u = MAP_W + 1.2 + rr() * 3.5; }
    rocks.push([u, v, .35 + rr() * .9, -1]);
  }
  const ROCK_TINT = NEON ? ['#8a8f9e', '#6f7484', '#9aa1ae', '#e8742a', '#3f8cff'] : MEADOW ? ['#f2eedf', '#e6e0cc', '#d8d2bc', '#3d5c4c', '#f6f2e6'] : ['#a1978a', '#8d857a', '#b3a998', '#978c7c', '#7f7a72'];   // meadow: cream boulders, a few dark green ones   // neon: concrete blocks + a few painted crates
  const boulders = new THREE.InstancedMesh(fl.rock, fl.rockMat, rocks.length);
  rocks.forEach(([u, v, s, L], i) => {
    const y = L >= 0 ? FLOOR_Y[L] : terrainH(u, v);
    dummy.position.set(WX(u), y - .05, WZ(v)); dummy.rotation.set(rr() * .4, rr() * 6.3, rr() * .4); dummy.scale.setScalar(s); dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix); boulders.setColorAt(i, col.set(ROCK_TINT[i % ROCK_TINT.length]));
  });
  dummy.rotation.set(0, 0, 0);
  boulders.castShadow = boulders.receiveShadow = true;
  island.add(boulders);
  // pale reeds on the beach and round the ponds
  const reedAt = [];
  for (let i = 0; i < 220; i++) { const a = rr() * 6.283, u = MAP_W / 2 + Math.cos(a) * (MAP_W / 2 + .6 + rr() * 1.6), v = MAP_H / 2 + Math.sin(a) * (MAP_H / 2 + .6 + rr() * 1.6); if (outside(u, v) > .3 && terrainH(u, v) > SEA_Y + .02) reedAt.push([u, v]); }
  waterAreas.filter(a => a.lake).forEach(a => { for (let i = 0; i < 26; i++) { const t = rr() * 6.283; reedAt.push([a.cx + Math.cos(t) * (a.rx + .25), a.cy + Math.sin(t) * (a.ry + .25)]); } });
  const reeds = new THREE.InstancedMesh(fl.reed, fl.reedMat, reedAt.length);
  reedAt.forEach(([u, v], i) => {
    dummy.position.set(WX(u), terrainH(u, v), WZ(v)); dummy.rotation.set(0, rr() * 6.3, 0); dummy.scale.setScalar(.8 + rr() * .6); dummy.updateMatrix();
    reeds.setMatrixAt(i, dummy.matrix); reeds.setColorAt(i, col.set(NEON ? fl.NEON[Math.floor(rr() * 4)] : rr() > .5 ? '#d9c79a' : '#c9b98a'));
  });
  dummy.rotation.set(0, 0, 0);
  island.add(reeds);

  // Stairs: 4 stone steps per tile, rising towards the back
  // v3.8: a stairway may be several tiles long (the steep ones up to the deck): 4 steps per tile, each a solid block down to the floor
  const steps = new THREE.InstancedMesh(UNIT, kit.surface('stone', NEON ? '#a9b0bf' : '#ffffff', [1, .3]), STAIRS.length * 4);   // neon: grey steel-and-concrete steps
  steps.receiveShadow = steps.castShadow = true;
  STAIRS.forEach(([x, y], i) => {
    const r = runAt(x, y), lo = FLOOR_Y[r.lo], hi = FLOOR_Y[r.hi], n = r.len * 4, [cx, cy] = r.c;
    // which tile of the run this is, counted from the bottom
    const t = r.dir === 'n' ? r.y + r.h - 1 - y : r.dir === 's' ? y - r.y : r.dir === 'w' ? r.x + r.w - 1 - x : x - r.x;
    for (let k = 0; k < 4; k++) {
      const j = t * 4 + k, top = lo + (j + 1) * (hi - lo) / n, along = -.375 + .25 * k;
      dummy.position.set(WX(x + .5 + cx * along), (top - .3) / 2, WZ(y + .5 + cy * along));
      dummy.scale.set(cx ? .25 : 1, top + .3, cx ? 1 : .25); dummy.updateMatrix();
      steps.setMatrixAt(i * 4 + k, dummy.matrix);
      steps.setColorAt(i * 4 + k, col.set(k % 2 ? '#b3a998' : '#c4baa6'));   // v3.21: weathered stone
    }
  });
  island.add(steps);
  groundMeshes.push(steps);
  // low side walls with a stone cap along each long stairway (so it reads as a stair, not a slide)
  RUNS.filter(r => r.len > 1).forEach(r => {
    const lo = FLOOR_Y[r.lo], hi = FLOOR_Y[r.hi], [cx, cy] = r.c;
    // the bottom edge of the run (where t = 0), and the two sides
    const bx = cx > 0 ? r.x : cx < 0 ? r.x + r.w : 0, by = cy > 0 ? r.y : cy < 0 ? r.y + r.h : 0;
    const sides = cx ? [r.y - .1, r.y + r.h + .1] : [r.x - .1, r.x + r.w + .1];
    sides.forEach(sv => {
      for (let k = 0; k < r.len * 2; k++) {
        const along = (k + .5) / 2, h = lo + (hi - lo) * (k + 1) / (r.len * 2) + .35;
        const m = new THREE.Mesh(UNIT, kit.surface('stone', '#9a8f7f', [1, .3]));
        m.scale.set(cx ? .5 : .2, h + .3, cx ? .2 : .5);
        m.position.set(WX(cx ? bx + cx * along : sv), (h - .3) / 2, WZ(cx ? sv : by + cy * along));
        m.castShadow = m.receiveShadow = true; island.add(m);
      }
    });
  });

  // Water surfaces: shiny ripples over the painted beds, lily pads on the lake
  waterAreas.forEach(a => {
    const base = FLOOR_Y[a.level];
    let m;
    if (a.lake) {
      m = new THREE.Mesh(new THREE.CircleGeometry(1, 64), look.water('#5aa7cf', [a.rx * .8, a.ry * .8], .82));
      m.scale.set(a.rx + .12, a.ry + .12, 1); m.position.set(WX(a.cx), base + .04, WZ(a.cy));   // just above the snow layer
    } else {
      m = new THREE.Mesh(new THREE.PlaneGeometry(a.w - .1, a.h - .1), look.water('#5aa7cf', [a.w * .7, a.h * .7], .8));
      m.position.set(WX(a.x0 + a.w / 2), base + (a.mouth ? -.1 : .04), WZ(a.y0 + a.h / 2));
    }
    m.rotation.x = -Math.PI / 2; m.renderOrder = 2;
    island.add(m); groundMeshes.push(m);
  });
  const pad = new THREE.CylinderGeometry(.2, .2, .02, 14, 1, false, .4, Math.PI * 1.8), padMat = kit.surface('noise', '#4f9a4f', [1, 1], { bump: .5 });
  const bloom = new THREE.IcosahedronGeometry(.06, 1);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (!inLake(x, y) || (x + y) % 3 || !inLake(x + 1, y) || !inLake(x - 1, y)) continue;
    const m = new THREE.Mesh(pad, padMat); m.position.set(WX(x + .4), .09, WZ(y + .45)); m.rotation.y = x * 1.7; island.add(m);
    if ((x * 3 + y) % 2) { const f = new THREE.Mesh(bloom, mat('#ff9ec4')); f.position.set(WX(x + .45), .13, WZ(y + .4)); f.scale.y = .7; island.add(f); }
  }
}

// Trees: round leafy crowns (3 shapes), pines, a few autumn and blossom trees — all instanced (+ snow caps for snowy days)
// trees from the look file — neon: light pylons, glowing blossom trees, antenna trees, planters · fantasy: poplars, round trees, pines, bushes
const TREE_TINTS = { green: fl.PAL.round, autumn: fl.PAL.autumn, blossom: NEON ? ['#ff5fc8', '#ff8ad8'] : MEADOW ? ['#f4f0e2', '#f6c9c0'] : ['#f0b9c9', '#eaa6bb'], pine: fl.PAL.pine, bush: fl.PAL.bush };
let treeSnow;
{
  const trees = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (grid[y][x] === T.TREE) {
    const r = mulberry32(x * 1000 + y), k = Math.floor(r() * 10);   // (the road round the rim is T.EDGE, not trees)
    const type = k < 3 ? 'autumn' : k < 6 ? 'green' : k < 7 ? 'bush' : k < 8 && r() < .3 ? 'blossom' : 'pine';
    trees.push({ x, y, r, type, shape: { autumn: 0, green: 1, blossom: 1, pine: 2, bush: 3 }[type] });
  }
  const TL = fl.trees, geos = [TL.poplar, TL.round, TL.pine, TL.bush];
  const crowns = geos.map((geo, i) => {
    const m = new THREE.InstancedMesh(geo, TL.leafMat, Math.max(1, trees.filter(t => t.shape === i).length));
    m.castShadow = m.receiveShadow = true; m.count = 0; return m;
  });
  const trunks = new THREE.InstancedMesh(TL.trunk, TL.barkMat, trees.length);
  treeSnow = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8), snowMat, trees.length);
  trunks.castShadow = true;
  trees.forEach((t, i) => {
    const { x, y, r } = t, s = .85 + r() * .35, rot = r() * Math.PI * 2, pine = t.type === 'pine';
    const cx = WX(x + .5) + (r() - .5) * .2, cz = WZ(y + .5) + (r() - .5) * .2, base = FLOOR_Y[lvl[y][x]];
    dummy.rotation.set(0, rot, 0);
    const bushy = t.type === 'bush';
    dummy.position.set(cx, base, cz); dummy.scale.set(s, (pine ? .95 : 1.25) * s * !bushy, s); dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.scale.setScalar(s); dummy.updateMatrix();
    const m = crowns[t.shape], k = m.count++;
    m.setMatrixAt(k, dummy.matrix);
    const tints = TREE_TINTS[t.type];
    m.setColorAt(k, col.set(tints[Math.floor(r() * tints.length)]));
    dummy.position.set(cx, base + { autumn: 2.9, green: 2.3, blossom: 2.3, pine: 2.55, bush: .6 }[t.type] * s, cz); dummy.scale.set((bushy ? .35 : .4) * s, .12, (bushy ? .35 : .4) * s); dummy.updateMatrix();
    treeSnow.setMatrixAt(i, dummy.matrix);
  });
  dummy.rotation.set(0, 0, 0);
  treeSnow.visible = false;
  island.add(trunks, ...crowns, treeSnow);

  // Grass tufts on the lawns, and flowers (stem + round head)
  const lawn = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (grid[y][x] === T.TREE) lawn.push([x, y]);   // only under the trees (v3.1: fewer, calmer)
  const per = small ? 1 : 2, tr = mulberry32(55);
  const tufts = new THREE.InstancedMesh(look.tuft, look.tuftMat, lawn.length * per);
  const TUFT = NEON ? ['#3fbfa0', '#4fd18a', '#2f9f8a', '#5fe0b0'] : MEADOW ? ['#c8cf44', '#a8c040', '#e0d860', '#8fb43e'] : ['#6aa845', '#7cb84e', '#5d9a3e', '#8cbf55'];
  let ti = 0;
  lawn.forEach(([x, y]) => {
    for (let k = 0; k < per; k++) {
      dummy.position.set(WX(x + .1 + tr() * .8), FLOOR_Y[lvl[y][x]] + .01, WZ(y + .1 + tr() * .8));
      dummy.rotation.set(0, tr() * 6.3, 0); dummy.scale.setScalar(.8 + tr() * .7); dummy.updateMatrix();
      tufts.setMatrixAt(ti, dummy.matrix); tufts.setColorAt(ti++, col.set(TUFT[Math.floor(tr() * 4)]));
    }
  });
  dummy.rotation.set(0, 0, 0);
  tufts.receiveShadow = true;
  island.add(tufts);

  const spots = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (flowers[y][x]) spots.push([x, y]);
  const heads = new THREE.InstancedMesh(look.flower, look.tuftMat, spots.length * 4);
  let fi = 0;
  spots.forEach(([x, y]) => {
    const r = mulberry32(x * 77 + y * 3);
    for (let k = 0; k < 4; k++) {
      dummy.position.set(WX(x + .2 + r() * .6), FLOOR_Y[lvl[y][x]] + .01, WZ(y + .2 + r() * .6)); dummy.scale.setScalar(.8 + r() * .5); dummy.updateMatrix();
      heads.setMatrixAt(fi, dummy.matrix);
      heads.setColorAt(fi++, col.set(k ? flowers[y][x] : FLOWER_COLORS[(x + y) % FLOWER_COLORS.length]));
    }
  });
  heads.castShadow = true;
  island.add(heads);
}

const FLOWER_BALL = new THREE.IcosahedronGeometry(.07, 1);
// Street lamps (glow at night). The 4 plaza lamps also really light up the ground.
const lampLights = [];
const IRON = kit.shiny('#2c313b');
const LANTERN = new THREE.CylinderGeometry(.12, .09, .3, 6), LAMP_CAP = new THREE.ConeGeometry(.19, .16, 6);
function lamp(x, z, y0, light) {
  const at = fl.lanternPost(island, x, y0, z, lampMat);   // v3.21: a wooden post with a hanging lantern (was an iron street lamp)
  if (!light) return;
  const l = new THREE.PointLight(NEON ? '#d98bff' : '#ffd58a', 0, 10, 1.6);
  l.position.copy(at);
  island.add(l); lampLights.push(l);
}
// Plaza flower planters at the corners, each with a lamp
[[0, 0], [PLAZA.w - 1, 0], [0, PLAZA.h - 1], [PLAZA.w - 1, PLAZA.h - 1]].forEach(([i, j], k) => {
  const x = WX(PLAZA.x + i + .5), z = WZ(PLAZA.y + j + .5);
  box(island, .62, .32, .62, kit.surface('stone', '#d8cfc0', [1, .5]), x, .2, z);
  box(island, .5, .06, .5, kit.surface('noise', '#5a4632', [1, 1]), x, .37, z, false);
  for (let f = 0; f < 5; f++) { const b = part(island, FLOWER_BALL, mat(f % 2 ? '#5c9e45' : FLOWER_COLORS[(k + f) % 5]), x + Math.cos(f * 1.3) * .16, .45, z + Math.sin(f * 1.3) * .16, false); b.scale.setScalar(1.3); }
  lamp(x, z, .38, true);
});
// A lamp on each side of every staircase (at the top)
RUNS.forEach(r => {
  const top = FLOOR_Y[r.hi], [cx, cy] = r.c;
  // the tile just past the top end of the stairway, and a lamp on either side of it
  const ex = cx > 0 ? r.x + r.w + .3 : cx < 0 ? r.x - .3 : null, ey = cy > 0 ? r.y + r.h + .3 : cy < 0 ? r.y - .3 : null;
  if (cx) [r.y - .25, r.y + r.h + .25].forEach(yy => lamp(WX(ex), WZ(yy), top, false));
  else [r.x - .25, r.x + r.w + .25].forEach(xx => lamp(WX(xx), WZ(ey), top, false));
});

// ── Green metal railing along the edge of the upper deck and the hill (so you can see where the drop is) ──
{
  const posts = [], rails = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (!lvl[y][x] || isStair(x, y) || grid[y][x] === T.WATER) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inMap(nx, ny) || lvl[ny][nx] >= lvl[y][x] || isStair(nx, ny) || isLift(nx, ny) || grid[ny][nx] === T.WATER) continue;
      const top = FLOOR_Y[lvl[y][x]], ex = WX(x + .5 + dx * .44), ez = WZ(y + .5 + dy * .44);
      posts.push([ex + dy * .44, top, ez + dx * .44], [ex - dy * .44, top, ez - dx * .44]);
      rails.push([ex, top + .5, ez, dx], [ex, top + .28, ez, dx]);
    }
  }
  // neon: a steel railing whose top rail is a neon tube · fantasy: a rustic wooden fence
  const fenceMat = NEON ? new THREE.MeshStandardMaterial({ color: '#5d6371', roughness: .4, metalness: .6, flatShading: true }) : new THREE.MeshStandardMaterial({ color: '#8a6745', roughness: .9, flatShading: true });
  const postMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(.06, .07, 1, 5), fenceMat, posts.length), railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fenceMat, rails.length);
  const fr = mulberry32(17);
  posts.forEach(([x, y, z], i) => { dummy.position.set(x, y + .28, z); dummy.rotation.set((fr() - .5) * .12, fr() * 3, (fr() - .5) * .12); dummy.scale.set(1, .6, 1); dummy.updateMatrix(); postMesh.setMatrixAt(i, dummy.matrix); });
  rails.forEach(([x, y, z, dx], i) => { dummy.position.set(x, y - .04, z); dummy.rotation.set((fr() - .5) * .08, dx ? 0 : Math.PI / 2, 0); dummy.scale.set(.05, .07, 1.02); dummy.updateMatrix(); railMesh.setMatrixAt(i, dummy.matrix); });
  dummy.rotation.set(0, 0, 0);
  postMesh.castShadow = railMesh.castShadow = true;
  island.add(postMesh, railMesh);
  if (NEON) {
  const neonRail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), fl.neonMat('#2ff3ff'), rails.length / 2);   // the upper rail glows
  rails.filter((_, i) => i % 2 === 0).forEach(([x, y, z, dx], i) => { dummy.position.set(x, y + .02, z); dummy.rotation.set(0, dx ? 0 : Math.PI / 2, 0); dummy.scale.set(.035, .035, 1.0); dummy.updateMatrix(); neonRail.setMatrixAt(i, dummy.matrix); });
  dummy.rotation.set(0, 0, 0); island.add(neonRail);
  }

  // (v3.21: the vines on the concrete walls are gone — the cliffs are rock now)
}

// ── Waterfall: the stream on the upper deck pours over the edge into a pool ──
const fallBits = [];
const FOAM = new THREE.IcosahedronGeometry(.17, 1), foamMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .6, transparent: true, opacity: .85 });
{
  const x0 = WX(FALLS.x + 1), z0 = WZ(FALL_Y + 1), top = FLOOR_Y[1];
  const sheet = part(island, new THREE.PlaneGeometry(1, 1), look.fallMat(), x0, (top + .04) / 2, z0 + .1, false);
  sheet.scale.set(1.9, top + .04, 1);
  for (let i = 0; i < 16; i++) fallBits.push({ m: box(island, .2, .45, .06, '#ffffff', x0 - .8 + (i % 8) * .23, 0, z0 + .16, false), ph: (i * .37) % 1, top, kind: 'drop' });
  for (let i = 0; i < 6; i++) fallBits.push({ m: part(island, FOAM, foamMat, x0 - .75 + i * .3, .06, z0 + .45, false), ph: i / 6, kind: 'foam' });
  [[-.7, -.2], [.6, .1], [0, -.35]].forEach(([dx, dz], i) => { const m = part(island, new THREE.DodecahedronGeometry(.26, 0), kit.surface('rock', '#9aa0a6'), x0 + dx, top + .05, WZ(FALL_Y - 1) + .3 + dz); m.scale.set(1, .7, .9); m.rotation.set(i, i * 2, 0); });   // spring rocks
}
// v3.22 the river: a waterfall off each floor, mossy rocks round the spring, and a little wooden bridge at each street
{
  const rockMat = NEON ? kit.surface('stone', '#6f7484') : kit.surface('rock', '#9aa0a6');   // neon: concrete blocks
  RIVER.falls.forEach(row => {
    const hi = FLOOR_Y[lvl[row][RIVER.x]], lo = FLOOR_Y[lvl[row + 1][RIVER.x]], x0 = WX(RIVER.x + 1), z0 = WZ(row + 1), hgt = hi - lo + .04;
    const sheet = part(island, new THREE.PlaneGeometry(1, 1), look.fallMat(), x0, lo + hgt / 2, z0 + .1, false);
    sheet.scale.set(1.9, hgt, 1);
    for (let i = 0; i < 12; i++) fallBits.push({ m: box(island, .2, .45, .06, '#ffffff', x0 - .8 + (i % 8) * .23, 0, z0 + .16, false), ph: (i * .37) % 1, top: hi, base: lo, kind: 'drop' });
    for (let i = 0; i < 5; i++) fallBits.push({ m: part(island, FOAM, foamMat, x0 - .7 + i * .35, lo + .06, z0 + .45, false), ph: i / 5, base: lo, kind: 'foam' });
    [[-1.15, -.4], [1.15, -.2]].forEach(([dx, dz], i) => { const m = part(island, new THREE.DodecahedronGeometry(.3, 0), rockMat, x0 + dx, hi + .05, z0 + dz); m.scale.set(1, .75, .9); m.rotation.set(i, i * 2 + row, 0); });
  });
  const top = FLOOR_Y[lvl[RIVER.y0][RIVER.x]];
  [[-.75, .15], [.7, .05], [0, -.15], [-1.2, .6], [1.2, .7]].forEach(([dx, dz], i) => { const m = part(island, new THREE.DodecahedronGeometry(.28, 0), rockMat, WX(RIVER.x + 1) + dx, top + .06, WZ(RIVER.y0) + dz); m.scale.set(1, .7, .9); m.rotation.set(i, i * 2, 0); });   // spring
  if (NEON) {
  // v3.24 neon footbridges (were wooden plank bridges): a steel deck that arches a little, glass sides with neon top rails,
  // glowing strips along both edges of the deck and a neon arch overhead
  const deckM = kit.shiny('#3c4150'), slatM = mat('#5d6371'), postM = kit.shiny('#9aa1ae');
  const glassSide = new THREE.MeshStandardMaterial({ color: '#9fe8ff', roughness: .05, metalness: .3, transparent: true, opacity: .28, depthWrite: false });
  RIVER.bridges.forEach((y, bi) => {
    const f = FLOOR_Y[lvl[y][RIVER.x]], z = WZ(y + .5), xa = WX(RIVER.x) - .2, xb = WX(RIVER.x + 2) + .2, n = 10, nc = ['#ff3fb4', '#2ff3ff', '#8cff3f'][bi % 3];
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = xa + (xb - xa) * t, yy = f + .04 + Math.sin(t * Math.PI) * .1;
      const slab = part(island, new THREE.BoxGeometry((xb - xa) / n + .01, .07, 1.04), i % 2 ? deckM : slatM, x, yy, z);
      slab.rotation.z = Math.cos(t * Math.PI) * -.08;
      [-.5, .5].forEach(side => { const e = part(island, new THREE.BoxGeometry((xb - xa) / n + .01, .03, .04), fl.neonMat(nc), x, yy + .05, z + side * 1.0, false); e.rotation.z = slab.rotation.z; });
    }
    [-.5, .5].forEach(side => {
      [0, .5, 1].forEach(t => cyl(island, .035, .5, postM, xa + (xb - xa) * t, f + .28 + Math.sin(t * Math.PI) * .1, z + side * .98, 6));
      const pane = part(island, new THREE.BoxGeometry(xb - xa, .4, .03), glassSide, (xa + xb) / 2, f + .34, z + side * .98, false); pane.castShadow = false;
      const rail = part(island, new THREE.BoxGeometry(xb - xa, .05, .05), fl.neonMat(nc), (xa + xb) / 2, f + .58, z + side * .98, false);
      rail.castShadow = false;
    });
    // the arch: two thin posts and a curved neon tube over the middle of the bridge
    const arch = new THREE.Mesh(new THREE.TorusGeometry(.98, .035, 6, 24, Math.PI), fl.neonMat(nc));
    arch.rotation.y = Math.PI / 2; arch.position.set((xa + xb) / 2, f + .62, z); arch.scale.set(1, .9, 1); island.add(arch);
  });
  } else {   // fantasy: wooden plank bridges
  const wood = mat('#9b6a3f'), dark = mat('#6e4a2c');
  RIVER.bridges.forEach(y => {
    const f = FLOOR_Y[lvl[y][RIVER.x]], z = WZ(y + .5), xa = WX(RIVER.x) - .2, xb = WX(RIVER.x + 2) + .2, n = 10;
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, x = xa + (xb - xa) * t;
      const plank = part(island, new THREE.BoxGeometry((xb - xa) / n - .03, .07, 1.04), i % 2 ? wood : dark, x, f + .04 + Math.sin(t * Math.PI) * .1, z);
      plank.rotation.z = Math.cos(t * Math.PI) * -.08;
    }
    [-.5, .5].forEach(side => {
      [0, .5, 1].forEach(t => cyl(island, .045, .5, '#6e4a2c', xa + (xb - xa) * t, f + .28 + Math.sin(t * Math.PI) * .1, z + side * .98, 6));
      const rail = part(island, new THREE.BoxGeometry(xb - xa, .06, .06), wood, (xa + xb) / 2, f + .52 + .06, z + side * .98);
      rail.castShadow = false;
    });
  });
  }
}

// ── v3.22 Fun rides: tube slide, hot-air balloon, bouncy mushrooms (rides are in FUN; Summer rides when he stops on a start spot) ──
const funUp = new THREE.Vector3(0, 1, 0);
function funFrame(curve, s) {   // tangent, sideways and "up" at a point on a ride
  const t = curve.getTangentAt(s), side = new THREE.Vector3().crossVectors(t, funUp).normalize(), nrm = new THREE.Vector3().crossVectors(side, t).normalize();
  return { t, side, nrm };
}
function funSign(r, x, y, z) {
  const lab = labelSprite(r.th, .55); lab.position.set(x, y, z); island.add(lab);
  const em = emojiSprite(r.emoji, '#ffb703', .75); em.position.set(x, y + .62, z); island.add(em);
}
const balloon = { g: new THREE.Group(), at: 'from', bob: 0 };
const mushMeshes = {};
{
  const wood = mat('#9b6a3f');
  FUN.forEach(r => {
    const [fx, fy] = r.from, f0 = FLOOR_Y[lvl[fy][fx]];
    if (r.kind === 'slide') {
      // the trough: a U-shaped ribbon swept along the curve (bright yellow inside, orange rim)
      const N = 220, K = 11, R = .42, pos = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const s = i / N, p = r.curve.getPointAt(s), { side, nrm } = funFrame(r.curve, s);
        for (let k = 0; k < K; k++) {
          const a = k / (K - 1) * Math.PI;
          pos.push(p.x + side.x * Math.cos(a) * R - nrm.x * Math.sin(a) * R, p.y + side.y * Math.cos(a) * R - nrm.y * Math.sin(a) * R + R, p.z + side.z * Math.cos(a) * R - nrm.z * Math.sin(a) * R);
          if (i < N && k < K - 1) { const q = i * K + k; idx.push(q, q + K, q + 1, q + 1, q + K, q + K + 1); }
        }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const trough = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#ffc23d', roughness: .35, side: THREE.DoubleSide }));
      trough.castShadow = true; trough.receiveShadow = true; island.add(trough);
      // stilts every metre or so, down to whatever floor is underneath
      for (let i = 6; i < N - 4; i += 12) {
        const s = i / N, p = r.curve.getPointAt(s), u = p.x + MAP_W / 2, v = p.z + MAP_H / 2, x = Math.floor(u), y = Math.floor(v);
        if (!inMap(x, y) || grid[y][x] === T.BUILDING || grid[y][x] === T.WATER) continue;
        const base = groundY(u, v), h = p.y - base;
        if (h > .3) { const c = cyl(island, .07, h, '#e76f51', p.x, base + h / 2, p.z, 7); c.castShadow = true; }
      }
      // a little wooden deck with steps at the top
      const sx = WX(fx + .5), sz = WZ(fy + .5);
      part(island, new THREE.BoxGeometry(1.05, .5, 1.05), wood, sx, f0 + .55, sz);
      [0, 1, 2].forEach(i => part(island, new THREE.BoxGeometry(.8, .1, .28), wood, sx, f0 + .08 + i * .17, sz + .62 + (2 - i) * .2));
      funSign(r, sx - .9, f0 + 2.1, sz);
    } else if (r.kind === 'balloon') {
      // landing pads at both ends
      [r.from, r.to].forEach(([x, y]) => {
        const f = FLOOR_Y[lvl[y][x]], pad = cyl(island, .78, .1, '#c8a06a', WX(x + .5), f + .05, WZ(y + .5), 20); pad.castShadow = false;
        cyl(island, .5, .11, '#e9d8b4', WX(x + .5), f + .07, WZ(y + .5), 20).castShadow = false;
        funSign(r, WX(x + .5) - 1.2, f + 2.4, WZ(y + .5));
      });
      const g = balloon.g, cols = ['#e63946', '#ffd166', '#2a9d8f', '#f4f1de'];
      for (let i = 0; i < 8; i++) part(g, new THREE.SphereGeometry(1.05, 6, 14, i * Math.PI / 4, Math.PI / 4), cols[i % 4], 0, 2.75, 0).scale.set(1, 1.18, 1);
      part(g, new THREE.ConeGeometry(.55, .7, 16, 1, true), '#e63946', 0, 1.62, 0).rotation.x = Math.PI;
      part(g, new THREE.BoxGeometry(.85, .46, .85), '#a0703f', 0, .23, 0);
      part(g, new THREE.BoxGeometry(.92, .07, .92), '#6e4a2c', 0, .47, 0);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => { const rope = cyl(g, .015, .95, '#5a4632', a * .36, .95, b * .36, 4); rope.rotation.set(b * .25, 0, -a * .25); });
      balloon.flame = part(g, new THREE.ConeGeometry(.09, .28, 8), glowMat('#ffb347', '#ff8a00'), 0, 1.3, 0, false);
      balloon.flame.material.emissiveIntensity = 1.2;
      island.add(g);
    } else {   // a giant bouncy mushroom
      const g = new THREE.Group(); g.position.set(WX(fx + .5), f0, WZ(fy + .5)); island.add(g);
      part(g, new THREE.CylinderGeometry(.2, .27, .5, 12), '#f4ecd8', 0, .25, 0);
      const cap = part(g, new THREE.SphereGeometry(.56, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), '#e63946', 0, .45, 0); cap.scale.y = .75;
      for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? .32 : 0, e = i ? .7 : 1; part(cap, new THREE.SphereGeometry(.07, 8, 6), '#ffffff', Math.cos(a) * d, Math.sqrt(Math.max(0, .31 - d * d)) * e + .02, Math.sin(a) * d, false).scale.y = .5; }
      mushMeshes[r.id] = { g, squash: 0 };
      if (r.id === 'mush0') funSign(r, WX(fx + .5) - 1, f0 + 1.8, WZ(fy + .5));
    }
  });
  const p0 = FUN.find(r => r.kind === 'balloon').curve.getPointAt(0); balloon.g.position.copy(p0);
}

// ── v3.22 Lighthouse off the front-right corner of the quay (its lamp sweeps the sea at night); v3.24 neon style ──
const lighthouse = { g: new THREE.Group() };
{
  const g = lighthouse.g; g.position.set(WX(MAP_W + 2.2), -.35, WZ(MAP_H + 2.4)); island.add(g);
  if (NEON) {
  // v3.24 neon lighthouse: a hexagon concrete pier, a dark steel tower ringed with glowing pink and cyan bands, a glass lamp room
  part(g, new THREE.CylinderGeometry(1.5, 1.7, .5, 6), kit.surface('stone', '#5d6371', [2, .4]), 0, .05, 0);
  part(g, new THREE.CylinderGeometry(1.53, 1.53, .06, 6, 1, true), fl.neonMat('#2ff3ff'), 0, .27, 0, false);   // a glowing band round the pier edge
  [[1.3, 0], [-.7, 1.1], [-.6, -1.1]].forEach(([x, z], i) => { const c = part(g, new THREE.BoxGeometry(.5, .35, .5), i === 1 ? '#e8742a' : '#3f8cff', x, .45, z); c.rotation.y = i; });
  part(g, new THREE.CylinderGeometry(.42, .62, 4.3, 8), kit.shiny('#2a2d38'), 0, 2.6, 0);
  const towerR = y => .62 - (y - .45) / 4.3 * .2 + .03;   // just outside the tapering tower
  for (let i = 0; i < 5; i++) { const y = .9 + i * .85; part(g, new THREE.CylinderGeometry(towerR(y + .05), towerR(y - .05), .1, 8), fl.neonMat(i % 2 ? '#2ff3ff' : '#ff3fb4'), 0, y, 0, false); }
  for (let i = 0; i < 3; i++) { const y = 1.35 + i * 1.1; part(g, new THREE.BoxGeometry(.18, .26, .04), glowMat('#3d5566', '#7ff6ff'), 0, y, towerR(y) - .02, false); }   // little lit windows
  part(g, new THREE.CylinderGeometry(.66, .66, .08, 8), '#3c4150', 0, 4.8, 0);
  part(g, new THREE.CylinderGeometry(.68, .68, .04, 8), fl.neonMat('#ff3fb4'), 0, 4.86, 0, false);
  lighthouse.lamp = part(g, new THREE.CylinderGeometry(.34, .34, .6, 8), glowMat('#e6fbff', '#7ff6ff'), 0, 5.2, 0, false);
  [0, 1, 2, 3, 4, 5].forEach(i => { const a = i / 6 * Math.PI * 2; part(g, new THREE.BoxGeometry(.04, .62, .04), '#9aa1ae', Math.cos(a) * .4, 5.2, Math.sin(a) * .4, false); });
  part(g, new THREE.ConeGeometry(.5, .5, 8), '#2a2d38', 0, 5.75, 0);
  part(g, new THREE.CylinderGeometry(.02, .02, .7, 4), '#9aa1ae', 0, 6.3, 0, false);
  part(g, new THREE.SphereGeometry(.08, 8, 6), fl.neonMat('#ff3b4f'), 0, 6.68, 0, false);
  } else {   // fantasy: red and white on the rocks
  [[0, 0, 1.3], [.9, .5, .7], [-.8, .7, .6], [.4, -.9, .65]].forEach(([x, z, r], i) => { const m = part(g, new THREE.DodecahedronGeometry(r, 0), kit.surface('rock', '#8e949a'), x, .1, z); m.scale.y = .6; m.rotation.set(i, i * 1.7, 0); });
  for (let i = 0; i < 5; i++) part(g, new THREE.CylinderGeometry(.62 - (i + 1) * .045, .62 - i * .045, .85, 18), i % 2 ? '#e63946' : '#fbf7ef', 0, .75 + i * .85, 0);
  part(g, new THREE.CylinderGeometry(.62, .62, .08, 18), '#3b4256', 0, 5.0, 0);
  lighthouse.lamp = part(g, new THREE.CylinderGeometry(.32, .32, .55, 12), glowMat('#fff6d8', '#ffe08a'), 0, 5.32, 0, false);
  part(g, new THREE.ConeGeometry(.48, .55, 12), '#e63946', 0, 5.87, 0);
  }
  const beamMat = new THREE.MeshBasicMaterial({ color: NEON ? '#9ff4ff' : '#fff3c4', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 16, 1, true), beamMat); beam.rotation.z = Math.PI / 2; beam.position.x = 4.5;
  lighthouse.beam = new THREE.Group(); lighthouse.beam.position.y = NEON ? 5.2 : 5.32; lighthouse.beam.add(beam); g.add(lighthouse.beam);
}

// ── Glass lifts between the ground and the upper deck ──
// Walk in → the cabin carries Summer to the other floor → he walks out. If the cabin is on the other floor, it comes to fetch him.
const glassMat = new THREE.MeshStandardMaterial({ color: '#bfe6ff', roughness: .05, metalness: .2, transparent: true, opacity: .25, depthWrite: false, envMapIntensity: 1.5 });
const cabinLightMat = glowMat('#fff6d8', '#ffe08a');
LIFTS.forEach(([x, y]) => {
  const top = FLOOR_Y[lvl[y - 1][x]], H = top + 2.6;
  const g = new THREE.Group(); g.position.set(WX(x + .5), 0, WZ(y + .5)); island.add(g);
  // yellow frame with a ring every metre; glass on the sides (front and back stay open to walk through)
  [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]].forEach(([px, pz]) => box(g, .1, H, .1, '#d6a243', px, H / 2, pz));
  for (let b = 1; b < H; b++) [-.5, .5].forEach(px => box(g, .06, .06, 1.0, '#d6a243', px, b, 0, false));
  [-.5, .5].forEach(px => part(g, UNIT, glassMat, px, H / 2, 0, false).scale.set(.04, H, 1));
  box(g, 1.25, .45, 1.25, '#5b4130', 0, H + .2, 0);
  box(g, 1.35, .08, 1.35, '#d6a243', 0, H - .02, 0);
  const sign = emojiSprite('🛗', '#d6a243', .9); sign.position.y = H + 1.0; g.add(sign);
  const cabin = new THREE.Group(); g.add(cabin);
  box(cabin, .92, .1, .92, '#5b4130', 0, .03, 0);
  box(cabin, .92, .08, .92, '#5b4130', 0, 1.95, 0);
  part(cabin, UNIT, cabinLightMat, 0, 1.89, 0, false).scale.set(.4, .05, .4);
  [-.44, .44].forEach(px => {
    part(cabin, UNIT, glassMat, px, 1.0, 0, false).scale.set(.04, 1.8, .9);
    [.44, -.44].forEach(pz => box(cabin, .06, 1.9, .06, '#d6a243', px, 1.0, pz, false));
    box(cabin, .05, .05, .8, '#c0c6cf', px * .9, .85, 0, false);
  });
  const up = emojiSprite('⬆️', null, .5), down = emojiSprite('⬇️', null, .5);
  up.position.y = down.position.y = 2.4; up.visible = down.visible = false; cabin.add(up, down);
  const lift = { x, y, top, g, cabin, up, down, cabinY: 0, target: 0 };
  g.traverse(o => { o.userData.lift = lift; });
  lifts.push(lift);
});
const liftMoving = l => Math.abs(l.target - l.cabinY) > .001;
function callLift(l, h) {
  if (liftMoving(l) || Math.abs(l.cabinY - h) < .01) return;
  l.target = h; tones([523, 659], .08);
}
function updateLifts(dt) {
  lifts.forEach(l => {
    const d = l.target - l.cabinY;
    if (Math.abs(d) > .001) {
      l.cabinY += Math.sign(d) * Math.min(Math.abs(d), dt * 1.8);
      if (!liftMoving(l)) { l.cabinY = l.target; tones([1047, 1319], .12); }   // ding!
    }
    l.cabin.position.y = l.cabinY;
    l.up.visible = d > .001; l.down.visible = d < -.001;
  });
}

// Fountain with animated water drops (swapped for a Christmas tree at Christmas)
const drops = [];
const fountain = new THREE.Group();
{
  const g = fountain;
  g.position.set(WX(FOUNTAIN.x + .5), .08, WZ(FOUNTAIN.y + .5));
  const stone = mat('#dfe5ee');
  const ring = (r, h, y, m) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), m); c.position.y = y; c.castShadow = c.receiveShadow = true; g.add(c); };
  ring(.75, .3, .15, stone);
  ring(.62, .05, .31, mat('#7fd0f2'));
  ring(.12, .8, .7, stone);
  ring(.32, .1, 1.1, stone);
  const dropGeo = new THREE.SphereGeometry(.05, 6, 6), dropMat = mat('#bfeaff');
  for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(dropGeo, dropMat); g.add(d); drops.push(d); }
  island.add(g);
}

// ── Buildings: each style has its own roof and decorations ──
const clockHands = [], spinners = [], smokePuffs = [];
const smokeMat = new THREE.MeshStandardMaterial({ color: '#eeeeee', roughness: 1, transparent: true, opacity: .7 }), PUFF = new THREE.IcosahedronGeometry(.6, 1);
function addSmoke(g, x, y, z) {
  for (let k = 0; k < 3; k++) smokePuffs.push({ m: part(g, PUFF, smokeMat, x, y, z, false), x, y, z, ph: k / 3 });
}
// Christmas fairy lights: one instanced mesh with every bulb; the colours twinkle
const bulbSpots = [];
function lightString(g, y, w = 2.9, d = 1.9) {
  const corners = [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];
  corners.forEach(([x1, z1], i) => {
    const [x2, z2] = corners[(i + 1) % 4], n = Math.round(Math.hypot(x2 - x1, z2 - z1) / .34);
    for (let k = 0; k < n; k++) bulbSpots.push(new THREE.Vector3(x1 + (x2 - x1) * k / n, y + .05, z1 + (z2 - z1) * k / n).add(g.position));
  });
}

// v3.24 neon city: every place is a city building (neon-look.js F.house) — its own BODY and its own ROOF (the user's
// rule since v3.21.1), wall / trim colours like toy-brick city sets, a neon colour and a short name on its sign.
const HOUSE_STYLE_NEON = {
  satit:    { body: 'stack',      roof: 'billboard', wall: '#2f5fd0', trim: '#e8742a', neon: '#8cff3f', sign: 'EXAM SCHOOL' },
  library:  { body: 'drum',       roof: 'dome',      wall: '#6a3fb8', trim: '#3c4150', neon: '#a05cff', sign: 'BOOKS' },
  sara:     { body: 'capsule',    roof: 'garden',    wall: '#ff8ad8', trim: '#e8ecf2', neon: '#ff3fb4', sign: 'VOWELS' },
  chinese:  { body: 'plates',     roof: 'beacon',    wall: '#c9433a', trim: '#f2c230', neon: '#ff3b4f', sign: 'NI HAO' },
  gravity:  { body: 'needle',     roof: 'spike',     wall: '#3f8cff', trim: '#e8ecf2', neon: '#2ff3ff', sign: 'ROCKET' },
  clock:    { body: 'clocktower', roof: 'mast',      wall: '#1fa3a8', trim: '#3c4150', neon: '#2ff3ff', sign: 'TIME' },
  math:     { body: 'containers', roof: 'crane',     wall: '#e8742a', trim: '#2f5fd0', neon: '#ffe14a', sign: '1 2 3' },
  talk:     { body: 'kiosk',      roof: 'canopy',    wall: '#9bd13a', trim: '#ff3fb4', neon: '#ff3fb4', sign: 'TALK BAR' },
  coins:    { body: 'vault',      roof: 'helipad',   wall: '#3c4150', trim: '#d8b24a', neon: '#ffe14a', sign: 'BANK' },
  shop:     { body: 'minimart',   roof: 'acunits',   wall: '#e8ecf2', trim: '#ff3b4f', neon: '#ff8a2a', sign: '24/7 MART' },
  farm:     { body: 'vfarm',      roof: 'solar',     wall: '#e8ecf2', trim: '#4fd18a', neon: '#8cff3f', sign: 'GROW' },
  robot:    { body: 'workshop',   roof: 'pipework',  wall: '#5d6371', trim: '#ffd23f', neon: '#ff8a2a', sign: 'ROBO' },
  homework: { body: 'cubes',      roof: 'tankroof',  wall: '#f2c230', trim: '#2f5fd0', neon: '#3f8cff', sign: 'HOMEWORK' },
  reward:   { body: 'fort',       roof: 'orb',       wall: '#6a3fb8', trim: '#d8b24a', neon: '#ffe14a', sign: 'TREASURE' },
  art:      { body: 'studio',     roof: 'letters',   wall: '#ff6fa8', trim: '#2ff3ff', neon: '#ff3fb4', sign: 'ART' },
  electric: { body: 'coil',       roof: 'antennas',  wall: '#2a2d38', trim: '#f2c230', neon: '#ffe14a', sign: 'VOLT' },
  gears:    { body: 'stilts',     roof: 'fan',       wall: '#e8742a', trim: '#5d6371', neon: '#ff8a2a', sign: 'GEARS' },
  water:    { body: 'tank',       roof: 'deck',      wall: '#3f8cff', trim: '#e8ecf2', neon: '#2ff3ff', sign: 'H2O' },
  weather:  { body: 'striped',    roof: 'dish',      wall: '#1fa3a8', trim: '#3c4150', neon: '#2ff3ff', sign: 'SKY' },
  sound:    { body: 'stage',      roof: 'cage',      wall: '#2a2d38', trim: '#a05cff', neon: '#ff3fb4', sign: 'BEAT' },
  puzzle:   { body: 'twist',      roof: 'pyramid',   wall: '#a05cff', trim: '#9bd13a', neon: '#8cff3f', sign: 'PUZZLE' },
  body:     { body: 'clinic',     roof: 'holoring',  wall: '#e8ecf2', trim: '#ff3b4f', neon: '#ff3b4f', sign: 'BODY' },
  english:  { body: 'apartments', roof: 'tiers',     wall: '#2f5fd0', trim: '#e8ecf2', neon: '#2ff3ff', sign: 'ABC' },
  safety:   { body: 'eco',        roof: 'sails',     wall: '#4fd18a', trim: '#2a2d38', neon: '#8cff3f', sign: 'ECO' },
  coding:   { body: 'chip',       roof: 'arrows',    wall: '#1b2a3a', trim: '#2bb3a3', neon: '#7dff6a', sign: 'CODE' },
  lift:     { body: 'portal' },
};
// fantasy theme (v3.21.1): fantasy-look.js bodies + roofs
const HOUSE_STYLE_FANTASY = {
  satit:    { body: 'twostorey',  roof: 'gable',       roofC: '#3f6fae', extras: ['cupola'] },
  library:  { body: 'octagon',    roof: 'dome',        roofC: '#7a5cb8', extras: ['books'] },
  sara:     { body: 'round',      roof: 'mushroom',    roofC: '#d9533f', wall: '#f6e6cf' },
  chinese:  { body: 'pillared',   roof: 'tiered',      roofC: '#b8402f', extras: ['lanterns'] },
  gravity:  { body: 'tower',      roof: 'spire',       roofC: '#2f3f7a', wall: '#d8d4cc', extras: ['star'] },
  clock:    { body: 'sqtower',    roof: 'hip',         roofC: '#6d4fc0', extras: ['clock'] },
  math:     { body: 'brick',      roof: 'saltbox',     roofC: '#e0873a', wall: '#b5654a', extras: ['chimney'] },
  talk:     { body: 'open',       roof: 'canopy',      roofC: '#4f9a6a' },
  coins:    { body: 'stone',      roof: 'mansard',     roofC: '#c9932a' },
  shop:     { body: 'timber',     roof: 'jerkin',       roofC: '#3f6b5a', wall: '#f1e4c6', extras: ['awning'] },
  farm:     { body: 'planks',     roof: 'gambrel',     roofC: '#5b4636', wall: '#9b4a32', extras: ['barndoor', 'hay'] },
  robot:    { body: 'workshop',      roof: 'sawtooth',    roofC: '#6b7585', wall: '#7a6a62', extras: ['gears'] },
  homework: { body: 'log',        roof: 'turf',        roofC: '#6c9f58' },
  reward:   { body: 'keep',      roof: 'crenel',      roofC: '#c9932a', wall: '#b8b0a2' },
  art:      { body: 'lshape',     roof: 'garden',         roofC: '#3f8f8a', wall: '#f2c9c9', extras: ['bigwindow'] },
  electric: { body: 'mill',       roof: 'cone',        roofC: '#a8503a', extras: ['sails'] },
  gears:    { body: 'stilts',     roof: 'steep',       roofC: '#d6a243', wall: '#8a6142', extras: ['wheel'] },
  water:    { body: 'barrel',      roof: 'thatchround', roofC: '#d6a243', wall: '#9c7a55', extras: ['well'] },
  weather:  { body: 'striped',      roof: 'onion',       roofC: '#3f8fa8', wall: '#a39d92', extras: ['vane'] },
  sound:    { body: 'openround',  roof: 'bell',        roofC: '#c46a8a' },
  puzzle:   { body: 'crooked',    roof: 'witch',       roofC: '#6a4fa8', wall: '#cdb8e0' },
  body:     { body: 'townhouse',  roof: 'vault',       roofC: '#c9533f', wall: '#f6dcd2', extras: ['flowers'] },
  english:  { body: 'balcony',  roof: 'twin',       roofC: '#2f5d8a', wall: '#dfe6ee', extras: ['chimney'] },
  safety:   { body: 'stoneround', roof: 'leafcone',    roofC: '#4f8a4f', extras: ['sprouts'] },
  coding:   { body: 'checker',    roof: 'stepped',     roofC: '#3f8f8a', wall: '#efe1c2', extras: ['arrowpost'] },
  riddle:   { body: 'quiz',       roof: 'jester',      roofC: '#8c6bd6', wall: '#f6efe0', extras: ['bubbles'] },
  lift:     { body: 'portal' },
};
// v3.33 meadow theme: the storybook houses (each its own body + roof) repainted for a sunny meadow — cream and white walls,
// roofs in leaf green, teal, poppy red, mustard and plum (no two neighbours alike)
const MEADOW_ROOF = { satit: '#2f8f7a', library: '#7a4f8a', sara: '#e8503a', chinese: '#d9533f', gravity: '#1d6f78', clock: '#5a8f3a',
  math: '#e89a2a', talk: '#4fa05a', coins: '#d9a72a', shop: '#2f8f7a', farm: '#c9452f', robot: '#5a6f6a', homework: '#7fb848',
  reward: '#e0a92a', art: '#e86a5a', electric: '#d9533f', gears: '#e8b43a', water: '#2fae96', weather: '#3f8f8a', sound: '#b4507a',
  puzzle: '#6a4f9a', body: '#e8603c', english: '#2f6f8a', safety: '#5fa04f', coding: '#1d7f78', riddle: '#8c6bd6' };
const MEADOW_WALL = ['#fbf6e6', '#f6efd9', '#fffaf0', '#f2ead2'];
const HOUSE_STYLE_MEADOW = Object.fromEntries(Object.entries(HOUSE_STYLE_FANTASY).map(([id, st], i) => [id, id === 'lift' ? st
  : { ...st, roofC: MEADOW_ROOF[id] || st.roofC, wall: ['brick', 'stone', 'log', 'planks', 'keep', 'stoneround', 'workshop', 'barrel'].includes(st.body) ? st.wall : MEADOW_WALL[i % MEADOW_WALL.length] }]));
const HOUSE_STYLE = NEON ? HOUSE_STYLE_NEON : MEADOW ? HOUSE_STYLE_MEADOW : HOUSE_STYLE_FANTASY;
function houseStyle(p) { return HOUSE_STYLE[p.id] || (NEON ? { body: 'stack', roof: 'acunits' } : { body: 'timber', roof: 'gable' }); }
const buildingGroups = [];
function makeBuilding(p) {
  const g = new THREE.Group();
  g.position.set(WX(p.x + 1.5), FLOOR_Y[p.level], WZ(p.y + 1));
  const { top, eave, keep, hands } = fl.house(g, p, Object.assign({ seed: p.x * 31 + p.y * 7, glass: winMat, lamp: lampMat }, houseStyle(p)));
  if (hands) clockHands.push(hands);
  (g.userData.spin || []).forEach(s => spinners.push(s));
  lightString(g, eave);
  // an invisible box to tap on (the walls get baked together with every other house below)
  const hit = new THREE.Mesh(new THREE.BoxGeometry(3, top, 2), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = top / 2; g.add(hit); keep.push(hit);
  g.userData.keep = keep;
  // floating sign + name
  p.signY = g.position.y + top + .6;
  const sign = emojiSprite(p.emoji, p.roof, 1.05); sign.position.set(0, top + .6, 0); g.add(sign);
  const label = labelSprite(p.th, small ? .8 : .62); label.position.set(0, top + 1.5, 0); g.add(label);

  g.traverse(o => { o.userData.place = p; });
  Object.assign(g.userData, { sign, label, signBase: top + .6 });
  island.add(g);
  buildingGroups.push(g);
}
SPOTS.forEach(makeBuilding);
// Bake all the houses' still parts together: one mesh per material for the whole town (few draw calls on phones)
{
  const town = new THREE.Group(), keep = new Set();
  island.add(town);
  buildingGroups.forEach(g => { town.add(g); g.userData.keep.forEach(o => keep.add(o)); });
  look.bake(town, keep);
}

// ── Street props ──
{
  const propGroup = new THREE.Group(); island.add(propGroup);
  props.forEach((q, i) => {
    const m = fl.prop(q.kind, i + 1);
    m.position.set(WX(q.x + .5), FLOOR_Y[lvl[q.y][q.x]], WZ(q.y + .5)); m.rotation.y = q.face;
    propGroup.add(m);
  });
  look.bake(propGroup);
  // (v3.23: the power poles and wires are gone since v3.21 — their code and diorama-look.js are no longer loaded)
}
// A tuk-tuk drives along the road round the rim of the ground floor, there and back
const tuk = { m: fl.cart(), u: 0, dir: 1 };   // v3.21: a pony cart (was a tuk-tuk)
const RING = new THREE.CurvePath();
{
  const pts = [[.5, .5], [.5, MAP_H - .5], [MAP_W - .5, MAP_H - .5], [MAP_W - .5, .5], [1.6, .5]].map(([x, y]) => new THREE.Vector3(WX(x), 0, WZ(y)));
  for (let i = 0; i < 4; i++) RING.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  island.add(tuk.m);
}
// ── v3.5 Sky train: a monorail on tall pillars round the rim of the island, 4 stations with glass lifts ──
// colours per theme — neon: concrete beam with a pink neon strip, steel pillars, white cars with pink + cyan trim ·
// fantasy (v3.21): a wooden sky tram on stone pillars, cream cars with green + gold trim
const ST = NEON ? { beam: '#6f7484', strip: fl.neonMat('#ff3fb4'), side: '#2f5fd0', pillar: '#5d6371', cap: '#3c4150', teal: '#2f5fd0', deck: '#6f7484', gold: '#2ff3ff', roofLine: fl.neonMat('#2ff3ff'), dark: '#2a2d38', floor: '#30333f', white: '#e8ecf2', trim: '#ff3fb4', bump: .3 }
  : { beam: '#8a6142', strip: mat('#5b4130'), side: '#3f6b5a', pillar: '#a39d92', cap: '#8e8b84', teal: '#3f6b5a', deck: '#c4b08a', gold: '#d6a243', roofLine: kit.shiny('#d6a243'), dark: '#5b4130', floor: '#4a3a2e', white: '#efe1c2', trim: '#3f6b5a', bump: .5 };
// v3.9: level all the way round (the terraces start well inside the rim)
const trackH = () => 5.4;   // v3.9: the rim is all ground now, so the track stays level
const BEAM_TOP = .23, CAR_FLOOR = .42, CAR_LEN = 3, CAR_GAP = 3.25;
const TRACK = (() => {
  const a = -.1, R = 3, x0 = a, x1 = MAP_W - a, y0 = a, y1 = MAP_H - a, pts = [];
  const corner = (cx, cy, a0) => { for (let k = 0; k <= 6; k++) { const t = a0 + k / 6 * Math.PI / 2; pts.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R]); } };
  const line = (ax, ay, bx, by) => { const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 2)); for (let k = 1; k < n; k++) pts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); };
  corner(x0 + R, y0 + R, Math.PI); line(x0 + R, y0, x1 - R, y0);
  corner(x1 - R, y0 + R, -Math.PI / 2); line(x1, y0 + R, x1, y1 - R);
  corner(x1 - R, y1 - R, 0); line(x1 - R, y1, x0 + R, y1);
  corner(x0 + R, y1 - R, Math.PI / 2); line(x0, y1 - R, x0, y0 + R);
  return new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(WX(x), trackH(y), WZ(y))), true, 'centripetal');
})();
const TRACK_LEN = TRACK.getLength();
const trackPt = s => TRACK.getPointAt((((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN) / TRACK_LEN);
const trackTan = s => TRACK.getTangentAt((((s % TRACK_LEN) + TRACK_LEN) % TRACK_LEN) / TRACK_LEN);
{
  // the guideway: short straight pieces of one instanced beam, with a pale running strip on top
  const N = Math.round(TRACK_LEN / .5), beam = new THREE.InstancedMesh(UNIT, kit.surface('stone', ST.beam, [1, .3], { bump: ST.bump }), N);
  const strip = new THREE.InstancedMesh(UNIT, ST.strip, N), side = new THREE.InstancedMesh(UNIT, mat(ST.side), N * 2);
  const p = new THREE.Vector3(), q = new THREE.Vector3(), off = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    TRACK.getPointAt(i / N, p); TRACK.getPointAt((i + 1) / N, q);
    const len = p.distanceTo(q) + .03;
    dummy.position.copy(p).add(q).multiplyScalar(.5); dummy.lookAt(q);
    dummy.scale.set(.74, .4, len); dummy.updateMatrix(); beam.setMatrixAt(i, dummy.matrix);
    dummy.position.y += .21; dummy.scale.set(.5, .04, len); dummy.updateMatrix(); strip.setMatrixAt(i, dummy.matrix);
    dummy.position.y -= .3;
    [-1, 1].forEach((sd, k) => {
      off.set(sd * .375, 0, 0).applyQuaternion(dummy.quaternion);
      dummy.position.add(off); dummy.scale.set(.03, .07, len); dummy.updateMatrix(); side.setMatrixAt(i * 2 + k, dummy.matrix); dummy.position.sub(off);
    });
  }
  dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
  beam.castShadow = beam.receiveShadow = true;
  island.add(beam, strip, side);
  // pillars on the straight runs (just outside the edge, so the tuk-tuk road stays clear), standing on the rock's rim
  const spots = [];
  for (let s = 0; s < TRACK_LEN; s += 5.2) {
    TRACK.getPointAt(s / TRACK_LEN, p);
    const tx = p.x + MAP_W / 2, ty = p.z + MAP_H / 2;
    if (tx > .5 && tx < MAP_W - .5 && ty > .5 && ty < MAP_H - .5) continue;   // a rounded corner over the island
    if (Math.min(Math.abs(tx), Math.abs(tx - MAP_W), Math.abs(ty), Math.abs(ty - MAP_H)) > .4) continue;
    spots.push(p.clone());
  }
  const col1 = new THREE.InstancedMesh(new THREE.CylinderGeometry(.14, .18, 1, 10), kit.surface('stone', ST.pillar, [1, 1], { bump: ST.bump }), spots.length);
  const cap = new THREE.InstancedMesh(UNIT, kit.surface('stone', ST.cap, [1, .3]), spots.length);
  spots.forEach((v, i) => {
    const bot = -.85, top = v.y - .2;
    dummy.position.set(v.x, (bot + top) / 2, v.z); dummy.scale.set(1, top - bot, 1); dummy.updateMatrix(); col1.setMatrixAt(i, dummy.matrix);
    dummy.position.y = top - .05; dummy.scale.set(.6, .18, .6); dummy.updateMatrix(); cap.setMatrixAt(i, dummy.matrix);
  });
  dummy.scale.set(1, 1, 1);
  col1.castShadow = cap.castShadow = true;
  island.add(col1, cap);
}
// Stations: a platform beside the track with a canopy, a glass lift from the ground, and a sign
const stationGroups = [];
STATIONS.forEach(st => {
  const [tx, ty] = st.tower, [ox, oy] = st.out;
  // where the track passes the tower: search the curve for the closest point
  const want = new THREE.Vector3(WX(tx + .5 + ox * 2), 0, WZ(ty + .5 + oy * 2)), p = new THREE.Vector3();
  let best = 0, bd = 1e9;
  for (let i = 0; i < 4000; i++) { TRACK.getPointAt(i / 4000, p); const d = Math.hypot(p.x - want.x, p.z - want.z); if (d < bd) { bd = d; best = i / 4000; } }
  st.s = best * TRACK_LEN;
  TRACK.getPointAt(best, p);
  st.pTop = p.y + BEAM_TOP + CAR_FLOOR;                       // platform floor = the train's floor
  st.floor = FLOOR_Y[st.level];
  const inX = -ox, inZ = -oy;                                  // pointing from the track into the island
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z); g.rotation.y = Math.atan2(-inZ, inX); island.add(g);
  const towerX = Math.hypot(WX(tx + .5) - p.x, WZ(ty + .5) - p.z);   // tower centre, measured inward from the track
  st.g = g; st.towerX = towerX;
  const P = st.pTop, teal = ST.teal;
  // platform slab with a yellow edge line
  const pw = towerX + .5 - .72;
  box(g, pw, .22, 4.6, kit.surface('stone', ST.deck, [2, 1]), .72 + pw / 2, P - .11, 0);
  box(g, .1, .015, 4.6, ST.gold, .8, P + .005, 0, false);
  box(g, pw, .12, 4.6, teal, .72 + pw / 2, P - .28, 0, false);
  // glass back wall (the lift opening is in the middle) and a canopy over the platform and the train
  [-1, 1].forEach(sd => part(g, UNIT, glassMat, towerX + .48, P + .55, sd * 1.55, false).scale.set(.04, 1.1, 1.5));
  [-2.15, 2.15].forEach(z => box(g, .1, 2.5, .1, teal, towerX + .42, P + 1.25, z));
  box(g, towerX + 1.6, .14, 5, kit.shiny(teal), (towerX - .9) / 2 + .1, P + 2.55, 0);
  box(g, towerX + 1.7, .05, 5.1, ST.roofLine, (towerX - .9) / 2 + .1, P + 2.46, 0, false);
  part(g, UNIT, cabinLightMat, towerX * .5, P + 2.48, 0, false).scale.set(.18, .03, 3.6);
  // the glass lift shaft from the ground (tower tile) up to the platform
  const H = P - st.floor;
  [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]].forEach(([dx, dz]) => box(g, .08, H, .08, ST.gold, towerX + dx, st.floor + H / 2, dz));
  [-.47, .47].forEach(dz => part(g, UNIT, glassMat, towerX, st.floor + H / 2, dz, false).scale.set(.9, H, .04));
  part(g, UNIT, glassMat, towerX - .47, st.floor + (H - 1.1) / 2, 0, false).scale.set(.04, H - 1.1, .9);
  const cabin = new THREE.Group(); cabin.position.set(towerX, st.floor, 0); g.add(cabin);
  box(cabin, .86, .08, .86, ST.dark, 0, .04, 0);
  part(cabin, UNIT, cabinLightMat, 0, 1.9, 0, false).scale.set(.5, .04, .5);
  box(cabin, .86, .06, .86, ST.dark, 0, 1.95, 0, false);
  st.cabin = cabin; st.cabinY = 0;
  // sign + name above the canopy, a ring at the door
  const sign = emojiSprite('🚝', teal, 1.0); sign.position.set(towerX * .5, P + 3.35, 0); g.add(sign);
  const label = labelSprite(st.th, small ? .8 : .62); label.position.set(towerX * .5, P + 4.15, 0); g.add(label);
  st.signY = P + 3.35;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.36, .06, 8, 28), new THREE.MeshBasicMaterial({ color: teal }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(towerX + 1, st.floor + .1, 0); g.add(ring);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.2, H + 3, 1.2), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(towerX, st.floor + (H + 3) / 2, 0); g.add(hit);
  g.traverse(o => { o.userData.place = st; if (o.isMesh && o !== hit && o !== ring) o.castShadow = true; });
  look.bake(g, new Set([cabin, sign, label, ring, hit]));
  Object.assign(g.userData, { ring, sign });
  stationGroups.push(g);
  // handy points (island coords): the door, the tower bottom / top, where you wait on the platform
  const at = (x, y) => new THREE.Vector3(x, y, 0).applyMatrix4(g.matrix);
  g.updateMatrix();
  st.pts = { door: new THREE.Vector3(WX(st.door.x + .5), FLOOR_Y[lvl[st.door.y][st.door.x]], WZ(st.door.y + .5)),
    low: at(towerX, st.floor), high: at(towerX, P), wait: at(towerX - .55, P) };
});
STATIONS.sort((a, b) => a.s - b.s);
STATIONS.forEach(st => { st.stop = (st.s + CAR_GAP) % TRACK_LEN; });   // the middle car stops at the platform

// The train: 3 white cars with a yellow + teal stripe (the "Summer Line"); the middle one is where Summer rides
const trainCars = [];
{
  const W = 1.3, L = CAR_LEN, white = kit.shiny(ST.white), teal = ST.trim, yel = ST.gold;
  const nameMat = textMat('SUMMER LINE', teal);
  const nose = (g, dir) => {
    const z = dir * L / 2;
    part(g, kit.roundGeo(W, .95, .8, .3), kit.shiny(yel), 0, CAR_FLOOR + .38, z + dir * .2);
    part(g, kit.roundGeo(W - .1, .7, .5, .22), kit.shiny(yel), 0, CAR_FLOOR + 1.05, z + dir * .02).rotation.x = -dir * .35;
    part(g, UNIT, new THREE.MeshStandardMaterial({ color: '#1d2a36', roughness: .1, metalness: .4 }), 0, CAR_FLOOR + 1.12, z + dir * .28, false).scale.set(W - .3, .42, .05);
    [-.38, .38].forEach(x => part(g, UNIT, lampMat, x, CAR_FLOOR + .45, z + dir * .61, false).scale.set(.24, .12, .04));
  };
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = BEAM_TOP;
    box(body, .9, .55, L * .8, ST.dark, 0, -.12, 0);                     // the bogie hugging the beam
    box(body, W, .12, L, ST.floor, 0, CAR_FLOOR - .06, 0);
    [-1, 1].forEach(sd => {
      box(body, .06, .62, L, white, sd * (W / 2 - .03), CAR_FLOOR + .25, 0);
      box(body, .065, .1, L, kit.shiny(yel), sd * (W / 2 - .02), CAR_FLOOR + .5, 0, false);
      box(body, .065, .06, L, kit.shiny(teal), sd * (W / 2 - .02), CAR_FLOOR + .38, 0, false);
      part(body, UNIT, glassMat, sd * (W / 2 - .03), CAR_FLOOR + .95, 0, false).scale.set(.04, .75, L - .1);
      [-1.2, -.42, .42, 1.2].forEach(z => box(body, .07, .76, .07, white, sd * (W / 2 - .03), CAR_FLOOR + .95, z, false));
      const nm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .28), nameMat);
      nm.position.set(sd * (W / 2 + .005), CAR_FLOOR + .2, 0); nm.rotation.y = sd * Math.PI / 2; body.add(nm);
    });
    // a see-through roof (a panorama car), so you can watch Summer ride from above
    [-1, 1].forEach(sd => box(body, .18, .2, L, white, sd * (W / 2 - .09), CAR_FLOOR + 1.42, 0));
    [-1.2, 0, 1.2].forEach(z => box(body, W, .12, .14, white, 0, CAR_FLOOR + 1.46, z, false));
    part(body, UNIT, glassMat, 0, CAR_FLOOR + 1.46, 0, false).scale.set(W - .3, .04, L);
    [-1, 1].forEach(dir => {
      if ((i === 0 && dir === 1) || (i === 2 && dir === -1)) nose(body, dir);
      else box(body, W - .1, 1.5, .06, white, 0, CAR_FLOOR + .72, dir * (L / 2 - .03));
    });
    g.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
    island.add(g); trainCars.push(g);
  }
}
const train = { s: STATIONS[0].stop, v: 0, next: 1, dwell: 2, hold: false, at: 0, vmax: 4.5, acc: 2.2 };
const ahead = t => ((t - train.s) % TRACK_LEN + TRACK_LEN) % TRACK_LEN;
const tp = new THREE.Vector3(), tt = new THREE.Vector3();
function placeTrain() {
  trainCars.forEach((g, i) => {
    const s = train.s - i * CAR_GAP;
    tp.copy(trackPt(s)); tt.copy(trackTan(s));
    g.position.copy(tp); g.lookAt(tp.x + tt.x, tp.y + tt.y, tp.z + tt.z);
  });
}
// Send the train to station i (fast when it's fetching Summer or carrying him)
function trainTo(i, vmax, acc) {
  if (train.at === i && train.v === 0) { train.hold = true; return; }
  Object.assign(train, { next: i, vmax, acc, dwell: 0, hold: false });
}
function updateTrain(dt) {
  if (train.hold || train.dwell > 0) { train.dwell -= dt; return; }
  const st = STATIONS[train.next], d = ahead(st.stop);
  const want = Math.min(train.vmax, Math.sqrt(2 * train.acc * d) + .08);
  train.v = train.v < want ? Math.min(want, train.v + train.acc * dt) : want;
  const step = Math.min(d, train.v * dt);
  train.s = (train.s + step) % TRACK_LEN; train.at = -1;
  if (d - step < .003) {
    train.s = st.stop; train.v = 0; train.at = train.next; train.dwell = 2.5;
    train.next = (train.next + 1) % STATIONS.length; Object.assign(train, { vmax: 4.5, acc: 2.2 });
    if (Math.hypot(trainCars[1].position.x - camera.position.x, trainCars[1].position.z - camera.position.z) < 40) tones([784, 659], .12);   // ding-dong
  }
  placeTrain();
}
placeTrain();

// A ride: walk into the station lift, up, wait for the train, ride round the island, and down again at the other end
let trip = null;
const v3a = new THREE.Vector3();
function rideTrain(from, to) {
  if (trip || from === to) return;
  closeCard();
  player.route = []; targetMarker.visible = false;
  trip = { from, to, stage: '', a: new THREE.Vector3(), b: new THREE.Vector3(), t: 0, dur: 1, walk: true };
  tripStep('in', from.pts.low, .7, true);
  sayFor(player, `ไป${to.th} 🚝`, 2500); speak(`นั่งรถไฟฟ้า ไป${to.th}`); tones([659, 880], .08);
}
function tripStep(stage, to, dur, walk) {
  Object.assign(trip, { stage, t: 0, dur, walk });
  trip.a.copy(summer.g.position); trip.b.copy(to);
}
const carSpot = () => trainCars[1].localToWorld(v3a.set(0, BEAM_TOP + CAR_FLOOR, 0));
function updateTrip(dt, time) {
  const T = trip, from = T.from, to = T.to;
  T.t += dt;
  const k = Math.min(1, T.t / T.dur), e = k * k * (3 - 2 * k);
  const done = k >= 1;
  if (T.stage === 'wait') {
    summer.g.position.copy(from.pts.wait);
    if (train.at === STATIONS.indexOf(from) && train.v === 0) { train.hold = true; tones([784, 659], .12); tripStep('board', carSpot(), .7, true); }
  } else if (T.stage === 'ride') {
    summer.g.position.copy(carSpot());
    if (train.at === STATIONS.indexOf(to) && train.v === 0) {
      train.hold = true;
      toast(`🚉 ถึง${to.th}แล้ว`); speak(`ถึง${to.th}แล้ว`); sayFor(player, 'ถึงแล้ว! 🎉', 2000);
      tripStep('off', to.pts.wait, .7, true);
    }
  } else {
    summer.g.position.lerpVectors(T.a, T.b, T.stage === 'up' || T.stage === 'down' ? e : k);
    if (T.stage === 'board') T.b.copy(carSpot());
    if (done) {
      if (T.stage === 'in') tripStep('up', from.pts.high, 1.6, false);
      else if (T.stage === 'up') { tripStep('out', from.pts.wait, .4, true); }
      else if (T.stage === 'out') { T.stage = 'wait'; trainTo(STATIONS.indexOf(from), 16, 6); }
      else if (T.stage === 'board') { T.stage = 'ride'; trainTo(STATIONS.indexOf(to), 9, 3); }
      else if (T.stage === 'off') { train.hold = false; train.dwell = 1.5; tripStep('toLift', to.pts.high, .4, true); }
      else if (T.stage === 'toLift') tripStep('down', to.pts.low, 1.6, false);
      else if (T.stage === 'down') tripStep('exit', to.pts.door, .7, true);
      else if (T.stage === 'exit') {
        player.x = to.door.x + .5; player.y = to.door.y + .5; player.idle = 0;
        trip = null; persist(); return;
      }
    }
  }
  // the lift cabin rides with Summer
  const st = T.stage === 'up' || T.stage === 'in' ? from : T.stage === 'down' || T.stage === 'toLift' ? to : null;
  if (st && (T.stage === 'up' || T.stage === 'down')) st.cabinY = summer.g.position.y - st.floor;
  // face where he walks; in the train and the lift he turns to the camera
  if (T.walk && (T.stage !== 'wait')) {
    const dx = T.b.x - T.a.x, dz = T.b.z - T.a.z;
    if (Math.hypot(dx, dz) > .05) player.yaw = lerpAngle(player.yaw, Math.atan2(dx, dz), Math.min(1, dt * 12));
  } else player.yaw = lerpAngle(player.yaw, yawToCamera(summer.g.position.x, summer.g.position.z), Math.min(1, dt * 4));
  summer.g.rotation.y = player.yaw;
  kit.poseSummer(summer, time, T.walk && T.stage !== 'wait' && T.stage !== 'ride' ? 'walk' : 'idle');
}
function updateStations(dt, time) {
  STATIONS.forEach((st, i) => {
    const busy = trip && ((trip.from === st && (trip.stage === 'up')) || (trip.to === st && trip.stage === 'down'));
    if (!busy) st.cabinY += (0 - st.cabinY) * Math.min(1, dt * 1.2);
    st.cabin.position.y = st.floor + st.cabinY;
    const u = st.g.userData;
    u.sign.position.y = st.signY + Math.sin(time * 2 + i) * .1;
    u.ring.scale.setScalar(1 + Math.sin(time * 4 + i) * .15);
  });
}

// ── v3.1 game cabinets (one per hunt spot): a chunky arcade cabinet in the game's colour, screen showing the game,
// a lit marquee, joystick + buttons, and the game's emoji floating high above so it can be spotted from afar
const cabGroups = [];
function makeCabinet(p) {
  const g = new THREE.Group();
  g.position.set(WX(p.x + .5), FLOOR_Y[p.level], WZ(p.y + .5)); g.rotation.y = p.face;
  const body = p.game.color, dark = shade(body, .55);
  box(g, .84, .08, .7, '#3b3330', 0, .04, -.04);                         // plinth
  box(g, .8, 1.55, .6, kit.shiny(body), 0, .85, -.06);                   // cabinet
  [-.42, .42].forEach(x => box(g, .05, 1.6, .64, kit.shiny(dark), x, .86, -.06));   // side panels
  box(g, .8, .16, .34, kit.shiny(dark), 0, .92, .34);                    // control deck
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .16, 8), mat('#2b2f36')); stick.position.set(-.18, 1.07, .36); g.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 10), kit.shiny('#e4574f')); knob.position.set(-.18, 1.16, .36); g.add(knob);
  ['#ffd23f', '#4aa8e8', '#4fb86a'].forEach((c, i) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .04, 12), kit.shiny(c)); b.position.set(.06 + i * .12, 1.02, .36); g.add(b); });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.64, .5), canvasMat(128, 100, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b2350'); gr.addColorStop(1, '#3a2470');
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1);
    c.font = '62px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.emoji, w / 2, h / 2 + 4);
  }));
  scr.material.emissive = new THREE.Color('#ffffff'); scr.material.emissiveMap = scr.material.map; scr.material.emissiveIntensity = .7;
  scr.position.set(0, 1.3, .25); scr.rotation.x = -.18; g.add(scr);
  const marquee = new THREE.Mesh(new THREE.BoxGeometry(.8, .24, .12), [mat(dark), mat(dark), mat(dark), mat(dark), textMat(p.en, body), mat(dark)]);
  marquee.material[4].emissive = new THREE.Color('#ffffff'); marquee.material[4].emissiveMap = marquee.material[4].map; marquee.material[4].emissiveIntensity = .5;
  marquee.position.set(0, 1.74, .2); g.add(marquee);
  const sign = emojiSprite(p.emoji, body, 1.0); sign.position.set(0, 2.55, 0); g.add(sign);
  const label = labelSprite(p.th, small ? .8 : .62); label.position.set(0, 3.35, 0); g.add(label);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.36, .06, 8, 28), new THREE.MeshBasicMaterial({ color: body }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(0, .1, 1); g.add(ring);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 2.2, 1), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.1; g.add(hit);
  g.traverse(o => { o.castShadow = o !== hit && o !== ring && !o.isSprite; });
  look.bake(g, new Set([sign, label, ring, hit, scr]));                 // few draw calls on phones
  g.traverse(o => { o.userData.place = p; });
  p.signY = g.position.y + 2.55;
  Object.assign(g.userData, { sign, ring });
  island.add(g); cabGroups.push(g);
}
CABS.forEach(makeCabinet);

// ── v3.1 game coins: big spinning gold tokens with a joystick on each face, bobbing over the path ──
// v3.23: a bit bigger, and they glow through the rainbow slowly so they are easy to spot
const coinMeshes = [];
let coinEdge = null, coinFace = null;
{
  const face = canvasMat(128, 128, (c, w) => {
    const gr = c.createRadialGradient(w * .4, w * .35, 4, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff3b0'); gr.addColorStop(.6, '#ffc93c'); gr.addColorStop(1, '#d99a12');
    c.fillStyle = gr; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill();
    c.lineWidth = 7; c.strokeStyle = '#b87a0a'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 12, 0, 7); c.stroke();
    c.font = '60px "Apple Color Emoji","Segoe UI Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🕹️', w / 2, w / 2 + 4);
  });
  face.emissive = new THREE.Color('#ffffff'); face.emissiveMap = face.map; face.emissiveIntensity = .35;
  const edge = kit.shiny('#e0a820').clone(); edge.emissive = new THREE.Color('#000000'); coinEdge = edge; coinFace = face;
  const geo = new THREE.CylinderGeometry(.55, .55, .1, 40); geo.rotateX(Math.PI / 2);
  hunt.coins.forEach((c, i) => {
    if (c.got) return;
    const m = new THREE.Mesh(geo, [edge, face, face]); m.castShadow = true;
    const y0 = FLOOR_Y[lvl[c.y][c.x]] + .85;
    m.position.set(WX(c.x + .5), y0, WZ(c.y + .5));
    const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(.36, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .18, depthWrite: false }));
    shadowDisc.rotation.x = -Math.PI / 2; shadowDisc.position.set(m.position.x, y0 - .81, m.position.z);
    island.add(m, shadowDisc);
    coinMeshes.push({ m, shadowDisc, c, y0, ph: i * 2.1 });
  });
}

// ── Festivals ──
// 🎄 Christmas tree (stands where the fountain is), with ornaments, gifts and a spiral of lights
const xmasTree = new THREE.Group();
{
  const g = xmasTree;
  g.position.copy(fountain.position);
  box(g, .35, .6, .35, '#7a5232', 0, .3, 0);
  [[1.25, 1.3, .95], [1.0, 1.2, 1.8], [.72, 1.05, 2.55], [.45, .9, 3.2]].forEach(([r, h, y], i) => cone(g, r, h, i % 2 ? '#2f7f48' : '#276f3e', 0, y, 0, 16));
  const topStar = emojiSprite('⭐', null, .9); topStar.position.y = 3.95; g.add(topStar);
  const balls = ['#e63946', '#ffd23f', '#3b82f6', '#ffffff', '#ff8fbf'];
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = .5 + i / 16 * 2.8, r = 1.2 * (1 - (y - .3) / 3.6) + .02;
    part(g, new THREE.SphereGeometry(.09, 12, 8), kit.shiny(balls[i % balls.length]), Math.cos(a) * r, y, Math.sin(a) * r, false);
  }
  for (let i = 0; i < 44; i++) {
    const t = i / 44, y = .45 + t * 3.0, r = 1.2 * (1 - t * .8) + .04, a = t * Math.PI * 9;
    bulbSpots.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).add(g.position));
  }
  [[.95, .45, '#e63946'], [-.9, .55, '#3b82f6'], [.1, -.95, '#ffd23f'], [-.6, -.75, '#22a55b'], [.75, -.6, '#8b5cf6']].forEach(([x, z, c]) => {
    box(g, .36, .3, .36, c, x, .15, z);
    box(g, .38, .31, .08, '#ffffff', x, .15, z, false);
    box(g, .14, .08, .14, '#ffffff', x, .34, z, false);
  });
  g.scale.setScalar(0); g.visible = false;
  island.add(g);
}
const BULB_COLORS = ['#ff4d4d', '#ffd23f', '#4dd2ff', '#7dff7a', '#ff8fe0'].map(c => new THREE.Color(c));
const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .11, .11), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbSpots.length);
bulbSpots.forEach((v, i) => { dummy.position.copy(v); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix); bulbs.setColorAt(i, BULB_COLORS[i % 5]); });
bulbs.visible = false;
island.add(bulbs);

// 🌕 Loy Krathong: little lotus boats with candles on the lake + paper lanterns floating up into the sky
const flameMat = new THREE.MeshBasicMaterial({ color: '#ffb347' });
const krathongs = [], skyLanterns = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group();
  cyl(g, .3, .12, '#5fb36a', 0, 0, 0, 10);
  cone(g, .25, .3, i % 2 ? '#ffb3c8' : '#fff0f5', 0, .2, 0, 8);
  box(g, .05, .16, .05, '#fffbe8', 0, .42, 0, false);
  part(g, UNIT, flameMat, 0, .55, 0, false).scale.set(.06, .1, .06);
  g.scale.setScalar(0); g.visible = false;
  island.add(g);
  krathongs.push({ g, a: i / 6 * Math.PI * 2, r: .3 + (i % 3) * .2, sp: .05 + i * .012 });
}
const paperMat = glowMat('#ffcf8a', '#ff9a3c');
for (let i = 0; i < 12; i++) {
  const g = new THREE.Group();
  part(g, UNIT, paperMat, 0, 0, 0, false).scale.set(.34, .44, .34);
  part(g, UNIT, flameMat, 0, -.26, 0, false).scale.set(.08, .08, .08);
  g.visible = false;
  island.add(g);
  skyLanterns.push({ g, t: i / 12, a: i * 2.1, r: 1 + (i % 4) * .8 });
}

// ── Summer: voxel boy in a yellow racing suit and helmet (model lives in world-kit.js) ──
const summer = kit.makeSummer();
island.add(summer.g);
// Extra outfits: umbrella (rain), red scarf (snow), Santa hat (Christmas)
const umbrella = new THREE.Group();
umbrella.position.set(.28, .71, .33);
summer.body.add(umbrella);
box(umbrella, .04, 1.25, .04, '#5a3b2a', 0, .62, 0, false);
box(umbrella, .12, .04, .04, '#5a3b2a', .05, 0, 0, false);
cone(umbrella, .85, .38, '#e63946', 0, 1.3, 0, 8);
for (let i = 0; i < 8; i++) {
  const a = (i + .5) / 8 * Math.PI * 2;
  box(umbrella, .22, .05, .05, i % 2 ? '#ffd23f' : '#ffffff', Math.cos(a) * .8, 1.12, Math.sin(a) * .8, false).rotation.y = -a + Math.PI / 2;
}
box(umbrella, .06, .12, .06, '#ffd23f', 0, 1.53, 0, false);
umbrella.scale.setScalar(0); umbrella.visible = false;
const scarf = new THREE.Group();
summer.body.add(scarf);
box(scarf, .5, .1, .36, '#e63946', 0, .87, 0, false);
box(scarf, .11, .26, .05, '#e63946', .12, .72, .17, false);
scarf.visible = false;
const santaHat = new THREE.Group();
summer.head.add(santaHat);
box(santaHat, .64, .1, .6, '#ffffff', 0, .31, 0, false);
cone(santaHat, .28, .5, '#e63946', 0, .6, 0).rotation.z = -.3;
box(santaHat, .13, .13, .13, '#ffffff', .13, .84, 0, false);
santaHat.visible = false;
summer.g.traverse(o => { o.userData.isSummer = true; });

// ── Critters (little voxel animals) ──
function makeCritter(kind) {
  const g = new THREE.Group();
  const parts = {
    dog:     [[.42, .26, .26, '#c68a4e', 0, .28, 0], [.26, .26, .24, '#c68a4e', 0, .42, .24], [.08, .14, .06, '#7a4f2a', -.1, .58, .22], [.08, .14, .06, '#7a4f2a', .1, .58, .22], [.07, .07, .05, '#2b2118', 0, .4, .37], [.06, .2, .06, '#c68a4e', 0, .38, -.25]],
    chicken: [[.28, .28, .3, '#ffffff', 0, .25, 0], [.08, .1, .12, '#e63946', 0, .45, .08], [.08, .06, .1, '#ff9f1c', 0, .3, .2]],
    sheep:   [[.5, .34, .36, '#f7f7f7', 0, .32, 0], [.2, .22, .2, '#2b2118', 0, .38, .26]],
    duck:    [[.3, .22, .34, '#ffd23f', 0, .14, 0], [.18, .18, .18, '#ffd23f', 0, .32, .12], [.1, .05, .12, '#ff9f1c', 0, .3, .26]],
    cat:     [[.36, .22, .22, '#f4a259', 0, .24, 0], [.24, .22, .22, '#f4a259', 0, .38, .2], [.07, .1, .06, '#f4a259', -.08, .53, .2], [.07, .1, .06, '#f4a259', .08, .53, .2], [.05, .24, .05, '#f4a259', 0, .38, -.2]],
  }[kind];
  parts.forEach(([w, h, d, c, x, y, z]) => box(g, w, h, d, c, x, y, z));
  if (kind !== 'duck') {
    const legColor = kind === 'sheep' ? '#2b2118' : kind === 'chicken' ? '#ff9f1c' : parts[0][3];
    [[-.1, -.08], [.1, -.08], [-.1, .08], [.1, .08]].slice(0, kind === 'chicken' ? 2 : 4)
      .forEach(([lx, lz]) => box(g, .06, .16, .06, legColor, lx, .08, lz));
  }
  return g;
}
const critters = [
  { kind: 'dog',     sound: 'โฮ่ง โฮ่ง!', home: { x: 28.5, y: 52.5 } },
  { kind: 'chicken', sound: 'กุ๊ก กุ๊ก!',  home: { x: 8.5, y: 46.5 } },
  { kind: 'sheep',   sound: 'แบ๊ะ แบ๊ะ!',  home: { x: 26.5, y: 47.5 } },
  { kind: 'duck',    sound: 'ก๊าบ ก๊าบ!',  home: { x: 15.8, y: 50.5 } },
  { kind: 'cat',     sound: 'เหมียว~',     home: { x: 30.5, y: 40.5 } },
].map(c => {
  const g = makeCritter(c.kind);
  island.add(g);
  const critter = { ...c, g, x: c.home.x, y: c.home.y, tx: c.home.x, ty: c.home.y, wait: rand() * 3, jump: 0, yaw: 0, say: null,
    level: lvl[Math.floor(c.home.y)][Math.floor(c.home.x)] };
  g.traverse(o => { o.userData.critter = critter; });
  return critter;
});
// Critters stay on their own floor (no wandering off a cliff); ducks may swim
function critterCanGo(c, px, py) {
  const x = Math.floor(px), y = Math.floor(py);
  if (!inMap(x, y) || lvl[y][x] !== c.level || isStair(x, y) || isLift(x, y)) return false;
  if (c.kind === 'duck' && grid[y][x] === T.WATER) return true;
  return !BLOCKING.has(grid[y][x]);
}

// ── Snowmen: pop up around town when it snows (tap one to say hi) ──
const snowmen = [];
const snowBall = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: .85 });
{
  const taken = new Set();
  const freeSpot = (x, y) => {
    for (let r = 0; r <= 2; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const nx = x + dx, ny = y + dy;
      if (inMap(nx, ny) && grid[ny][nx] === T.GRASS && !taken.has(ny * MAP_W + nx)) { taken.add(ny * MAP_W + nx); return [nx, ny]; }
    }
    return null;
  };
  const SPOTS = [[22, 22], [34, 22], [22, 32], [34, 32], [17, 12], [38, 12], [27, 3], [52, 28], [3, 30], [41, 42], [14, 41], [50, 10]];
  SPOTS.forEach(([sx, sy], i) => {
    const spot = freeSpot(sx, sy);
    if (!spot) return;
    const [x, y] = spot, g = new THREE.Group();
    g.position.set(WX(x + .5), FLOOR_Y[lvl[y][x]], WZ(y + .5));
    [[.38, .32], [.28, .82], [.21, 1.24]].forEach(([rad, yy]) => part(g, new THREE.SphereGeometry(rad, 18, 12), snowBall, 0, yy, 0));
    [-.08, .08].forEach(ex => box(g, .06, .06, .03, '#2b2118', ex, 1.3, .21, false));
    [.95, .8].forEach(by => box(g, .07, .07, .03, '#2b2118', 0, by, .27, false));
    cone(g, .05, .26, '#ff8a1c', 0, 1.22, .32, 6).rotation.x = Math.PI / 2;
    box(g, .56, .09, .56, i % 2 ? '#3b82f6' : '#e63946', 0, 1.06, 0, false);
    box(g, .46, .05, .46, '#2b2118', 0, 1.46, 0);
    box(g, .3, .3, .3, '#2b2118', 0, 1.62, 0);
    [-1, 1].forEach(s => { box(g, .45, .05, .05, '#7a5232', s * .45, .95, 0, false).rotation.z = s * .5; });
    g.scale.setScalar(0); g.visible = false;
    island.add(g);
    const sm = { g, x: x + .5, y: y + .5, say: null, jump: 0 };
    g.traverse(o => { o.userData.snowman = sm; });
    snowmen.push(sm);
  });
}

// ── Sky: stars, sun + moon, floating pastel cubes, voxel clouds, rain, snow ──
const stars = (() => {
  const r = mulberry32(7), pos = [];
  for (let i = 0; i < 500; i++) {
    const a = r() * Math.PI * 2, up = .15 + r() * .85, d = 110;
    pos.push(Math.cos(a) * Math.sqrt(1 - up * up) * d, up * d, Math.sin(a) * Math.sqrt(1 - up * up) * d);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 1.3, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(pts);
  return pts;
})();
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff1a8', fog: false, transparent: true }));
const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshBasicMaterial({ color: '#f4f1ff', fog: false, transparent: true }));
scene.add(sunDisc, moonDisc);

const floaters = [];
{
  // soft clouds circle above the little town (the background stays clean, like a model on a table)
  for (let i = 0; i < 8; i++) {
    const cloud = look.cloud(i + 1);
    // v3.22: further out and higher (they used to drift right in front of the camera); each has its own material so it can fade
    const cm = look.cloudMat.clone(); cm.transparent = true; cloud.traverse(o => { if (o.isMesh) o.material = cm; });
    cloud.userData = { a: i / 8 * Math.PI * 2, dist: 50 + (i % 3) * 8, y: 19 + (i % 2) * 5, s: 1.1 + (i % 3) * .3, mat: cm };
    scene.add(cloud);
    floaters.push({ cloud });
  }
}
// Rain = short falling lines, snow = little white squares; both fill a box over the island
const AREA = { w: 46, d: 40, h: 26 };
const RAIN_N = small ? 600 : 1000, SNOW_N = small ? 500 : 900;
const rainPos = new Float32Array(RAIN_N * 6), snowPos = new Float32Array(SNOW_N * 3);
{
  const r = mulberry32(5);
  for (let i = 0; i < RAIN_N; i++) {
    const x = (r() - .5) * AREA.w, y = r() * AREA.h, z = (r() - .5) * AREA.d;
    rainPos.set([x, y, z, x + .06, y + .7, z], i * 6);
  }
  for (let i = 0; i < SNOW_N; i++) snowPos.set([(r() - .5) * AREA.w, r() * AREA.h, (r() - .5) * AREA.d], i * 3);
}
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#d6ecff', transparent: true, opacity: 0 }));
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowfall = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: .22, transparent: true, opacity: 0 }));
rain.frustumCulled = snowfall.frustumCulled = false;
rain.visible = snowfall.visible = false;
scene.add(rain, snowfall);

// ── Sound: Thai speech + little tones ──
const soundBtn = document.getElementById('soundBtn');
function refreshSoundBtn() { soundBtn.textContent = save.sound ? '🔊' : '🔇'; }
refreshSoundBtn();
soundBtn.onclick = () => { save.sound = !save.sound; refreshSoundBtn(); persist(); };
const { speak, tones } = kit;

// ── Toast ──
const toastEl = document.getElementById('toast');
let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// Confetti cubes (cabinet found, tapping Summer)
const confetti = [];
function burst(x, y, z, colors = ['#ffd23f', '#ff8fbf', '#9fe8da', '#ffffff']) {
  for (let i = 0; i < 18; i++) {
    const m = box(scene, .14, .14, .14, colors[i % colors.length], x, y, z, false);
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 2;
    confetti.push({ m, vx: Math.cos(a) * sp, vy: 4 + Math.random() * 3, vz: Math.sin(a) * sp, life: 1.4 });
  }
}

// ── Player ──
const player = { x: SPAWN.x, y: SPAWN.y, yaw: 0, moving: false, route: [], say: null, idle: 0 };
if (save.pos && !blockedAt(save.pos.x, save.pos.y)) { player.x = save.pos.x; player.y = save.pos.y; }
const sayFor = (who, text, ms = 1800) => { who.say = { text, until: performance.now() + ms }; };

function visit(place) {
  if (place.cab) {
    if (!hunt.found.includes(place.game.id)) {
      hunt.found.push(place.game.id); saveHunt(); refreshHunt();
      burst(WX(player.x), groundY(player.x, player.y) + 1.5, WZ(player.y), [place.game.color, '#ffd23f', '#ffffff']); tones([523, 784, 1047]);
      sayFor(player, 'เจอตู้เกมแล้ว! 🕹️', 2200);
      toast(`🕹️ เจอตู้เกม ${hunt.found.length}/3`);
    } else sayFor(player, 'เล่นเกมกัน!');
    return;
  }
  if (place.station) { sayFor(player, 'นั่งรถไฟฟ้ากัน! 🚝'); return; }
  if (place.gate) { sayFor(player, arcadeOpen() ? 'ลิฟต์เปิดแล้ว ไปอาเขตกัน!' : 'เก็บเหรียญเกมก่อนนะ 🪙'); return; }
  sayFor(player, 'ไปเล่นกัน!');
}

// ── Info card with dotted line to the building ──
const card = document.getElementById('card'), cGo = document.getElementById('cGo');
let currentPlace = null;
const cGoText = cGo.textContent;
const cTrain = document.getElementById('cTrain');
function openCard(place) {
  currentPlace = place;
  card.classList.toggle('station', !!place.station);
  if (place.station) {
    cTrain.innerHTML = '';
    STATIONS.filter(s => s !== place).forEach(s => {
      const b = document.createElement('button');
      b.className = 'btn'; b.textContent = `🚝 ${s.emoji} ${s.th}`;
      b.onclick = () => rideTrain(place, s);
      cTrain.appendChild(b);
    });
  }
  document.getElementById('cEn').textContent = place.en;
  document.getElementById('cEmoji').textContent = place.emoji;
  document.getElementById('cTh').textContent = place.th;
  const locked = place.gate && !arcadeOpen();
  document.getElementById('cDesc').textContent = locked ? `หาเหรียญเกม 🪙 ที่ซ่อนอยู่บนเกาะ 1 เหรียญ (มีซ่อนไว้ 3 เหรียญ) ลิฟต์ถึงจะเปิด` : place.desc;
  cGo.href = place.href;
  cGo.textContent = place.cab ? '🕹️ เล่นเลย ▶' : locked ? `🔒 เหรียญ ${Math.min(coinsGot(), COIN_NEED)}/${COIN_NEED}` : place.gate ? '🛗 เข้าลิฟต์ ▶' : cGoText;
  cGo.classList.toggle('locked', locked);
  cShort.style.display = locked ? '' : 'none';   // v3.27 the shortcut button sits under the locked lift button
  card.classList.add('show'); document.body.classList.add('card-open');
  speak(locked ? 'เก็บเหรียญเกมให้ครบสามเหรียญก่อนนะ ลิฟต์ถึงจะเปิด' : place.th);
}
function closeCard() {
  currentPlace = null;
  card.classList.remove('show'); document.body.classList.remove('card-open');
}
// Going in: remember where Summer stood, zoom the camera into the door, fade, then open the activity
function enterPlace(place) {
  if (place.station) return;   // the station card has its own buttons
  if (place.gate && !arcadeOpen()) { tones([330, 262], .1); sayFor(player, 'เก็บเหรียญเกมก่อนนะ 🪙'); speak('หาเหรียญเกมก่อนหนึ่งเหรียญนะ'); return; }
  if (place.cab) try { sessionStorage.setItem('summerWorld.via', 'island'); } catch (e) {}   // the game's exit comes back here
  persist();
  const door = new THREE.Vector3(WX(place.door.x + .5), FLOOR_Y[place.level] + 1, WZ(place.door.y + .5) - .6);
  kit.flyTo({ camera, controls }, door.clone().add(new THREE.Vector3(0, 1.2, 3)), door, 600);
  if (place.gate) { setTimeout(() => fk.doorsTo(place.href), 300); return; }
  kit.fadeTo(place.href, 650);
}
cGo.addEventListener('click', e => { e.preventDefault(); if (currentPlace) enterPlace(currentPlace); });
// v3.27 the Arcade shortcut: answer one grade-6 question instead of finding the 3 coins
const cShort = document.createElement('button');
cShort.className = 'btn'; cShort.id = 'cShort'; cShort.textContent = '🧮 ทางลัด: ตอบโจทย์บวก ลบ'; cShort.style.cssText = 'display:none;margin-top:8px;background:#7a5cff;color:#fff;border:none;cursor:pointer;width:100%';
cGo.after(cShort);
cShort.addEventListener('click', e => {
  e.preventDefault(); const place = currentPlace;
  fk.hardGate(() => {
    try { sessionStorage.setItem('summerWorld.arcadeShortcut', '1'); sessionStorage.setItem('summerWorld.arcadeOpen', '1'); } catch (err) {}
    refreshHunt(); if (place) openCard(place);
    sayFor(player, 'ลิฟต์เปิดแล้ว ไปอาเขตกัน!');
  });
});

// ── Stamp book ──
const bookModal = document.getElementById('bookModal');
function openBook() {
  const wrap = document.getElementById('stamps');
  wrap.innerHTML = '';
  PLACES.forEach(p => {
    const b = document.createElement('button');
    b.className = 'stamp got';
    b.innerHTML = `<div class="s-emoji">${p.emoji}</div><div class="s-name">${p.th}</div>`;
    b.onclick = () => { bookModal.classList.remove('show'); walkTo(p.door.x, p.door.y); };
    wrap.appendChild(b);
  });
  bookModal.classList.add('show');
}
document.getElementById('starBtn').onclick = openBook;
document.getElementById('bookClose').onclick = () => bookModal.classList.remove('show');

// ── Sky buttons: time of day, weather, festival (kept for this browser session) ──
const TIMES = [
  { h: 7,    emoji: '🌅', th: 'ตอนเช้า',  en: 'Morning' },
  { h: 12,   emoji: '🌞', th: 'กลางวัน',  en: 'Daytime' },
  { h: 17.6, emoji: '🌇', th: 'ตอนเย็น',  en: 'Evening' },
  { h: 21,   emoji: '🌙', th: 'กลางคืน', en: 'Night' },
];
const WEATHERS = [
  { id: 'sun',   emoji: '☀️', th: 'แดดใส',    en: 'Sunny' },
  { id: 'cloud', emoji: '☁️', th: 'เมฆครึ้ม', en: 'Cloudy' },
  { id: 'rain',  emoji: '🌧️', th: 'ฝนตก',     en: 'Rainy' },
  { id: 'snow',  emoji: '❄️', th: 'หิมะตก',   en: 'Snowy' },
];
const FESTIVALS = [
  { id: 'none',     emoji: '🏝️', th: 'วันธรรมดา', en: 'Normal day' },
  { id: 'xmas',     emoji: '🎄', th: 'คริสต์มาส', en: 'Christmas' },
];   // v3.8: the Loy Krathong season was taken out (the user asked)
// Festival switches on by itself in its season (the button can still change it)
function festivalByDate(d) {
  const m = d.getMonth(), day = d.getDate();
  if (m === 11 || (m === 0 && day <= 6)) return 'xmas';
  return 'none';
}
const today = new Date();
const sky = { hour: today.getHours() + today.getMinutes() / 60, weather: 'sun', festival: festivalByDate(today) };
try { Object.assign(sky, JSON.parse(sessionStorage.getItem('summerWorld.sky')) || {}); } catch (e) {}
if (!FESTIVALS.some(f => f.id === sky.festival)) sky.festival = 'none';
sky.target = sky.hour;
function persistSky() {
  try { sessionStorage.setItem('summerWorld.sky', JSON.stringify({ hour: sky.target, weather: sky.weather, festival: sky.festival })); } catch (e) {}
}
const timeSlot = h => h >= 5 && h < 10 ? 0 : h >= 10 && h < 16 ? 1 : h >= 16 && h < 19 ? 2 : 3;
const isNight = h => timeSlot(h) === 3;
// How much of each effect is showing (0..1) — these fade towards the chosen weather/festival
const amt = { rain: 0, snow: 0, cover: 0, cloud: 0, xmas: 0, krathong: 0 };
const weatherGoal = () => ({ rain: +(sky.weather === 'rain'), snow: +(sky.weather === 'snow'), cover: +(sky.weather === 'snow'),
  cloud: { sun: 0, cloud: 1, rain: 1, snow: .7 }[sky.weather], xmas: +(sky.festival === 'xmas'), krathong: +(sky.festival === 'krathong') });
Object.assign(amt, weatherGoal());   // no fade on page load

const timeBtn = document.getElementById('timeBtn'), weatherBtn = document.getElementById('weatherBtn'), festBtn = document.getElementById('festBtn');
function refreshSkyBtns() {
  timeBtn.querySelector('.e').textContent = TIMES[timeSlot(sky.target)].emoji;
  timeBtn.querySelector('.t').textContent = isNight(sky.target) ? 'กลางคืน' : 'กลางวัน';
  weatherBtn.querySelector('.e').textContent = WEATHERS.find(w => w.id === sky.weather).emoji;
  festBtn.querySelector('.e').textContent = FESTIVALS.find(f => f.id === sky.festival).emoji;
}
refreshSkyBtns();
function announce(o) { toast(`${o.emoji} ${o.th} · ${o.en}`); speak(o.th); tones([660, 880], .06); }
function setTime(h) { sky.target = h; persistSky(); refreshSkyBtns(); }
function setWeather(id) {
  sky.weather = id; persistSky(); refreshSkyBtns();
  if (id === 'rain') sayFor(player, 'ฝนตก! กางร่มก่อน ☂️', 2400);
  if (id === 'snow') sayFor(player, 'หิมะตก! ตุ๊กตาหิมะมาแล้ว ⛄', 2400);
}
function setFestival(id) {
  sky.festival = id; persistSky(); refreshSkyBtns();
  if (id === 'xmas') sayFor(player, 'เมอร์รี่คริสต์มาส! 🎄', 2400);
  if (id === 'krathong') sayFor(player, 'ไปลอยกระทงกัน! 🪔', 2400);
}
// v3.24: one tap swaps day ⇄ night (the user wanted a plain day / night button for the neon city)
timeBtn.onclick = () => { const t = isNight(sky.target) ? TIMES[1] : TIMES[3]; setTime(t.h); announce(t); };
weatherBtn.onclick = () => { const i = WEATHERS.findIndex(w => w.id === sky.weather), w = WEATHERS[(i + 1) % WEATHERS.length]; setWeather(w.id); announce(w); };
festBtn.onclick = () => { const i = FESTIVALS.findIndex(f => f.id === sky.festival), f = FESTIVALS[(i + 1) % FESTIVALS.length]; setFestival(f.id); announce(f); };
// v3.24 theme switch: neon city ⇄ fantasy village — saved on this device, then the page reloads with the other look
const themeBtn = document.getElementById('themeBtn');
if (themeBtn) {
  themeBtn.querySelector('.e').textContent = MEADOW ? '🌾' : '🍂';
  themeBtn.querySelector('.t').textContent = MEADOW ? 'ทุ่งหญ้า' : 'แฟนตาซี';
  themeBtn.onclick = () => {
    const next = MEADOW ? 'fantasy' : 'meadow';
    try { localStorage.setItem('summerWorld.theme', next); } catch (e) {}
    toast(next === 'meadow' ? '🌾 ทุ่งหญ้านิทาน · Storybook meadow' : '🍂 หมู่บ้านแฟนตาซี · Fantasy village'); tones([523, 659, 784], .06);
    setTimeout(() => location.reload(), 500);
  };
}

// ── v3.1 hunt counter ──
const huntBar = document.getElementById('huntBar');
let huntShown = '';
function refreshHunt() {
  document.getElementById('huntCab').textContent = hunt.found.length;
  document.getElementById('huntCoin').textContent = Math.min(coinsGot(), COIN_NEED);
  document.getElementById('huntLift').textContent = arcadeOpen() ? '🛗' : '🔒';
  const k = hunt.found.length + ':' + coinsGot();
  if (huntShown && k !== huntShown) { huntBar.classList.remove('pop'); void huntBar.offsetWidth; huntBar.classList.add('pop'); }
  huntShown = k;
}
refreshHunt();
huntBar.onclick = () => {
  const c = coinsGot(), f = hunt.found.length;
  const msg = c < COIN_NEED ? `หาเหรียญเกม 1 เหรียญ ลิฟต์ไปอาเขตจะเปิด` : f < 3 ? `ลิฟต์เปิดแล้ว ยังมีตู้เกมซ่อนอยู่อีก ${3 - f} ตู้` : 'เจอครบทุกอย่างแล้ว เก่งมาก';
  toast((c < COIN_NEED ? '🪙 ' : '🕹️ ') + msg); speak(msg); tones([660, 880], .06);
};

// ── Title screen (hidden since v3.7 — the sunrise landing does its job) ──
const titleEl = document.getElementById('title'), hint = document.getElementById('hint');
let started = false;
try { started = sessionStorage.getItem('summerWorld.started') === '1'; } catch (e) {}
function begin() {
  started = true;
  try { sessionStorage.setItem('summerWorld.started', '1'); } catch (e) {}
  titleEl.classList.add('hide');
  controls.autoRotate = false;
  if (camFP) applyCam(true, true);
  if (!save.pos) hint.classList.remove('hidden');
  speak('สวัสดี Summer ไปเดินหาตู้เกม กับเหรียญเกมกันเถอะ');
}
if (started) { titleEl.classList.add('hide'); controls.autoRotate = false; }
const camBtn = document.getElementById('camBtn');
const camLabel = () => { if (camBtn) { camBtn.querySelector('.e').textContent = camFP ? '👀' : '🗺️'; camBtn.querySelector('.t').textContent = camFP ? 'ผ่านตา' : 'มองบน'; } };
if (camBtn) camBtn.onclick = () => {
  applyCam(!camFP, true); camLabel(); tones([660, 880], .05);
  try { localStorage.setItem('summerWorld.cam', camFP ? 'fp' : 'top'); } catch (e) {}
  toast(camFP ? '👀 มองผ่านตาซัมเมอร์ · First person' : '🗺️ มองจากด้านบน · View from above');
};
camLabel();
document.getElementById('liftBtn').onclick = e => { e.preventDefault(); persist(); fk.doorsTo('lift.html?from=1'); };
if (window.__fromLift) {              // arriving by lift: white warp light fades away
  const f = document.querySelector('.w-fade-in');
  if (f) { f.style.background = '#fff'; f.style.animationDuration = '1.1s'; }
  fk.arrive();
  if (!save.pos) hint.classList.remove('hidden');
}
document.getElementById('startBtn').onclick = begin;

// ── v3.7: after the sunrise, show What's New on the island (once per visit), then begin ──
window.__islandWake = () => { fk.say('Good morning, Summer!', 'อรุณสวัสดิ์ Summer'); };
function islandNews(after) {
  const N = window.SummerNews; if (!N) return after();
  const bg = document.getElementById('islandNews'), list = document.getElementById('nList'), more = document.getElementById('nMore');
  document.getElementById('nVer').textContent = 'v' + N.VERSION;
  const draw = n => {
    list.innerHTML = '';
    N.UPDATES.slice(0, n).forEach((u, i) => {
      const d = document.createElement('div'); d.className = 'n-item' + (i === 0 ? ' now' : '');
      d.innerHTML = `<span class="em">${u.em}</span><div><b>${u.b}</b><br>${u.t}</div>`; list.appendChild(d);
    });
    more.style.display = n < N.UPDATES.length ? '' : 'none';
  };
  draw(3);
  more.onclick = () => { tones([660], .05); draw(N.UPDATES.length); };
  bg.classList.add('show');
  fk.say(N.UPDATES[0].sayEn, N.UPDATES[0].say);
  document.getElementById('nGo').onclick = () => {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    bg.classList.remove('show'); fk.write({ whatsNew: N.VERSION }); after();
  };
}
window.__islandStart = () => islandNews(begin);

// ── Input ──
const keys = {};
let lastInput = performance.now();   // after 30 s without touching anything the island slowly spins by itself
['pointerdown', 'wheel', 'keydown'].forEach(ev => addEventListener(ev, () => { lastInput = performance.now(); }, { passive: true }));
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (!started) {
    if (e.code === 'Enter' || e.code === 'Space') {
      if (document.getElementById('islandNews').classList.contains('show')) document.getElementById('nGo').click();
      else if (window.__dawn && document.getElementById('dawn')) window.__dawn.go(); else begin();
    }
    return;
  }
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; player.route = []; e.preventDefault(); }
  if (trip) { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; return; }
  if ((e.code === 'Enter' || e.code === 'Space') && currentPlace) enterPlace(currentPlace);
});
addEventListener('keyup', e => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });   // v3.32.1 leaving the page/full screen lets go of every key
document.querySelectorAll('.dpad button').forEach(btn => {
  const dir = btn.dataset.dir;
  // v3.32.1 hold the finger to this button (pointer capture): a small slide off the button no longer stops walking
  const down = e => { e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch (err) {} keys[dir] = true; player.route = []; btn.classList.add('held'); };
  const up = () => { keys[dir] = false; btn.classList.remove('held'); };
  btn.addEventListener('pointerdown', down);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => btn.addEventListener(ev, up));
});

const targetMarker = new THREE.Mesh(new THREE.TorusGeometry(.3, .05, 8, 24), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
targetMarker.rotation.x = -Math.PI / 2; targetMarker.visible = false;
scene.add(targetMarker);
function walkTo(tx, ty) {
  if (trip) return false;
  const route = bfs(Math.floor(player.x), Math.floor(player.y), (x, y) => x === tx && y === ty,
    (x, y, fx, fy) => blocked(x, y) || !canStep(fx, fy, x, y));
  if (!route) return false;
  hint.classList.add('hidden');
  player.route = route.slice(1).map(c => ({ x: c.x + .5, y: c.y + .5 }));
  targetMarker.visible = true;
  targetMarker.position.set(WX(tx + .5), groundY(tx + .5, ty + .5) + .12, WZ(ty + .5));
  return true;
}
// Walk to a tile; if it's a building go to its door, if it's blocked try a free tile next to it
function walkToward(tx, ty) {
  const place = CABS.find(c => c.x === tx && c.y === ty) || SPOTS.find(pl => tx >= pl.x - 1 && tx < pl.x + pl.w + 1 && ty >= pl.y - 1 && ty < pl.y + pl.h);
  if (place) return walkTo(place.door.x, place.door.y);
  if (!blocked(tx, ty) && walkTo(tx, ty)) return true;
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) if (inMap(tx + dx, ty + dy) && !blocked(tx + dx, ty + dy) && walkTo(tx + dx, ty + dy)) return true;
  return false;
}

// A tap is a short press that didn't move (a drag rotates the camera instead)
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
let press = null;
canvas.addEventListener('pointerdown', e => { press = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!press || !started) return;
  const tap = Math.hypot(e.clientX - press.x, e.clientY - press.y) < 10 && performance.now() - press.t < 500;
  press = null;
  if (tap) handleTap(e.clientX, e.clientY);
});
function handleTap(sx, sy) {
  hint.classList.add('hidden');
  ndc.set(sx / innerWidth * 2 - 1, -(sy / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const tappable = [...(camFP ? [] : [summer.g]), ...critters.map(c => c.g), ...snowmen.filter(s => s.g.visible).map(s => s.g), ...buildingGroups, ...cabGroups, ...stationGroups, ...trainCars, ...lifts.map(l => l.g)];
  const hits = raycaster.intersectObjects(tappable, true);
  if (hits.length) {
    const o = hits[0].object.userData;
    if (o.isSummer) { burst(WX(player.x), groundY(player.x, player.y) + 1.6, WZ(player.y), ['#ff8fbf', '#ff5d8f']); sayFor(player, 'ฮิฮิ 😊'); tones([880, 1175], .07); return; }
    if (o.critter) {
      const c = o.critter;
      c.jump = 1; sayFor(c, c.sound, 1500); speak(c.sound); tones([660, 880], .08, 'square');
      return;
    }
    if (o.snowman) {
      o.snowman.jump = 1; sayFor(o.snowman, 'สวัสดี! ฉันตุ๊กตาหิมะ ⛄', 1800); speak('สวัสดี ฉันตุ๊กตาหิมะ'); tones([784, 988, 1175], .08);
      return;
    }
    if (o.place) return walkTo(o.place.door.x, o.place.door.y);
    if (o.lift) return walkTo(o.lift.x, o.lift.y);
  }
  // The ground: step slightly into the surface that was hit, then find the tile under that point
  if (camera.position.y < controls.target.y - 1) return;   // looking from under the island: no walking by tapping
  const hit = raycaster.intersectObjects(groundMeshes, false)[0];
  if (!hit) return;
  const p = hit.point.clone();
  if (hit.face) p.addScaledVector(hit.face.normal, -.05);
  const tx = Math.floor(p.x + MAP_W / 2), ty = Math.floor(p.z + MAP_H / 2);
  if (inMap(tx, ty)) walkToward(tx, ty);
}

// ── Mini-map: the whole island seen from above, turned so "up" is where the camera looks ──
const mini = document.getElementById('mini'), mctx = mini.getContext('2d');
const miniBase = document.createElement('canvas');
{
  const PX = 4, g = miniBase.getContext('2d');
  miniBase.width = MAP_W * PX; miniBase.height = MAP_H * PX;
  const GRASS = ['#9ad873', '#86c660', '#72b34e', '#5f9f3f'];
  const colorOf = { [T.EDGE]: '#5a5d64', [T.PROP]: '#d6cfc2', [T.PATH]: '#8a8d94', [T.PLAZA]: '#f2e6d0', [T.FOUNTAIN]: '#7fd0f2', [T.WATER]: '#6cc6ec', [T.STAIR]: '#efe3cb', [T.LIFT]: '#ffd23f' };
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const t = grid[y][x];
    g.fillStyle = t === T.TREE ? '#4f9e4a' : colorOf[t] || GRASS[lvl[y][x]];
    g.fillRect(x * PX, y * PX, PX, PX);
    if (t !== T.STAIR) { g.fillStyle = '#8a5a30'; [[0, 1, 0, PX - 1, PX, 1], [0, -1, 0, 0, PX, 1], [1, 0, PX - 1, 0, 1, PX], [-1, 0, 0, 0, 1, PX]].forEach(([dx, dy, ox, oy, w, h]) => { if (inMap(x + dx, y + dy) && lvl[y + dy][x + dx] < lvl[y][x] && !isStair(x + dx, y + dy)) g.fillRect(x * PX + ox, y * PX + oy, w, h); }); }
  }
  SPOTS.forEach(p => { g.fillStyle = p.roof; g.fillRect(p.x * PX, p.y * PX, p.w * PX, p.h * PX); });
}
let miniHeading = 0, miniNext = 0;
const MINI_TRACK = TRACK.getSpacedPoints(90);
const miniPt = (x, z, c, s, sc) => [c + (x * Math.cos(-miniHeading) - z * Math.sin(-miniHeading)) * sc, c + (x * Math.sin(-miniHeading) + z * Math.cos(-miniHeading)) * sc];
function drawMini(time) {
  const css = mini.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2), s = Math.round(css * dpr);
  if (!css) return;
  if (mini.width !== s) { mini.width = mini.height = s; }
  miniHeading = Math.atan2(controls.target.x - camera.position.x, -(controls.target.z - camera.position.z));
  const c = s / 2, sc = s / 60;   // v3.5: the whole (bigger) island fits in the circle
  mctx.setTransform(1, 0, 0, 1, 0, 0);
  mctx.clearRect(0, 0, s, s);
  mctx.save();
  mctx.beginPath(); mctx.arc(c, c, c, 0, Math.PI * 2); mctx.clip();
  mctx.fillStyle = '#bfe6ff'; mctx.fillRect(0, 0, s, s);
  mctx.translate(c, c); mctx.rotate(-miniHeading);
  mctx.imageSmoothingEnabled = false;
  mctx.drawImage(miniBase, -MAP_W / 2 * sc, -MAP_H / 2 * sc, MAP_W * sc, MAP_H * sc);
  mctx.restore();
  // the sky train's loop, its stations and the train itself
  mctx.beginPath();
  MINI_TRACK.forEach((v, i) => { const [x, y] = miniPt(v.x, v.z, c, s, sc); i ? mctx.lineTo(x, y) : mctx.moveTo(x, y); });
  mctx.closePath(); mctx.lineWidth = s * .022; mctx.strokeStyle = '#17a2a0'; mctx.stroke();
  STATIONS.forEach(st => { const [x, y] = miniPt(st.pts.high.x, st.pts.high.z, c, s, sc); mctx.beginPath(); mctx.arc(x, y, s * .03, 0, 7); mctx.fillStyle = '#fff'; mctx.fill(); mctx.lineWidth = s * .014; mctx.stroke(); });
  { const [x, y] = miniPt(trainCars[1].position.x, trainCars[1].position.z, c, s, sc); mctx.beginPath(); mctx.arc(x, y, s * .028, 0, 7); mctx.fillStyle = '#ffc531'; mctx.fill(); }
  mctx.font = `${Math.round(s * .085)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  SPOTS.forEach(p => { const [x, y] = miniPt(WX(p.x + 1.5), WZ(p.y + 1), c, s, sc); mctx.fillText(p.emoji, x, y); });
  const [px, py] = trip ? miniPt(summer.g.position.x, summer.g.position.z, c, s, sc) : miniPt(WX(player.x), WZ(player.y), c, s, sc);
  mctx.beginPath(); mctx.arc(px, py, s * (.045 + Math.sin(time * 6) * .008), 0, Math.PI * 2);
  mctx.fillStyle = '#ffd23f'; mctx.fill(); mctx.lineWidth = s * .018; mctx.strokeStyle = '#3b2a1a'; mctx.stroke();
}
// Tap the mini-map = walk there
mini.addEventListener('pointerup', e => {
  if (!started) return;
  const r = mini.getBoundingClientRect(), sc = r.width / 60;
  const lx = (e.clientX - r.left - r.width / 2) / sc, ly = (e.clientY - r.top - r.height / 2) / sc;
  const x = lx * Math.cos(miniHeading) - ly * Math.sin(miniHeading), z = lx * Math.sin(miniHeading) + ly * Math.cos(miniHeading);
  const tx = Math.floor(x + MAP_W / 2), ty = Math.floor(z + MAP_H / 2);
  if (inMap(tx, ty) && walkToward(tx, ty)) tones([700, 900], .05);
});

// ── Sky colours + lights for the time of day and weather ──
const C = hex => new THREE.Color(hex);
const SKY = {
  ...(NEON ? { day: [C('#cfe3f5'), C('#e9cfe8')], night: [C('#1c1145'), C('#3a1352')], dusk: [C('#ff9a6b'), C('#ff5fa8')] }   // neon city: hazy day, purple night glow
    : MEADOW ? { day: [C('#f4f6dc'), C('#dfe9c0')], night: [C('#2f4a6b'), C('#16283f')], dusk: [C('#ffd08a'), C('#f2a07a')] }   // meadow: warm creamy sky, soft hazy horizon
    : { day: [C('#f2f8f5'), C('#b6dcd2')], night: [C('#27346b'), C('#0e1636')], dusk: [C('#ffc08a'), C('#ee8a86')] }),
  greyDay: [C('#e3e7ec'), C('#b7c1cc')], greyNight: [C('#2c3346'), C('#151a27')],
};
const skyTop = new THREE.Color(), skyBottom = new THREE.Color(), tmp = new THREE.Color();
let lastBg = '', lastEnvK = -1, envList = null;
// every material's own sky-reflection strength, so night can dim them all together
const envMats = () => envList || (envList = (() => {
  const seen = new Map();
  scene.traverse(o => { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m && 'envMapIntensity' in m && !seen.has(m)) seen.set(m, m.envMapIntensity); }); });
  return [...seen];
})());
function applySky(dt, time) {
  // The clock only runs forwards, so choosing "night" plays the sunset first
  const diff = ((sky.target - sky.hour) % 24 + 24) % 24;
  if (diff > .001) sky.hour = (sky.hour + Math.min(diff, dt * 7)) % 24;
  const goal = weatherGoal();
  for (const k in amt) amt[k] += (goal[k] - amt[k]) * Math.min(1, dt * (k === 'cover' ? .35 : 1.5));

  const a = (sky.hour - 6) / 12 * Math.PI, up = Math.sin(a);
  const day = THREE.MathUtils.smoothstep(up, -.18, .28), night = 1 - day;
  const dusk = Math.exp(-(((up - .05) / .22) ** 2)), cloud = amt.cloud;
  [[skyTop, 0], [skyBottom, 1]].forEach(([c, i]) => {
    c.copy(SKY.night[i]).lerp(SKY.day[i], day).lerp(SKY.dusk[i], dusk * .75 * (1 - cloud * .6));
    c.lerp(tmp.copy(SKY.greyNight[i]).lerp(SKY.greyDay[i], day), cloud * .7);
  });
  scene.fog.color.copy(skyBottom);
  const bg = `radial-gradient(ellipse at 50% 35%, #${skyTop.getHexString()} 0%, #${skyBottom.getHexString()} 100%)`;
  if (bg !== lastBg) { document.body.style.background = bg; lastBg = bg; }
  fx.sky(skyTop, skyBottom); fx.night(night);

  hemi.intensity = (.4 + .85 * day) * (1 - .25 * cloud);
  hemi.color.set('#8ea2ff').lerp(tmp.set('#fff4d6'), day);
  hemi.groundColor.set('#3a3050').lerp(tmp.set('#c9a46a'), day);
  const sunUp = up > 0, dx = Math.cos(a), dy = Math.sin(a);
  sun.position.set((sunUp ? dx : -dx) * 34, Math.max(8, Math.abs(dy) * 34), 16);
  sun.intensity = sunUp ? (1.55 * day + .15) * (1 - .6 * cloud) : .4 * (1 - .5 * cloud);
  sun.color.set(sunUp ? '#ffffff' : '#a9bcff');
  if (sunUp) sun.color.lerp(tmp.set('#ffab6b'), dusk * .8);
  sunDisc.position.set(dx * 95, dy * 95, 40);
  moonDisc.position.set(-dx * 95, -dy * 95, 40);
  sunDisc.material.opacity = THREE.MathUtils.clamp(up * 5 + .5, 0, 1) * (1 - cloud * .8);
  moonDisc.material.opacity = THREE.MathUtils.clamp(-up * 5 + .5, 0, 1) * (1 - cloud * .7);
  sunDisc.material.color.set('#fff1a8').lerp(tmp.set('#ff9a5a'), dusk);

  glowMats.forEach(m => { m.emissiveIntensity = night * 1.2 + cloud * .15; });
  if (fl.setNight) fl.setNight(Math.min(1, night + cloud * .2));   // v3.24 neon signs, glowing seams, skyline windows
  const envK = (.12 + .88 * day) * (1 - .35 * cloud);
  if (Math.abs(envK - lastEnvK) > .01) { lastEnvK = envK; envMats().forEach(([m, k]) => { m.envMapIntensity = k * envK; }); }
  lampLights.forEach(l => { l.intensity = night * 14; });
  stars.material.opacity = night * (1 - cloud * .85);
  look.cloudMat.color.set('#ffffff').lerp(tmp.set('#8f99a6'), amt.rain * .8 + cloud * .2).multiplyScalar(.35 + .65 * day);
  look.cloudMat.emissiveIntensity = .25 * day * (1 - cloud * .7);
  floaters.forEach(f => { if (f.cloud) { f.cloud.userData.mat.color.copy(look.cloudMat.color); f.cloud.userData.mat.emissiveIntensity = look.cloudMat.emissiveIntensity; } });   // v3.22 each cloud has its own copy

  // Rain + snow particles
  rain.visible = amt.rain > .02;
  rain.material.opacity = amt.rain * .6;
  if (rain.visible) {
    for (let i = 0; i < RAIN_N; i++) {
      const j = i * 6;
      let y = rainPos[j + 1] - 22 * dt;
      if (y < -.5) y += AREA.h;
      rainPos[j + 1] = y; rainPos[j + 4] = y + .7;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  snowfall.visible = amt.snow > .02;
  snowfall.material.opacity = amt.snow;
  if (snowfall.visible) {
    for (let i = 0; i < SNOW_N; i++) {
      const j = i * 3;
      snowPos[j] += Math.sin(time * .8 + i) * .4 * dt;
      snowPos[j + 1] -= (1.2 + (i % 5) * .15) * dt;
      if (snowPos[j + 1] < -.5) snowPos[j + 1] += AREA.h;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }
  snowMat.opacity = amt.cover * .92;
  snowCover.visible = treeSnow.visible = amt.cover > .01;
  const pop = THREE.MathUtils.clamp((amt.cover - .2) / .5, 0, 1);
  snowmen.forEach(s => { s.g.visible = pop > .02; s.g.scale.setScalar(pop); });

  // Summer's outfits
  const u = THREE.MathUtils.damp(umbrella.scale.x, sky.weather === 'rain' ? 1 : 0, 6, dt);
  umbrella.scale.setScalar(u); umbrella.visible = u > .02;
  scarf.visible = amt.cover > .3 || sky.weather === 'snow';
  santaHat.visible = amt.xmas > .5;

  // Festivals
  fountain.scale.setScalar(Math.max(.001, 1 - amt.xmas)); fountain.visible = amt.xmas < .98;
  xmasTree.scale.setScalar(Math.max(.001, amt.xmas)); xmasTree.visible = amt.xmas > .02;
  bulbs.visible = amt.xmas > .6;
  krathongs.forEach(k => { k.g.visible = amt.krathong > .02; k.g.scale.setScalar(Math.max(.001, amt.krathong)); });
  skyLanterns.forEach(l => { l.g.visible = amt.krathong > .05; });
}
let bulbTick = 0;
function twinkle(time) {
  const tick = Math.floor(time * 3);
  if (!bulbs.visible || tick === bulbTick) return;
  bulbTick = tick;
  for (let i = 0; i < bulbSpots.length; i++) bulbs.setColorAt(i, BULB_COLORS[(i + tick) % BULB_COLORS.length]);
  bulbs.instanceColor.needsUpdate = true;
}

// ── Update ──
const SPEED = 4, R = .3;
// Summer's 4 corners must be on free tiles that can be reached from the tile he stands on (no walking off cliffs)
function canStand(x, y) {
  const cx = Math.floor(player.x), cy = Math.floor(player.y);
  for (const [ox, oy] of [[-R, -R], [R, -R], [-R, R], [R, R]]) {
    const tx = Math.floor(x + ox), ty = Math.floor(y + oy);
    if (blocked(tx, ty) || !canStep(cx, cy, tx, ty)) return false;
    if (tx === cx && ty === cy) continue;
    if (isLift(tx, ty)) {             // stepping into a lift: the cabin must be waiting on this floor (else call it)
      const l = liftAt(tx, ty), h = groundY(player.x, player.y);
      if (liftMoving(l) || Math.abs(l.cabinY - h) > .05) { callLift(l, h); return false; }
    } else if (isLift(cx, cy)) {      // stepping out: only onto the floor the cabin is at
      const l = liftAt(cx, cy);
      if (liftMoving(l) || Math.abs(FLOOR_Y[lvl[ty][tx]] - l.cabinY) > .05) return false;
    }
  }
  return true;
}
// v3.32.1 un-stick: a saved spot (or a map change in a new version) can leave one of Summer's corners on a tile he may not
// stand on — then every step is refused and he never walks again, even after a reload. Test a spot without moving him,
// and if he is stuck, put him on the middle of his tile or the nearest free tile.
function standOK(x, y) {
  const ox = player.x, oy = player.y; player.x = x; player.y = y;
  const tx = Math.floor(x), ty = Math.floor(y);
  const ok = inMap(tx, ty) && !blocked(tx, ty) && !isLift(tx, ty) && canStand(x, y);
  player.x = ox; player.y = oy; return ok;
}
function unstick() {
  const cx = Math.floor(player.x), cy = Math.floor(player.y);
  for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + dx + .5, y = cy + dy + .5;
    if (inMap(cx + dx, cy + dy) && (r === 0 || lvl[cy + dy][cx + dx] === lvl[cy][cx] || r > 3) && standOK(x, y)) {
      player.x = x; player.y = y; player.route = []; targetMarker.visible = false; persist(); return true;
    }
  }
  player.x = SPAWN.x; player.y = SPAWN.y; player.route = []; persist(); return true;
}
let stuckT = 0;
function funGo(f) {   // v3.22 a ride starts
  const r = f.r;
  if (r.kind === 'slide') { sayFor(player, 'วี้~ 🛝', 2600); tones([1047, 880, 740, 587], .09); }
  else if (r.kind === 'balloon') { sayFor(player, f.dir > 0 ? 'ขึ้นยอดเขา 🎈' : 'ลงชายหาด 🎈', 2600); tones([523, 659, 784], .1); }
  else { sayFor(player, 'ดึ๋ง! 🍄', 1200); tones([392, 784], .06); if (mushMeshes[r.id]) mushMeshes[r.id].squash = 1; }
}
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
const fwd = new THREE.Vector3(), camTarget = new THREE.Vector3(), camOff = new THREE.Vector3();
let wasBelow = false, overSprites = [];
const lerpAngle = (a, b, t) => a + (((b - a) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * t;
const yawToCamera = (x, z) => Math.atan2(camera.position.x - x, camera.position.z - z);
let lastAz = 0, spin = 0, sway = 0;

function update(dt, time) {
  updateLifts(dt);
  updateTrain(dt); updateStations(dt, time);
  // How fast is the island being turned? (used to swing signs and make everyone look at the camera)
  const az = controls.getAzimuthalAngle();
  let dAz = az - lastAz; lastAz = az;
  if (dAz > Math.PI) dAz -= Math.PI * 2; else if (dAz < -Math.PI) dAz += Math.PI * 2;
  spin += (dAz / Math.max(dt, 1e-3) - spin) * Math.min(1, dt * 8);
  const turning = started && Math.abs(spin) > .35;
  sway += (THREE.MathUtils.clamp(-spin * .25, -.45, .45) - sway) * Math.min(1, dt * 4);

  // Lifts: step in → glide to the middle of the cabin → ride to the other floor → step out (keys ignored meanwhile)
  const ptx = Math.floor(player.x), pty = Math.floor(player.y), inLift = isLift(ptx, pty) ? liftAt(ptx, pty) : null;
  if (!inLift) player.rideDone = false;
  if (inLift && !player.rideDone && !player.ride) {
    player.ride = { lift: inLift, stage: 'board' };
    player.route = [{ x: inLift.x + .5, y: inLift.y + .5 }, ...player.route.filter(w => !isLift(Math.floor(w.x), Math.floor(w.y)))];
  }
  const ride = player.ride;
  if (ride) {
    const l = ride.lift;
    if (ride.stage === 'board' && Math.hypot(player.x - l.x - .5, player.y - l.y - .5) < .03) {
      ride.stage = 'ride'; ride.up = l.cabinY < .01; player.rideDone = true;
      player.x = l.x + .5; player.y = l.y + .5;
      player.route = player.route.filter(w => !isLift(Math.floor(w.x), Math.floor(w.y)));
      l.target = ride.up ? l.top : 0;
      sayFor(player, ride.up ? 'ขึ้นลิฟต์ ⬆️' : 'ลงลิฟต์ ⬇️', 2200); tones([659, 784], .1);
    } else if (ride.stage === 'ride' && !liftMoving(l)) {
      ride.stage = 'exit';
      const exit = { x: l.x + .5, y: l.y + (ride.up ? -.5 : 1.5) };
      if (!player.route.length || Math.floor(player.route[0].y) !== Math.floor(exit.y)) player.route.unshift(exit);
    } else if (ride.stage === 'exit' && !inLift) player.ride = null;
  }

  // Keyboard/d-pad move relative to the camera: "up" = away from the camera
  const ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), iy = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);

  // v3.22 fun rides: stop on a start spot for a moment → ride (the balloon flies over first if it is at the other end)
  const funTile = FUN_KEY(ptx, pty);
  if (player.funFrom !== undefined && player.funFrom !== funTile) player.funFrom = undefined;
  if (!player.fun && !trip && !player.ride && !player.route.length && !ix && !iy && player.funFrom !== funTile) {
    const r = FUN.find(f => (f.from[0] === ptx && f.from[1] === pty) || (f.both && f.to[0] === ptx && f.to[1] === pty));
    player.funWait = r ? (player.funWait || 0) + dt : 0;
    if (r && player.funWait > .45) {
      const dir = r.from[0] === ptx && r.from[1] === pty ? 1 : -1, end = dir > 0 ? 'from' : 'to';
      player.fun = { r, dir, t: 0, phase: r.kind === 'balloon' && balloon.at !== end ? 'fetch' : 'go' };
      player.funWait = 0; hint.classList.add('hidden'); targetMarker.visible = false;
      if (player.fun.phase === 'go') funGo(player.fun);
      else sayFor(player, 'เรียกบอลลูน 🎈', 2000);
    }
  } else if (!player.fun) player.funWait = 0;
  if (player.fun) {
    const f = player.fun, r = f.r;
    f.t = Math.min(1, f.t + dt / (r.dur * (f.phase === 'fetch' ? .55 : 1))); if (f.t > .9999) f.t = 1;
    const e = r.kind === 'slide' ? f.t * f.t * (1.6 - .6 * f.t) : THREE.MathUtils.smootherstep(f.t, 0, 1);   // the slide speeds up; the others ease in and out
    const s = THREE.MathUtils.clamp((f.dir > 0) !== (f.phase === 'fetch') ? e : 1 - e, 0, 1);
    f.p = r.curve.getPointAt(s); f.s = s;
    if (r.kind === 'balloon') balloon.g.position.copy(f.p);
    if (f.t >= 1) {
      if (f.phase === 'fetch') { f.phase = 'go'; f.t = 0; balloon.at = f.dir > 0 ? 'from' : 'to'; funGo(f); }
      else {
        const [ex, ey] = f.dir > 0 ? r.to : r.from;
        player.x = ex + .5; player.y = ey + .5; player.route = []; player.funFrom = FUN_KEY(ex, ey); player.fun = null;
        if (r.kind === 'balloon') balloon.at = f.dir > 0 ? 'to' : 'from';
        tones(r.kind === 'mush' ? [784, 1175] : [659, 880, 1047], .07); persist();
      }
    }
  }
  let dx = 0, dy = 0, step = SPEED * dt;
  if (trip || player.fun || (player.ride && player.ride.stage === 'ride')) { /* standing still in the moving cabin / riding the sky train */ }
  else if ((ix || iy) && !player.ride) {
    hint.classList.add('hidden'); targetMarker.visible = false;
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    dx = fwd.x * iy - fwd.z * ix; dy = fwd.z * iy + fwd.x * ix;
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
  } else if (player.route.length) {
    const wp = player.route[0];
    const ex = wp.x - player.x, ey = wp.y - player.y, d = Math.hypot(ex, ey);
    if (d < .02) { player.x = wp.x; player.y = wp.y; player.route.shift(); if (!player.route.length) targetMarker.visible = false; }
    else { dx = ex / d; dy = ey / d; step = Math.min(step, d); }
  }
  player.moving = !!(dx || dy);
  const bx = player.x, by = player.y;
  if (canStand(player.x + dx * step, player.y)) player.x += dx * step;
  if (canStand(player.x, player.y + dy * step)) player.y += dy * step;
  // wants to walk but has not moved for half a second and is not standing legally → un-stick (see unstick())
  if (player.moving && player.x === bx && player.y === by && !player.ride && !isLift(ptx, pty)) {
    if ((stuckT += dt) > .5) { stuckT = 0; if (!standOK(player.x, player.y)) unstick(); }
  } else stuckT = 0;
  if (player.moving) { player.yaw = lerpAngle(player.yaw, Math.atan2(dx, dy), Math.min(1, dt * 12)); player.idle = 0; }
  else player.idle += dt;
  const sy = groundY(player.x, player.y);

  // Summer: walk animation; standing still he turns to face you, and waves while the island spins
  if (!player.moving && (player.idle > 1.5 || turning))
    player.yaw = lerpAngle(player.yaw, yawToCamera(WX(player.x), WZ(player.y)), Math.min(1, dt * (turning ? 6 : 2)));
  summer.g.position.set(WX(player.x), sy, WZ(player.y));
  summer.g.visible = !(camFP && started);   // first person: no body in front of the eyes
  summer.g.rotation.y = player.yaw;
  kit.poseSummer(summer, time, player.moving ? 'walk' : 'idle');
  if (turning && !player.moving) { summer.armL.rotation.z = -2.5 + Math.sin(time * 12) * .4; summer.armL.rotation.x = 0; }
  if (player.fun && player.fun.phase === 'go' && player.fun.p) {   // v3.22 riding: Summer follows the ride's curve
    const f = player.fun, r = f.r, fr = funFrame(r.curve, f.s);
    summer.g.position.copy(f.p);
    if (r.kind === 'slide') summer.g.position.y += .1;
    if (r.kind === 'balloon') summer.g.position.y += .2;
    if (r.kind !== 'balloon') summer.g.rotation.y = player.yaw = Math.atan2(fr.t.x * f.dir, fr.t.z * f.dir);
    if (r.kind !== 'balloon') { summer.armL.rotation.z = -2.6; summer.armR.rotation.z = 2.6; summer.armL.rotation.x = summer.armR.rotation.x = 0; }
  }
  if (trip) updateTrip(dt, time);   // v3.5: on the sky train (overrides where Summer is drawn)
  if (umbrella.visible) { summer.armR.rotation.x = -1.3; summer.armR.rotation.z = 0; }

  // Standing at a door?
  const here = trip ? null : SPOTS.concat(CABS, STATIONS).find(p => Math.hypot(player.x - (p.door.x + .5), player.y - (p.door.y + .5)) < .9);
  if (here && here !== currentPlace) { openCard(here); visit(here); }
  else if (!here && currentPlace) closeCard();

  // v3.1 hunt: spin the coins (walk through one to pick it up), bob the cabinets' signs, pulse their rings
  if (coinMeshes.length) {   // slow rainbow: the hue goes round every ~16 s, the glow breathes every ~4 s
    const hue = (time * .06) % 1, glow = .5 + .5 * Math.sin(time * 1.6);
    coinFace.emissive.setHSL(hue, 1, .5); coinFace.emissiveIntensity = .25 + glow * .55;
    coinEdge.color.setHSL(hue, .9, .55); coinEdge.emissive.setHSL(hue, 1, .35 * glow);
  }
  for (let i = coinMeshes.length - 1; i >= 0; i--) {
    const k = coinMeshes[i];
    k.m.rotation.y += dt * 2.4; k.m.position.y = k.y0 + Math.sin(time * 2.5 + k.ph) * .12;
    if (Math.hypot(player.x - (k.c.x + .5), player.y - (k.c.y + .5)) < .6) {
      k.c.got = true; island.remove(k.m, k.shadowDisc); coinMeshes.splice(i, 1);
      saveHunt(); refreshHunt();
      burst(k.m.position.x, k.m.position.y, k.m.position.z, ['#ffd23f', '#ffc93c', '#fff3b0', '#ffffff']);
      const n = coinsGot();
      tones(n === COIN_NEED ? [784, 988, 1175, 1568] : [988, 1319], .08);
      if (n > COIN_NEED) { toast(`🪙 เหรียญโบนัส! (เก็บได้ ${n} เหรียญ)`); sayFor(player, 'เหรียญโบนัส 🪙', 2000); }
      else {
        toast('🛗 ลิฟต์ใหญ่ไปอาเขต เปิดแล้ว!'); sayFor(player, 'ได้เหรียญแล้ว! ลิฟต์เปิดแล้ว 🎉', 3000);
        speak('ได้เหรียญเกมแล้ว ลิฟต์ใหญ่ไปอาเขตเปิดแล้ว');
      }
    }
  }
  cabGroups.forEach((g, i) => {
    const u = g.userData;
    u.sign.position.y = 2.55 + Math.sin(time * 2 + i) * .12;
    const found = hunt.found.includes(u.sign.parent.userData.place.game.id);
    u.ring.scale.setScalar(1 + Math.sin(time * 4 + i) * (found ? .04 : .15));
  });

  // Buildings: wiggle the one Summer is visiting, bob + swing signs
  buildingGroups.forEach(g => {
    const u = g.userData, active = u.place === currentPlace;
    g.scale.y = active ? 1 + Math.sin(time * 7) * .03 : 1;
    u.sign.position.y = u.signBase + Math.sin(time * 2 + g.position.x) * .08;
    u.sign.material.rotation = sway + Math.sin(time * 2 + g.position.z) * .04;
    u.label.material.rotation = sway * .6;
  });
  targetMarker.scale.setScalar(1 + Math.sin(time * 8) * .12);
  const isle = sky.hour % 12;   // clock tower hands follow the island's time
  clockHands.forEach(c => { c.hour.rotation.z = -isle / 12 * Math.PI * 2; c.minute.rotation.z = -(sky.hour % 1) * Math.PI * 2; });
  spinners.forEach(s => { s.o.rotation[s.axis] += dt * s.speed; });
  tuk.u += dt * 2.2 / RING.getLength() * tuk.dir;
  if (tuk.u > 1 || tuk.u < 0) { tuk.dir *= -1; tuk.u = THREE.MathUtils.clamp(tuk.u, 0, 1); }
  { const pt = RING.getPointAt(tuk.u), tn = RING.getTangentAt(tuk.u);
    tuk.m.position.set(pt.x + tn.z * .18 * tuk.dir, .02 + Math.abs(Math.sin(time * 18)) * .01, pt.z - tn.x * .18 * tuk.dir);   // keep left
    tuk.m.rotation.y = Math.atan2(tn.x * tuk.dir, tn.z * tuk.dir);
    if (tuk.m.userData.hover) tuk.m.userData.hover.position.y = .35 + Math.sin(time * 3) * .06; }   // v3.24 the hover car bobs
  smokePuffs.forEach(s => {
    const t = (time * .35 + s.ph) % 1;
    s.m.position.set(s.x + t * .4, s.y + t * 1.4, s.z);
    s.m.scale.setScalar(.12 + .3 * Math.sin(t * Math.PI));
  });

  // Waterfall chunks slide down; foam bobs in the pool
  fallBits.forEach(b => {
    const t = (time * (b.kind === 'drop' ? 1.3 : .8) + b.ph) % 1;
    if (b.kind === 'drop') b.m.position.y = b.top - .3 - t * (b.top - (b.base || 0) + .1);
    else { b.m.position.y = (b.base || 0) + .06 + Math.sin(t * Math.PI * 2) * .04; b.m.scale.set(.8 + Math.sin(t * Math.PI) * .4, .45, .8 + Math.sin(t * Math.PI) * .4); }
  });

  // Fountain drops arc from the top bowl into the basin
  drops.forEach((d, i) => {
    const a = i / drops.length * Math.PI * 2, t = (time * .9 + i * .37) % 1;
    d.position.set(Math.cos(a) * .55 * t, 1.15 + 1.9 * t * (1 - t) - .8 * t, Math.sin(a) * .55 * t);
  });

  // Critters wander near home (on their own floor); tapped ones jump; they look up when the island spins
  critters.forEach(c => {
    c.jump = Math.max(0, c.jump - dt * 2.2);
    if (c.wait > 0) {
      c.wait -= dt;
      if (turning) c.yaw = lerpAngle(c.yaw, yawToCamera(WX(c.x), WZ(c.y)), Math.min(1, dt * 5));
    } else {
      const ex = c.tx - c.x, ey = c.ty - c.y, d = Math.hypot(ex, ey);
      if (d < .05) {
        c.wait = 1 + Math.random() * 3;
        const tx = c.home.x + (Math.random() * 4 - 2), ty = c.home.y + (Math.random() * 2 - 1);
        if (critterCanGo(c, tx, ty) && critterCanGo(c, (tx + c.x) / 2, (ty + c.y) / 2)) { c.tx = tx; c.ty = ty; }
      } else {
        const s = Math.min(d, 1.2 * dt);
        c.x += ex / d * s; c.y += ey / d * s;
        c.yaw = lerpAngle(c.yaw, Math.atan2(ex, ey), Math.min(1, dt * 8));
      }
    }
    const swimming = grid[Math.floor(c.y)][Math.floor(c.x)] === T.WATER;
    const hop = (c.wait > 0 || swimming ? 0 : Math.abs(Math.sin(time * 10)) * .05) + Math.sin(c.jump * Math.PI) * .7;
    c.g.position.set(WX(c.x), groundY(c.x, c.y) + (swimming ? -.2 : 0) + hop, WZ(c.y));
    c.g.rotation.y = c.yaw;
  });
  // Snowmen slowly turn to watch the camera; tapped ones hop
  snowmen.forEach(s => {
    if (!s.g.visible) return;
    s.jump = Math.max(0, s.jump - dt * 2.2);
    s.g.rotation.y = lerpAngle(s.g.rotation.y, yawToCamera(WX(s.x), WZ(s.y)), Math.min(1, dt * 2));
    s.g.position.y = groundY(s.x, s.y) + Math.sin(s.jump * Math.PI) * .5;
  });
  // Krathongs drift round the lake; paper lanterns float up and start again
  krathongs.forEach((k, i) => {
    if (!k.g.visible) return;
    k.a += dt * k.sp;
    k.g.position.set(WX(LAKE.cx) + Math.cos(k.a) * LAKE.rx * k.r * 1.6, .12 + Math.sin(time * 2 + i) * .03, WZ(LAKE.cy) + Math.sin(k.a) * LAKE.ry * k.r * 1.6);
  });
  skyLanterns.forEach(l => {
    if (!l.g.visible) return;
    l.t = (l.t + dt / 28) % 1;
    const r = l.r + l.t * 6;
    l.g.position.set(WX(LAKE.cx) + Math.cos(l.a + l.t * 2) * r, .3 + l.t * 26, WZ(LAKE.cy) + Math.sin(l.a + l.t * 2) * r);
    l.g.scale.setScalar(Math.max(.001, amt.krathong * Math.min(1, l.t * 20)));
  });

  // v3.22 rides: the parked balloon bobs, mushrooms wobble after a bounce, the lighthouse beam turns (seen at night)
  if (!(player.fun && player.fun.r.kind === 'balloon')) {
    const r = FUN.find(f => f.kind === 'balloon'), p = r.curve.getPointAt(balloon.at === 'from' ? 0 : 1);
    balloon.g.position.set(p.x, p.y + .05 + Math.sin(time * 1.4) * .05, p.z);
  }
  balloon.flame.scale.setScalar(.85 + Math.sin(time * 17) * .15 + (player.fun && player.fun.r.kind === 'balloon' ? .5 : 0));
  Object.values(mushMeshes).forEach(m => {
    m.squash = Math.max(0, m.squash - dt * 2.2);
    const k = Math.sin(m.squash * Math.PI * 3) * m.squash * .35;
    m.g.scale.set(1.35 * (1 + k * .6), 1.35 * (1 - k), 1.35 * (1 + k * .6));   // a bit bigger than a tile so it is easy to spot
  });
  {
    const night = 1 - THREE.MathUtils.smoothstep(Math.sin((sky.hour - 6) / 12 * Math.PI), -.18, .2);
    lighthouse.beam.rotation.y = time * .7;
    lighthouse.beam.children[0].material.opacity = night * .22;
    lighthouse.beam.visible = night > .02;
  }

  // Floating cubes bob and spin; clouds drift around the island (rain clouds grow bigger)
  floaters.forEach(f => {
    if (f.cloud) {
      const u = f.cloud.userData; u.a += dt * .02;
      f.cloud.position.set(Math.cos(u.a) * u.dist, u.y - amt.cloud * 2, Math.sin(u.a) * u.dist);
      f.cloud.scale.setScalar(u.s * (1 + amt.cloud * .5));
      // fade a cloud that comes close to the camera or sits between the camera and Summer
      const dc = f.cloud.position.distanceTo(camera.position);
      tmpV.subVectors(controls.target, camera.position); const along = tmpV.dot(tmpV2.subVectors(f.cloud.position, camera.position)) / tmpV.lengthSq();
      tmpV2.copy(f.cloud.position).project(camera);
      const inFront = along > -.05 && along < .95 && Math.abs(tmpV2.x) < 1.25 && Math.abs(tmpV2.y) < 1.25;   // between the camera and the island, on screen
      const op = Math.min(THREE.MathUtils.smoothstep(dc, 8, 20), inFront ? 0 : 1);
      u.mat.opacity += (op - u.mat.opacity) * Math.min(1, dt * 4); f.cloud.visible = u.mat.opacity > .02;
    } else {
      f.m.position.y = f.base + Math.sin(time * .5 + f.ph) * .5;
      f.m.rotation.y += dt * f.spin;
    }
  });
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.vy -= 12 * dt;
    c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt;
    c.m.rotation.x += dt * 6; c.life -= dt;
    if (c.life <= 0) { scene.remove(c.m); confetti.splice(i, 1); }
  }
  applySky(dt, time);
  twinkle(time);

  // Camera gently follows Summer (keeps whatever angle the user rotated to); idle for 30 s → slow auto-spin
  if (started) {
    const eh = camFP ? EYE : .8, k = Math.min(1, dt * (camFP ? 14 : 4));   // first person: right at the eyes, follows tightly
    if (trip || player.fun) camTarget.copy(summer.g.position).setY(summer.g.position.y + eh).sub(controls.target).multiplyScalar(k);
    else camTarget.set(WX(player.x), sy + eh, WZ(player.y)).sub(controls.target).multiplyScalar(k);
    controls.target.add(camTarget); camera.position.add(camTarget);
    controls.autoRotate = !camFP && !player.moving && !trip && performance.now() - lastInput > 30000;
    controls.autoRotateSpeed = .35;
  }
  // From below the island the floating signs would show through the ground: hide them
  const below = camera.position.y < controls.target.y - 1.5;
  if (below !== wasBelow) {
    wasBelow = below;
    if (below) { overSprites = []; island.traverse(o => { if (o.isSprite && o.visible) { o.visible = false; overSprites.push(o); } }); }
    else { overSprites.forEach(o => { o.visible = true; }); overSprites = []; }
  }
  // Turning below the island: back the camera off so it never ends up inside the rock underneath
  if (!camFP || !started) {
    const pol = controls.getPolarAngle(), need = pol > 1.4 ? 9 + (pol - 1.4) / 1.15 * 19 : 0;
    camOff.copy(camera.position).sub(controls.target);
    const len = camOff.length();
    if (len < need) camera.position.copy(controls.target).addScaledVector(camOff.normalize(), len + (need - len) * Math.min(1, dt * 8));
  }
  controls.update();
  followShadow();
  if (time > miniNext || turning) { miniNext = time + .08; drawMini(time); }
}

// ── Screen overlays: speech bubbles + dotted line ──
const v3 = new THREE.Vector3();
const v3b = new THREE.Vector3();
function toScreen(x, y, z) {
  v3.set(x, y, z).project(camera);
  return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight };
}
const bubbles = new Map();
function showBubble(who, x, y, z) {
  let el = bubbles.get(who);
  if (!el) { el = document.createElement('div'); el.className = 'bubble'; document.body.appendChild(el); bubbles.set(who, el); }
  const active = who.say && who.say.until > performance.now();
  el.style.display = active ? 'block' : 'none';
  if (!active) return;
  const s = toScreen(x, y, z);
  el.textContent = who.say.text;
  el.style.left = s.x + 'px'; el.style.top = s.y + 'px';
}
const linkLine = document.getElementById('linkLine'), linkDot = document.getElementById('linkDot');
function updateOverlays() {
  if (camFP && started) { camera.getWorldDirection(v3b); showBubble(player, camera.position.x + v3b.x * 3, camera.position.y + v3b.y * 3 + .9, camera.position.z + v3b.z * 3); }   // first person: Summer's words float just ahead
  else if (trip) showBubble(player, summer.g.position.x, summer.g.position.y + 2.1, summer.g.position.z);
  else showBubble(player, WX(player.x), groundY(player.x, player.y) + (umbrella.visible ? 2.8 : 2.1), WZ(player.y));
  critters.forEach(c => showBubble(c, WX(c.x), groundY(c.x, c.y) + 1.1, WZ(c.y)));
  snowmen.forEach(s => showBubble(s, WX(s.x), groundY(s.x, s.y) + 2.1, WZ(s.y)));
  const show = !!currentPlace;
  linkLine.style.display = linkDot.style.display = show ? '' : 'none';
  if (!show) return;
  const r = card.getBoundingClientRect();
  const wide = innerWidth > 720;
  const ax = wide ? r.right - 24 : r.left + r.width / 2, ay = wide ? r.top + 24 : r.top;
  const s = currentPlace.station ? toScreen(currentPlace.pts.high.x, currentPlace.signY, currentPlace.pts.high.z) : toScreen(WX(currentPlace.x + 1.5), currentPlace.signY, WZ(currentPlace.y + 1));
  linkLine.setAttribute('x1', ax); linkLine.setAttribute('y1', ay);
  linkLine.setAttribute('x2', s.x); linkLine.setAttribute('y2', s.y);
  linkDot.setAttribute('cx', s.x); linkDot.setAttribute('cy', s.y);
}

// ── Main loop ──
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camFP && started ? (innerWidth < innerHeight ? 70 : 60) : innerWidth < innerHeight ? 45 : 35;   // portrait phones see a bit wider
  camera.updateProjectionMatrix();
  fx.setSize(renderer.getPixelRatio());
}
addEventListener('resize', resize);
resize();
// Start the camera already looking at Summer
controls.target.set(WX(player.x), groundY(player.x, player.y) + .8, WZ(player.y));
camera.position.set(WX(player.x) + 12, 16, WZ(player.y) + 18);
lastAz = controls.getAzimuthalAngle();
if (started && camFP) applyCam(true, true);   // v3.33 coming back to the island mid-visit: straight into first person

// merge the island's still bits (lamps, planters, vines, lily pads, rocks) into a few meshes
look.bake(island, new Set([...groundMeshes, ...fallBits.map(b => b.m)]), true);

// v3.23 GFX: automatic quality. Watches how long frames take; if the device struggles it steps down
// (sharpness → shadow refresh → shadow detail) and remembers the level for next time; if it is fast again, it steps back up.
// When nobody touches the island and nothing moves, it draws 30 frames a second instead of 60 (cooler iPad, longer battery).
const GFX_KEY = 'summerWorld.gfx', DPR = Math.min(devicePixelRatio, 2);
const GFX_LEVELS = [
  { pr: Math.min(DPR, small ? 1.5 : 2), every: 2, map: small ? 1024 : 2048 },
  { pr: Math.min(DPR, 1.5), every: 2, map: small ? 1024 : 2048 },
  { pr: Math.min(DPR, 1.25), every: 3, map: 1024 },
  { pr: 1, every: 4, map: 1024 },
];
const gfx = { level: 0, frames: 0, sum: 0, n: 0, slow: 0, fast: 0 };
try { gfx.level = Math.min(GFX_LEVELS.length - 1, Math.max(0, +localStorage.getItem(GFX_KEY) || 0)); } catch (e) {}
function setGfx(level) {
  gfx.level = level; const L = GFX_LEVELS[level];
  renderer.setPixelRatio(L.pr); resize();
  if (sun.shadow.mapSize.x !== L.map) { sun.shadow.mapSize.set(L.map, L.map); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  renderer.shadowMap.needsUpdate = true;
  fx.setOn(level === 0 && fxWanted()); fl.setGlint && fl.setGlint(fx.on ? 1 : 0);
  try { localStorage.setItem(GFX_KEY, String(level)); } catch (e) {}
}
setGfx(gfx.level);
function watchGfx(raw, force) {   // raw = real seconds since the last drawn frame
  if (!force && (document.hidden || raw > 1 || !started)) return;   // ignore tab switches (long gaps) and the start screen
  gfx.sum += raw; gfx.n++;
  if (gfx.sum < 3) return;
  const ms = gfx.sum / gfx.n * 1000; gfx.sum = gfx.n = 0;
  // too slow with the film look on: drop the film look first (and remember, so it does not flip on and off), then the rest
  if (ms > 26 && fx.on && FX_ASK !== '1') { gfx.slow = gfx.fast = 0; fxBad = true; try { localStorage.setItem('summerWorld.fxBad', '1'); } catch (e) {} setGfx(gfx.level); return; }
  if (ms > 26) { gfx.fast = 0; if (++gfx.slow >= 1 && gfx.level < GFX_LEVELS.length - 1) { gfx.slow = 0; setGfx(gfx.level + 1); } }
  else if (ms < 15) { gfx.slow = 0; if (++gfx.fast >= 4 && gfx.level > 0) { gfx.fast = 0; setGfx(gfx.level - 1); } }
  else gfx.slow = gfx.fast = 0;
}
const clock = new THREE.Clock();
let idleTick = false;
renderer.setAnimationLoop(() => {
  const idle = started && performance.now() - lastInput > 8000 && !player.moving && !player.fun && !trip && !player.ride;
  if (idle && (idleTick = !idleTick)) return;   // idle: skip every other frame (the clock keeps counting, so nothing slows down)
  const raw = clock.getDelta(), dt = Math.min(.05, raw), time = clock.elapsedTime;
  if (!idle) watchGfx(raw);
  update(dt, time);
  look.update(dt);
  fl.update(dt);
  if (++gfx.frames % GFX_LEVELS[gfx.level].every === 0 || idle) renderer.shadowMap.needsUpdate = true;
  if (fx.on) fx.render(); else renderer.render(scene, camera);
  updateOverlays();
});
addEventListener('pagehide', persist);
window.__worldReady = true;
document.getElementById('fallback').classList.remove('show');   // a slow connection may have shown it already
// Test hook (Playwright): change the sky instantly and read the state
window.__island = {
  bench: (n = 30, o = {}) => {   // debug: average ms to draw a frame (o.shadows=false, o.pr=…, o.every=2 → shadows every 2nd frame)
    const keep = { sh: renderer.shadowMap.enabled, pr: renderer.getPixelRatio(), au: renderer.shadowMap.autoUpdate };
    if (o.shadows === false) renderer.shadowMap.enabled = false;
    if (o.pr) renderer.setPixelRatio(o.pr);
    const every = o.every || 1;
    renderer.render(scene, camera); renderer.getContext().finish();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) { renderer.shadowMap.needsUpdate = i % every === 0; renderer.render(scene, camera); }
    renderer.getContext().finish();
    const ms = (performance.now() - t0) / n;
    renderer.shadowMap.enabled = keep.sh; renderer.setPixelRatio(keep.pr); renderer.shadowMap.autoUpdate = keep.au;
    return { ms, calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  },
  gfxFeed: (ms, n) => { for (let i = 0; i < n; i++) watchGfx(ms / 1000, true); return gfx.level; },   // debug: pretend n frames took ms each
  gfx: l => { if (l !== undefined) setGfx(l); return { level: gfx.level, pr: renderer.getPixelRatio(), map: sun.shadow.mapSize.x, every: GFX_LEVELS[gfx.level].every }; },
  perf: () => {   // debug: what is drawn, and what costs the most triangles
    const rows = [], tri = o => { const g = o.geometry; if (!g) return 0; const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3; return n * (o.isInstancedMesh ? o.count : 1); };
    scene.traverse(o => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) rows.push({ name: (o.parent && o.parent.name) || o.parent.type, type: o.type, tri: Math.round(tri(o)), cast: o.castShadow, vis: o.visible, transp: !!(o.material && o.material.transparent), mat: o.material && o.material.type }); });
    return { info: { ...renderer.info.render, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, programs: renderer.info.programs.length }, pr: renderer.getPixelRatio(), shadow: sun.shadow.mapSize.x, rows };
  },
  fun: () => player.fun && { t: player.fun.t, phase: player.fun.phase, dir: player.fun.dir, id: player.fun.r.id, balloonAt: balloon.at },
  setTime: h => { setTime(h); sky.hour = h; }, setWeather, setFestival, walkTo,
  snap: () => { sky.hour = sky.target; Object.assign(amt, weatherGoal()); },
  fxFrame: on => {   // v3.28 test: draw one frame with the film look on/off and return it as a PNG (plus the CSS sky colours)
    fx.setOn(on); fl.setGlint && fl.setGlint(on ? 1 : 0); controls.update();
    if (fx.on) fx.render(); else renderer.render(scene, camera);
    return { png: renderer.domElement.toDataURL('image/png'), top: '#' + skyTop.getHexString(), bottom: '#' + skyBottom.getHexString() };
  },
  calls: () => { renderer.render(scene, camera); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  state: () => ({ hour: sky.hour, weather: sky.weather, festival: sky.festival, amt: { ...amt }, player: { x: player.x, y: player.y, z: groundY(player.x, player.y), ride: player.ride && player.ride.stage, route: player.route.length }, umbrella: umbrella.visible, snowmen: snowmen.length, cam: { fp: camFP, started, d: +camera.position.distanceTo(controls.target).toFixed(2), y: +camera.position.y.toFixed(2) } }),
  train: () => ({ s: train.s, v: train.v, at: train.at, next: train.next, hold: train.hold, trip: trip && trip.stage, len: TRACK_LEN,
    stations: STATIONS.map(s => ({ id: s.id, door: s.door, s: s.s })), summer: summer.g.position.toArray() }),
  fast: (n, dt = .05) => { for (let i = 0; i < n; i++) update(dt, performance.now() / 1000 + i * dt); },   // run the world n steps without drawing
  ride: (a, b) => rideTrain(STATIONS.find(s => s.id === a), STATIONS.find(s => s.id === b)),
  grid: () => grid.map((row, y) => row.map((t, x) => STATIONS.some(s => s.door.x === x && s.door.y === y) ? 'S' : '.~#=T+F^LEP'[t] || '?').join('')).join('\n'),
  hunt: () => ({ hunt: JSON.parse(JSON.stringify(hunt)), open: arcadeOpen(), card: currentPlace && currentPlace.id }),
  unreachable: () => SPOTS.concat(STATIONS, CABS).filter(p => !bfs(Math.floor(SPAWN.x), Math.floor(SPAWN.y), (x, y) => x === p.door.x && y === p.door.y, (x, y, fx, fy) => blocked(x, y) || !canStep(fx, fy, x, y))).map(p => p.id),
  coins: () => coinMeshes.map(k => ({ x: k.c.x, y: k.c.y, p: k.m.getWorldPosition(new THREE.Vector3()).toArray(), r: k.m.geometry.parameters.radiusTop, glow: coinFace.emissive.getHexString(), edge: coinEdge.color.getHexString() })),   // debug: where the game coins float
  orbit: (az, pol, dist) => { camera.position.setFromSpherical(new THREE.Spherical(dist, pol, az)).add(controls.target); controls.update(); },
  look: (x, y, dist = 16) => { controls.target.set(WX(x), groundY(x, y) + .8, WZ(y)); camera.position.set(WX(x) + dist * .55, groundY(x, y) + dist * .75, WZ(y) + dist * .8); player.x = x; player.y = y; },
};

// Labels use the Thai web font — redraw them once it has loaded
if (document.fonts) document.fonts.load('700 56px "Noto Sans Thai"').then(() => {
  buildingGroups.forEach(g => {
    const p = g.userData.place, old = g.userData.label;
    const fresh = labelSprite(p.th, small ? .8 : .62);
    fresh.position.copy(old.position); fresh.userData.place = p;
    g.remove(old); g.add(fresh); g.userData.label = fresh;
  });
});
