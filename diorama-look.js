/* =========================================================
   diorama-look.js — the "miniature street" look for the island (floor 1, v3.0)
   ES module:  import { Diorama } from './diorama-look.js?v=3.0';
               const dio = Diorama(THREE, kit, look);
   A tiny hand-made town on a display base: busy little shophouses with awnings, shop signs, balconies,
   air-con boxes, water tanks and one giant mascot on every roof (what the house is about), power poles
   with sagging wires, cones, post boxes, vending machines, food carts and tuk-tuks.
   Everything is drawn in code (no image files):
     dio.shop(g, p, o)            a shophouse on a 3×2 lot (front = +z, door in the middle) → { top, eave, keep }
     dio.house(g, p, o)           v3.9: o.form = its own shape (school, dome, pagoda, barn, castle, mill…) → same result
     dio.mascot(kind, o)          the giant rooftop thing → { g, spin: [{ o, axis, speed }], hands }
     dio.pole(parent, x, y, z)    a concrete power pole → the two points where wires hang
     dio.wires(parent, spans)     every wire in one mesh: spans = [[a, b], ...] (Vector3s)
     dio.prop(kind, seed)         street bits: cone, postbox, vending, cart, tuktuk, bench, planter, bike, ac
     dio.plinth(w, d, depth)      the display base the town stands on
     dio.glow                     materials that light up at night (the island adds them to its night list)
   ========================================================= */
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function Diorama(THREE, kit, look) {
  const dio = { glow: [] };
  const { box, mat, shade } = kit;
  const cube = kit.cube;   // sharp box: cheaper, for the tiny bits
  const rng = look.rng;

  // ── small helpers ──
  const M = c => (typeof c === 'string' ? mat(c) : c);
  function mesh(g, geo, m, x = 0, y = 0, z = 0, shadow = true) {
    const o = new THREE.Mesh(geo, M(m)); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o;
  }
  const geoCache = {};
  const G = (key, make) => geoCache[key] || (geoCache[key] = make());
  const cylG = (rt, rb, h, seg = 14) => G(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  const sphG = (r, ws = 14, hs = 10) => G(`s${r}|${ws}`, () => new THREE.SphereGeometry(r, ws, hs));
  const cyl = (g, rt, rb, h, m, x, y, z, seg) => mesh(g, cylG(rt, rb, h, seg), m, x, y, z);
  const ball = (g, r, m, x, y, z, ws) => mesh(g, sphG(r, ws), m, x, y, z);
  const shiny = c => kit.shiny(c), chrome = c => kit.chrome(c);
  const PLASTER = c => kit.surface('plaster', c, [1.4, 1], { bump: .5 });
  const glowMat = (color, glow, o = {}) => {
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, emissive: glow, emissiveIntensity: 0, roughness: .5 }, o));
    dio.glow.push(m); return m;
  };

  // ── canvas pictures (signs, stripes) ──
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  const FONT = '"Noto Sans Thai","Fredoka","Apple Color Emoji","Segoe UI Emoji",sans-serif';
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  // a shop sign that lights up at night (the picture itself glows)
  function signMat(text, bg, fg, o = {}) {
    const W = o.w || 512, H = o.h || 128;
    const t = canvasTex(W, H, (g, w, h) => {
      g.fillStyle = shade(bg, .6); rr(g, 0, 0, w, h, 18); g.fill();
      g.fillStyle = bg; rr(g, 6, 6, w - 12, h - 12, 14); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; rr(g, 14, 14, w - 28, h - 28, 10); g.stroke();
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = o.size || h * .5; g.font = `900 ${size}px ${FONT}`;
      while (g.measureText(text).width > w - 50 && size > 12) { size -= 2; g.font = `900 ${size}px ${FONT}`; }
      g.fillText(text, w / 2, h / 2 + size * .06);
    });
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, roughness: .55 });
    dio.glow.push(m); return m;
  }
  // a tall hanging sign: an emoji on top, a coloured band below
  function bladeMat(emoji, bg) {
    const t = canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = '#fff'; rr(g, 0, 0, w, h, 10); g.fill();
      g.fillStyle = bg; rr(g, 5, 5, w - 10, h - 10, 8); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 40, 26, 0, 7); g.fill();
      g.font = `36px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emoji, w / 2, 42);
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (let i = 0; i < 5; i++) g.fillRect(16, 86 + i * 32, w - 32, 10);
    });
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, roughness: .5 });
    dio.glow.push(m); return m;
  }
  const stripeCache = {};
  function stripeMat(a, b) {
    const k = a + b;
    if (stripeCache[k]) return stripeCache[k];
    const t = canvasTex(128, 32, (g, w, h) => {
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, h); }
      g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 5, w, 5);
    });
    return (stripeCache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .85 }));
  }
  // corrugated metal shutter (ribs)
  const shutterMat = (() => {
    const t = canvasTex(32, 64, (g, w, h) => {
      for (let y = 0; y < h; y += 8) { g.fillStyle = '#d7dadf'; g.fillRect(0, y, w, 5); g.fillStyle = '#9aa1aa'; g.fillRect(0, y + 5, w, 3); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2);
    return new THREE.MeshStandardMaterial({ map: t, roughness: .5, metalness: .4, envMapIntensity: .8 });
  })();

  // ── plants ──
  const LEAF = ['#5fa64a', '#4f9a45', '#6fb552', '#3f8a44'];
  function potPlant(g, x, y, z, s = 1, seed = 1) {
    const r = rng(seed);
    cyl(g, .09 * s, .07 * s, .14 * s, ['#c46a3e', '#e7e2d8', '#5d7f9a'][Math.floor(r() * 3)], x, y + .07 * s, z, 10);
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) ball(g, (.08 + r() * .05) * s, LEAF[Math.floor(r() * 4)], x + (r() - .5) * .1 * s, y + (.17 + r() * .1) * s, z + (r() - .5) * .1 * s, 8);
  }
  function hedgeBox(g, w, x, y, z) {
    box(g, w, .16, .2, kit.surface('wood', '#7a5236', [1, 1]), x, y + .08, z);
    for (let i = 0; i < Math.round(w / .12); i++) ball(g, .085, LEAF[i % 4], x - w / 2 + .06 + i * .12, y + .2, z, 8);
  }

  // ── street furniture ──
  dio.ac = function (g, x, y, z, ry = 0) {        // air-con box with a fan grille
    const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.y = ry; g.add(a);
    box(a, .38, .26, .16, '#eceef0', 0, 0, 0);
    const f = mesh(a, cylG(.09, .09, .02, 16), '#7d858f', -.06, 0, .08); f.rotation.x = Math.PI / 2;
    box(a, .08, .2, .02, '#b8bec6', .12, 0, .085, false);
    box(a, .03, .05, .2, '#8a9099', -.15, -.15, -.02, false); box(a, .03, .05, .2, '#8a9099', .15, -.15, -.02, false);
    return a;
  };
  function waterTank(g, x, y, z) {                 // stainless water tank on a little stand (very Thai)
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, .04, .25, .04, '#6b7178', x + a * .16, y + .12, z + b * .16));
    box(g, .44, .04, .44, '#6b7178', x, y + .26, z);
    cyl(g, .22, .22, .55, chrome('#d9dde2'), x, y + .55, z, 18);
    cyl(g, .23, .23, .03, chrome('#b9bfc6'), x, y + .4, z, 18);
    cyl(g, .23, .23, .03, chrome('#b9bfc6'), x, y + .7, z, 18);
    cyl(g, .12, .22, .1, chrome('#e4e7ea'), x, y + .87, z, 18);
  }
  function antenna(g, x, y, z) {
    box(g, .025, .7, .025, '#555b63', x, y + .35, z, false);
    [.5, .6, .68].forEach((h, i) => cube(g, .4 - i * .1, .02, .02, '#555b63', x, y + h, z, false));
  }
  function railing(g, w, x, y, z, color = '#3f5d55') {
    cube(g, w, .04, .04, color, x, y + .32, z);
    cube(g, w, .03, .03, color, x, y + .12, z, false);
    const n = Math.round(w / .16);
    for (let i = 0; i <= n; i++) cube(g, .025, .32, .025, color, x - w / 2 + i * w / n, y + .16, z, false);
  }

  // ── The shophouse ──
  // o: { floors (2|3), wall, wall2 (upper floors), accent, awning [a, b], sign, signBg, signFg, blade (emoji), mascot,
  //      seed, glass (window material that glows at night), lamp (door lamp material), tile (visor colour) }
  dio.shop = function (g, p, o = {}) {
    const r = rng(o.seed || 7);
    const floors = o.floors || 2, H1 = 1.05, HU = .92;
    const wall = o.wall || p.color, accent = o.accent || p.roof;
    const wall2 = o.wall2 || '#' + new THREE.Color(wall).lerp(new THREE.Color('#fff8ec'), .35).getHexString();   // upper floors a little lighter
    const keep = [];
    // pavement plinth + kerb
    box(g, 2.96, .12, 1.96, kit.surface('stone', '#cfc8bb', [3, 2], { bump: .6 }), 0, .06, 0);
    // ── ground floor: the shop ──
    const gf = PLASTER(wall), up = PLASTER(wall2);
    box(g, 2.7, H1, 1.7, gf, 0, .12 + H1 / 2, 0);
    box(g, 2.74, .14, 1.74, kit.surface('stone', '#6d655c', [3, 1]), 0, .19, 0);         // dark skirting
    box(g, 2.36, .86, .06, '#3a302b', 0, .58, .84);                                              // shopfront recess
    const glass = o.glass || look.glassMat();
    [-.78, .78].forEach(x => {
      box(g, .66, .5, .03, glass, x, .62, .875);
      box(g, .72, .05, .06, '#f4ede0', x, .9, .88, false); box(g, .72, .05, .06, '#f4ede0', x, .35, .88, false);
      [-.35, .35].forEach(dx => box(g, .05, .55, .06, '#f4ede0', x + dx, .62, .88, false));
      // goods in the window
      const rr2 = rng((o.seed || 7) + x * 10);
      for (let i = 0; i < 4; i++) cube(g, .1, .08 + rr2() * .12, .05, ['#ffd23f', '#ff8fbf', '#7fd0f2', '#9fe8da', '#ffffff'][Math.floor(rr2() * 5)], x - .22 + i * .15, .42 + .05, .83, false);
    });
    look.door(g, 0, .12, .86, { w: .5, h: .82, color: shade(accent, .85), frame: '#f4ede0', lamp: o.lamp });
    box(g, 2.36, .14, .07, shutterMat, 0, 1.0, .86);                                              // rolled-up shutter box
    // striped awning sloping out over the pavement
    const aw = box(g, 2.6, .04, .52, stripeMat(...(o.awning || [accent, '#fff7ea'])), 0, 1.08, 1.06, true);
    aw.rotation.x = .38;
    for (let i = 0; i < 10; i++) {                                                                // scalloped edge
      const t = mesh(g, G('awTri', () => new THREE.ConeGeometry(.13, .1, 3)), i % 2 ? '#fff7ea' : (o.awning ? o.awning[0] : accent), -1.17 + i * .26, .93, 1.3, false);
      t.rotation.set(Math.PI, 0, 0); t.scale.z = .25;
    }
    // shop sign board on the first-floor front
    const signY = .12 + H1 + .24;
    box(g, 2.36, .4, .08, signMat(o.sign || p.th, o.signBg || accent, o.signFg || '#ffffff'), 0, signY, .9);
    box(g, 2.44, .05, .12, '#3b3330', 0, signY + .22, .9, false);
    // slab between floors
    box(g, 2.82, .07, 1.82, kit.surface('stone', '#e9e3d6', [3, 1]), 0, .12 + H1, 0);

    // ── upper floors ──
    let y = .12 + H1 + .035;
    const side = r() < .5 ? -1 : 1;                 // which side the stair tower stands on
    const balconyFloor = 1 + Math.floor(r() * (floors - 1));
    for (let f = 1; f < floors; f++) {
      const over = f === 1 ? .06 : 0;               // the first floor juts out a little over the shop
      const w = f === floors - 1 && floors > 2 ? 2.4 : 2.7;
      const bx = (2.7 - w) / 2 * -side;
      box(g, w, HU, 1.7 + over, up, bx, y + HU / 2, over / 2);
      const fz = .85 + over;
      const wy = y + (f === 1 ? .55 : .45);
      const nW = w > 2.5 ? 2 : 2;
      for (let k = 0; k < nW; k++) {
        const wx = bx + (k ? .62 : -.62);
        look.window(g, wx, wy, fz + .01, { glass, w: .5, h: .42, frame: o.frame || '#f6f0e4', shutters: r() < .35 ? shade(accent, .9) : null });
      }
      if (f === balconyFloor) {
        box(g, w - .2, .06, .34, kit.surface('stone', '#e2dccf', [2, 1]), bx, y + .02, fz + .17);
        railing(g, w - .2, bx, y + .05, fz + .32, o.rail || '#3f5d55');
        potPlant(g, bx - w / 2 + .3, y + .05, fz + .17, 1.1, o.seed + f);
        potPlant(g, bx + w / 2 - .3, y + .05, fz + .17, .9, o.seed + f * 3);
        // laundry line or a bench
        if (r() < .5) { cube(g, w - .4, .01, .01, '#ddd', bx, y + .62, fz + .3, false); ['#ff8fbf', '#7fd0f2', '#ffd23f'].forEach((c, i) => cube(g, .12, .16, .01, c, bx - .4 + i * .35, y + .53, fz + .3, false)); }
      } else {
        hedgeBox(g, .5, bx - .62, wy - .34, fz + .12);
      }
      dio.ac(g, bx + side * (w / 2 - .1), y + .25, fz + .1);
      y += HU;
      box(g, w + .06, .06, 1.76 + over, kit.surface('stone', '#e9e3d6', [3, 1]), bx, y, over / 2);
    }
    const roofY = y + .03;
    // tiled visor over the top floor's windows (the pink/red tiles of a street corner)
    const tile = o.tile || '#d9765f';
    const vis = box(g, 2.86, .06, .5, look.roofMat(tile), 0, roofY - .12, 1.02);
    vis.rotation.x = .5;
    // drain pipe down the front corner
    box(g, .06, roofY - .1, .06, '#8d949b', side * -1.33, roofY / 2, .86, false);
    // vertical hanging sign
    const blade = box(g, .07, .9, .24, bladeMat(p.emoji, o.signBg || accent), -side * 1.48, .12 + H1 + .55, .55);
    void blade;
    box(g, .3, .04, .04, '#3b3330', -side * 1.36, .12 + H1 + 1.02, .55, false);

    // ── roof: parapet, stair tower with a little tiled roof, water tank, antenna, plants ──
    box(g, 2.8, .2, .08, up, 0, roofY + .1, .87);
    box(g, 2.8, .2, .08, up, 0, roofY + .1, -.87);
    [-1, 1].forEach(s => box(g, .08, .2, 1.74, up, s * 1.36, roofY + .1, 0));
    const tx = side * .85, tz = -.4;
    box(g, .9, .7, .8, gf, tx, roofY + .35, tz);
    box(g, .3, .55, .02, shade(accent, .7), tx - side * .15, roofY + .3, tz + .41, false);
    look.roof(g, { color: tile, wall: wall, y: roofY + .7, w: 1.05, d: .95, h: .32, ridge: 'x', wallW: .9, wallD: .8 });
    waterTank(g, side * .95, roofY, .5);
    antenna(g, tx + side * .25, roofY + 1.02, tz - .1);
    potPlant(g, -side * 1.1, roofY, -.65, 1.2, (o.seed || 1) + 9);

    // ── the giant rooftop mascot ──
    let mascotTop = roofY + .4;
    let hands = null;
    if (o.mascot) {
      const ms = dio.mascot(o.mascot, { color: accent, wall });
      const K = 1.35;                                // big, so you can tell the houses apart from far away
      ms.g.position.set(-side * .5, roofY, .05); ms.g.scale.setScalar(K);
      g.add(ms.g);
      mascotTop = roofY + ms.h * K;
      ms.spin.forEach(s => keep.push(s.o));
      if (ms.hands) { hands = ms.hands; keep.push(hands.hour, hands.minute); }
      g.userData.spin = ms.spin;
    }
    return { top: Math.max(mascotTop, roofY + 1.4), eave: roofY, keep, hands };
  };

  // ── Giant rooftop mascots (each says what the house is about) ──
  dio.mascot = function (kind, o = {}) {
    const g = new THREE.Group(), spin = [];
    let h = 1.2, hands = null;
    const c = o.color || '#e63946';
    const face = (grp, y, z, s = 1) => {      // two dot eyes + a smile
      [-1, 1].forEach(k => ball(grp, .045 * s, '#2b2118', k * .12 * s, y, z, 8));
      const sm = mesh(grp, G('smile', () => new THREE.TorusGeometry(.07, .018, 6, 12, Math.PI)), '#2b2118', 0, y - .07 * s, z, false);
      sm.rotation.z = Math.PI; sm.scale.setScalar(s);
      [-1, 1].forEach(k => { const b = ball(grp, .04 * s, '#ff9db5', k * .2 * s, y - .06 * s, z - .01, 8); b.scale.z = .4; });
    };
    switch (kind) {
      case 'pencil': {           // 📝 a giant pencil leaning on a graduation cap
        const p = new THREE.Group(); p.rotation.z = -.5; p.position.set(-.1, .15, 0); g.add(p);
        mesh(p, cylG(.16, .16, 1.0, 6), '#ffd23f', 0, .6, 0);
        mesh(p, cylG(.165, .165, .14, 6), chrome('#c9ced6'), 0, 1.15, 0);
        mesh(p, cylG(.16, .16, .14, 6), '#ff8fbf', 0, 1.27, 0);
        mesh(p, G('pTip', () => new THREE.ConeGeometry(.16, .3, 6)), '#f2d2a9', 0, -.05, 0).rotation.x = Math.PI;
        mesh(p, G('pLead', () => new THREE.ConeGeometry(.05, .1, 6)), '#2b2118', 0, -.17, 0).rotation.x = Math.PI;
        box(g, .7, .06, .7, '#23324d', .35, .32, .05).rotation.y = .5;
        cyl(g, .2, .22, .22, '#23324d', .35, .18, .05);
        box(g, .02, .25, .02, '#ffd23f', .62, .2, .25, false);
        h = 1.3; break;
      }
      case 'book': {             // 📚 a big open book with a bookmark
        [-1, 1].forEach(s => { const b = box(g, .55, .07, .75, s < 0 ? c : shade(c, .85), s * .29, .5, 0); b.rotation.z = s * -.25; const pg = box(g, .5, .05, .7, '#fffaf0', s * .27, .55, 0); pg.rotation.z = s * -.25; });
        box(g, .08, .45, .08, '#7a5236', 0, .22, 0);
        box(g, .05, .3, .01, '#e63946', .1, .45, .36, false);
        h = 1.0; break;
      }
      case 'bubble': {           // 🗣️ a speech bubble saying กา
        const b = ball(g, .48, '#ffffff', 0, .75, 0, 20); b.scale.set(1.2, .9, .45);
        const tail = mesh(g, G('bTail', () => new THREE.ConeGeometry(.14, .3, 8)), '#ffffff', -.3, .28, 0); tail.rotation.z = 2.6;
        const t = canvasTex(256, 128, (gg, w, hh) => { gg.fillStyle = '#e3793a'; gg.font = `900 92px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('กา', w / 2, hh / 2 + 6); });
        const lbl = mesh(g, G('bLbl', () => new THREE.PlaneGeometry(.8, .4)), new THREE.MeshBasicMaterial({ map: t, transparent: true }), 0, .76, .22, false);
        void lbl; h = 1.3; break;
      }
      case 'lantern': {          // 🏮 two big red lanterns on a beam
        box(g, 1.3, .07, .07, '#5a2a1a', 0, 1.1, 0);
        [-.38, .38].forEach((x, i) => {
          box(g, .02, .14, .02, '#5a2a1a', x, 1.0, 0, false);
          const l = ball(g, .26, glowMat('#e63946', '#ff4a2a'), x, .72 - i * .08, 0, 16); l.scale.y = .85;
          cyl(g, .12, .12, .06, '#ffd23f', x, .95 - i * .08, 0, 12); cyl(g, .12, .12, .06, '#ffd23f', x, .5 - i * .08, 0, 12);
          box(g, .03, .16, .03, '#ffd23f', x, .38 - i * .08, 0, false);
        });
        [-.6, .6].forEach(x => box(g, .07, 1.1, .07, '#5a2a1a', x, .55, 0));
        h = 1.2; break;
      }
      case 'rocket': {           // 🚀 a rocket ready to go
        const rk = new THREE.Group(); g.add(rk);
        cyl(rk, .22, .25, .9, '#f4f6fa', 0, .75, 0, 16);
        mesh(rk, G('rNose', () => new THREE.ConeGeometry(.22, .4, 16)), c, 0, 1.4, 0);
        const win = mesh(rk, cylG(.09, .09, .04, 16), look.glassMat(), 0, .9, .23); win.rotation.x = Math.PI / 2;
        mesh(rk, G('rRing', () => new THREE.TorusGeometry(.09, .025, 8, 16)), c, 0, .9, .24);
        [0, 1, 2].forEach(i => { const f = box(rk, .05, .32, .26, c, Math.cos(i * 2.09) * .24, .36, Math.sin(i * 2.09) * .24); f.rotation.y = -i * 2.09; });
        mesh(rk, cylG(.12, .16, .14, 12), '#4a4f63', 0, .24, 0);
        const flame = mesh(rk, G('rFl', () => new THREE.ConeGeometry(.12, .3, 10)), glowMat('#ffb347', '#ff7a1a'), 0, .04, 0, false); flame.rotation.x = Math.PI;
        h = 1.65; break;
      }
      case 'clock': {            // 🕐 a big clock face (the hands show the island's time)
        const fr = mesh(g, cylG(.5, .5, .1, 28), c, 0, .7, 0); fr.rotation.x = Math.PI / 2;
        const fc = mesh(g, cylG(.43, .43, .11, 28), '#fffaf0', 0, .7, .005); fc.rotation.x = Math.PI / 2;
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; cube(g, .035, i % 3 ? .05 : .09, .02, '#3b2a1a', Math.sin(a) * .36, .7 + Math.cos(a) * .36, .07, false).rotation.z = -a; }
        const hand = (len, w) => { const pv = new THREE.Group(); pv.position.set(0, .7, .08); g.add(pv); box(pv, w, len, .02, '#3b2a1a', 0, len / 2 - .03, 0, false); return pv; };
        hands = { hour: hand(.22, .05), minute: hand(.32, .035) };
        box(g, .08, .25, .08, '#5a3b2a', 0, .1, 0);
        ball(g, .05, '#ffd23f', 0, .7, .1, 8);
        h = 1.25; break;
      }
      case 'numbers': {          // 🔢 stacked number blocks 1 2 3
        [['1', '#ff6b6b', -.3, .2], ['2', '#4dabf7', .3, .2], ['3', '#ffd23f', 0, .6]].forEach(([n, col, x, y]) => {
          const t = canvasTex(64, 64, (gg) => { gg.fillStyle = col; gg.fillRect(0, 0, 64, 64); gg.fillStyle = '#fff'; gg.font = `900 48px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText(n, 32, 35); });
          const m = new THREE.MeshStandardMaterial({ map: t, roughness: .6 });
          box(g, .4, .4, .4, m, x, y, 0);
        });
        h = 1.0; break;
      }
      case 'dice': {             // 🎲 a big spinning die
        const d = new THREE.Group(); d.position.y = .55; d.rotation.set(.5, .6, 0); g.add(d);
        box(d, .6, .6, .6, '#ffffff', 0, 0, 0);
        const dot = (x, y, z) => ball(d, .06, c, x, y, z, 8);
        dot(0, 0, .3); dot(-.15, .3, -.15); dot(.15, .3, .15); dot(.3, .15, .15); dot(.3, 0, 0); dot(.3, -.15, -.15);
        spin.push({ o: d, axis: 'y', speed: .6 }); h = 1.05; break;
      }
      case 'coin': {             // 🪙 a giant gold coin that turns
        const cn = new THREE.Group(); cn.position.y = .62; g.add(cn);
        const t = canvasTex(128, 128, (gg) => { gg.fillStyle = '#f5c242'; gg.fillRect(0, 0, 128, 128); gg.strokeStyle = '#c9932a'; gg.lineWidth = 8; gg.beginPath(); gg.arc(64, 64, 52, 0, 7); gg.stroke(); gg.fillStyle = '#b8781a'; gg.font = `900 70px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('฿', 64, 68); });
        const face2 = new THREE.MeshStandardMaterial({ map: t, metalness: .6, roughness: .35, envMapIntensity: 1.3 }), rim = chrome('#e0a93a');
        const co = mesh(cn, G('coinG', () => new THREE.CylinderGeometry(.45, .45, .1, 32)), [rim, face2, face2], 0, 0, 0); co.rotation.x = Math.PI / 2;
        box(g, .1, .2, .1, '#5a3b2a', 0, .08, 0);
        spin.push({ o: cn, axis: 'y', speed: 1.2 }); h = 1.15; break;
      }
      case 'basket': {           // 🛒 a shopping basket full of fruit
        box(g, .9, .4, .6, c, 0, .3, 0);
        box(g, .8, .06, .5, shade(c, .7), 0, .52, 0, false);
        [-1, 1].forEach(s => { const hd = mesh(g, G('bHd', () => new THREE.TorusGeometry(.22, .03, 8, 16, Math.PI)), '#3b3330', s * .2, .5, 0); hd.rotation.y = Math.PI / 2; });
        [['#e63946', -.25, 0], ['#ffd23f', 0, .1], ['#5fa64a', .25, -.05], ['#ff8a3c', .1, -.12]].forEach(([col, x, z]) => ball(g, .14, col, x, .62, z, 12));
        h = 1.0; break;
      }
      case 'chicken': {          // 🐔 a big round friendly hen
        const b = ball(g, .42, '#ffffff', 0, .5, 0, 18); b.scale.set(1, .95, .9);
        const hd = ball(g, .26, '#ffffff', .1, .98, .1, 16); void hd;
        [0, 1, 2].forEach(i => ball(g, .07, '#e63946', .05 + i * .07, 1.24 - (i === 1 ? -.03 : 0), .1, 8));
        const bk = mesh(g, G('beak', () => new THREE.ConeGeometry(.06, .14, 8)), '#ff9f1c', .1, .95, .38); bk.rotation.x = Math.PI / 2;
        [-1, 1].forEach(k => ball(g, .035, '#2b2118', .1 + k * .1, 1.02, .32, 8));
        [-1, 1].forEach(k => { const w = ball(g, .2, '#f4ede0', k * .4, .55, 0, 12); w.scale.set(.4, .8, .9); });
        h = 1.35; break;
      }
      case 'robot': {            // 🤖 a giant robot head
        box(g, .8, .65, .6, '#c9d2dc', 0, .55, 0);
        box(g, .62, .3, .03, '#23324d', 0, .6, .31, false);
        [-1, 1].forEach(k => ball(g, .07, glowMat('#7fe3ff', '#38c8ff'), k * .15, .62, .33, 10));
        box(g, .25, .04, .02, '#7fe3ff', 0, .48, .32, false);
        [-1, 1].forEach(k => cyl(g, .1, .1, .1, '#ff8a3c', k * .45, .55, 0, 12).rotation.z = Math.PI / 2);
        box(g, .04, .3, .04, '#8a9099', 0, 1.0, 0, false);
        ball(g, .07, glowMat('#ff4d4d', '#ff2a2a'), 0, 1.18, 0, 10);
        box(g, .4, .2, .3, '#8a9099', 0, .12, 0);
        h = 1.3; break;
      }
      case 'mic': {              // 📒 a microphone on a little stage + a notebook
        box(g, .9, .1, .6, '#c9385f', 0, .05, 0);
        box(g, .04, .7, .04, '#3b3330', -.15, .45, 0);
        const head = ball(g, .14, chrome('#c9ced6'), -.15, .88, 0, 14); head.scale.y = 1.2;
        const nb = box(g, .45, .06, .55, '#ffd23f', .22, .35, .05); nb.rotation.set(-.9, .2, 0);
        box(g, .4, .07, .5, '#fffaf0', .22, .36, .07).rotation.set(-.9, .2, 0);
        h = 1.15; break;
      }
      case 'chest': {            // 🏆 a treasure chest with gold peeking out
        box(g, .8, .42, .52, kit.surface('wood', '#9a5a2e', [1, 1]), 0, .25, 0);
        const lid = new THREE.Group(); lid.position.set(0, .46, -.26); lid.rotation.x = -.6; g.add(lid);
        box(lid, .82, .14, .54, kit.surface('wood', '#8a4f28', [1, 1]), 0, .07, .27);
        [-.3, .3].forEach(x => { box(g, .06, .44, .54, chrome('#e0a93a'), x, .25, 0); box(lid, .06, .15, .56, chrome('#e0a93a'), x, .07, .27); });
        for (let i = 0; i < 7; i++) ball(g, .08, chrome('#ffd23f'), -.25 + i * .08, .5 + (i % 2) * .04, (i % 3 - 1) * .1, 10);
        box(g, .1, .12, .04, chrome('#e0a93a'), 0, .36, .27, false);
        h = 1.05; break;
      }
      case 'palette': {          // 🎨 a paint palette with blobs and a brush
        const pl = ball(g, .5, kit.surface('wood', '#e4c08f', [1, 1]), 0, .55, 0, 20); pl.scale.set(1, 1, .12);
        ['#e63946', '#ffd23f', '#4dabf7', '#5fa64a', '#b26bff'].forEach((col, i) => { const a = .6 + i * .9; ball(g, .09, shiny(col), Math.cos(a) * .3, .55 + Math.sin(a) * .3, .06, 10); });
        const br = new THREE.Group(); br.position.set(.35, .4, .12); br.rotation.z = .7; g.add(br);
        cyl(br, .03, .03, .7, '#7a5236', 0, .35, 0, 8); cyl(br, .045, .03, .12, chrome('#c9ced6'), 0, .74, 0, 8);
        mesh(br, G('brTip', () => new THREE.ConeGeometry(.045, .16, 8)), '#e63946', 0, .88, 0);
        box(g, .08, .2, .08, '#5a3b2a', 0, .07, 0);
        h = 1.15; break;
      }
      case 'joystick': {         // 🛗 an arcade joystick + buttons (the way to the Arcade)
        box(g, 1.0, .3, .6, '#3b4256', 0, .2, 0);
        cyl(g, .05, .05, .4, '#2b2118', -.25, .55, 0, 10);
        ball(g, .13, shiny('#e63946'), -.25, .78, 0, 14);
        ['#ffd23f', '#4dabf7', '#5fa64a'].forEach((col, i) => cyl(g, .07, .07, .08, glowMat(col, col), .1 + i * .15, .39, i % 2 ? .1 : -.05, 12));
        h = 1.0; break;
      }
      case 'bulb': {             // 💡 electricity: a giant light bulb that glows
        const b = ball(g, .36, glowMat('#fff3b0', '#ffd23f', { roughness: .2 }), 0, .82, 0, 20); b.scale.y = 1.1;
        cyl(g, .17, .2, .22, chrome('#c9ced6'), 0, .38, 0, 14);
        [0, 1, 2].forEach(i => cyl(g, .19, .19, .03, chrome('#9aa1aa'), 0, .3 + i * .07, 0, 14));
        cyl(g, .08, .12, .1, '#3b3330', 0, .22, 0, 10);
        const fil = mesh(g, G('fil', () => new THREE.TorusGeometry(.09, .015, 6, 16, Math.PI)), glowMat('#ff9a3c', '#ff7a1a'), 0, .78, 0, false); void fil;
        h = 1.3; break;
      }
      case 'puzzle': {           // 🧩 two giant jigsaw pieces clicked together + a question mark
        const piece = (x, col, knobSide) => {
          box(g, .5, .5, .16, col, x, .55, 0);
          ball(g, .1, shiny(col), x + knobSide * .27, .55, 0, 12);     // the knob that sticks out
          ball(g, .1, shiny(col), x, .82, 0, 12);
        };
        piece(-.27, '#3b7dd8', 1); piece(.27, '#f6c445', 0);
        const q = mesh(g, G('qhook', () => new THREE.TorusGeometry(.13, .045, 8, 18, Math.PI * 1.4)), shiny('#e8553e'), 0, 1.22, .02, false);
        q.rotation.z = -Math.PI * .45;
        box(g, .07, .12, .07, '#e8553e', .0, 1.03, .02, false);
        ball(g, .05, shiny('#e8553e'), 0, .9, .1, 10);
        h = 1.45; break;
      }
      case 'gear': {             // ⚙️ two big interlocking gears that turn
        const mk = (r, teeth, col, x, y, sp) => {
          const gr = new THREE.Group(); gr.position.set(x, y, 0); g.add(gr);
          const body = mesh(gr, cylG(r, r, .14, 24), shiny(col), 0, 0, 0); body.rotation.x = Math.PI / 2;
          for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2; box(gr, .1, .12, .14, shiny(col), Math.cos(a) * (r + .04), Math.sin(a) * (r + .04), 0, false).rotation.z = a; }
          const hub = mesh(gr, cylG(r * .3, r * .3, .18, 16), chrome('#c9ced6'), 0, 0, 0); hub.rotation.x = Math.PI / 2;
          spin.push({ o: gr, axis: 'z', speed: sp });
        };
        mk(.38, 12, '#ff8a3c', -.2, .7, .8);
        mk(.24, 8, '#4dabf7', .38, .42, -1.27);
        box(g, .08, .4, .08, '#5a3b2a', -.2, .2, -.1);
        h = 1.2; break;
      }
      case 'drop': {             // 💧 a giant water drop with a face, and a tap
        const d = ball(g, .4, shiny('#4dabf7'), 0, .6, 0, 20); d.scale.set(1, 1.05, .85);
        const tip = mesh(g, G('dTip', () => new THREE.ConeGeometry(.33, .5, 20)), shiny('#4dabf7'), 0, 1.06, 0); void tip;
        face(g, .62, .35);
        box(g, .5, .08, .08, chrome('#c9ced6'), .55, .9, 0); cyl(g, .05, .05, .2, chrome('#c9ced6'), .78, .82, 0, 10);
        h = 1.4; break;
      }
      case 'weather': {          // 🌦️ a sun with a cloud, and a spinning wind cup
        const s = ball(g, .3, glowMat('#ffd23f', '#ffb000'), -.18, .85, 0, 16); void s;
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; box(g, .06, .16, .04, '#ffb000', -.18 + Math.cos(a) * .43, .85 + Math.sin(a) * .43, 0, false).rotation.z = a - Math.PI / 2; }
        [[.15, .6, .22], [.4, .62, .2], [.28, .75, .22], [.02, .58, .16]].forEach(([x, y, rr3]) => ball(g, rr3, '#ffffff', x, y, .12, 14));
        box(g, .04, .55, .04, '#5a6470', .55, .28, -.15);
        const cup = new THREE.Group(); cup.position.set(.55, .58, -.15); g.add(cup);
        for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; box(cup, .26, .02, .02, '#5a6470', Math.cos(a) * .13, 0, Math.sin(a) * .13, false).rotation.y = -a; ball(cup, .06, '#e63946', Math.cos(a) * .26, 0, Math.sin(a) * .26, 8); }
        spin.push({ o: cup, axis: 'y', speed: 3 });
        h = 1.3; break;
      }
      case 'speaker': {          // 🔊 a big speaker with music notes
        box(g, .7, .9, .45, '#3b4256', 0, .5, 0);
        const cone1 = mesh(g, cylG(.24, .24, .05, 20), '#23293a', 0, .38, .23); cone1.rotation.x = Math.PI / 2;
        const cone2 = mesh(g, cylG(.12, .12, .05, 16), '#23293a', 0, .76, .23); cone2.rotation.x = Math.PI / 2;
        ball(g, .08, chrome('#c9ced6'), 0, .38, .25, 10); ball(g, .05, chrome('#c9ced6'), 0, .76, .25, 8);
        const note = (x, y, col) => { ball(g, .08, shiny(col), x, y, .1, 10).scale.set(1.2, .9, .8); box(g, .03, .3, .03, col, x + .07, y + .15, .1, false); };
        note(.55, .9, '#ff8fbf'); note(-.5, 1.0, '#ffd23f');
        h = 1.25; break;
      }
      case 'heart': {            // 🫀 v3.19 Body House: a big smiling heart that beats, with a stethoscope
        const hg = new THREE.Group(); hg.position.y = .62; g.add(hg);
        [-1, 1].forEach(k => ball(hg, .26, shiny('#e8553e'), k * .17, .1, 0, 18));
        const tip = mesh(hg, G('heartTip', () => new THREE.ConeGeometry(.37, .5, 18)), shiny('#e8553e'), 0, -.2, 0);
        tip.rotation.z = Math.PI; tip.scale.z = .7;
        face(hg, .06, .24, 1);
        const st = mesh(g, G('steth', () => new THREE.TorusGeometry(.38, .03, 6, 20, Math.PI)), chrome('#9aa1aa'), 0, .5, .05, false);
        st.rotation.z = Math.PI;
        ball(g, .07, chrome('#c9ced6'), 0, .1, .1, 10);
        spin.push({ o: hg, axis: 'y', speed: .5 });
        h = 1.1; break;
      }
      case 'abc': {              // 🔤 v3.19 English House: A B C letter blocks
        [['A', '#e8553e', -.3, .2], ['B', '#3b7dd8', .3, .2], ['C', '#5bb36a', 0, .6]].forEach(([n, col, x, y]) => {
          const t = canvasTex(64, 64, (gg) => { gg.fillStyle = col; gg.fillRect(0, 0, 64, 64); gg.fillStyle = '#fff'; gg.font = `900 48px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText(n, 32, 35); });
          box(g, .4, .4, .4, new THREE.MeshStandardMaterial({ map: t, roughness: .6 }), x, y, 0);
        });
        h = 1.0; break;
      }
      case 'recycle': {          // ♻️ v3.19 Safe & Green House: a green recycling bin with a turning ♻ sign + a little traffic light
        cyl(g, .26, .22, .6, shiny('#3f9e54'), -.15, .3, 0, 16);
        cyl(g, .29, .29, .07, shiny('#2f7d3d'), -.15, .63, 0, 16);
        const t = canvasTex(64, 64, (gg) => { gg.fillStyle = '#ffffff'; gg.beginPath(); gg.arc(32, 32, 30, 0, Math.PI * 2); gg.fill(); gg.fillStyle = '#3f9e54'; gg.font = `900 46px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('♻', 32, 35); });
        const sign = new THREE.Group(); sign.position.set(-.15, 1.0, 0); g.add(sign);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(.24, 24), new THREE.MeshStandardMaterial({ map: t, roughness: .6, side: THREE.DoubleSide })); sign.add(disc);
        spin.push({ o: sign, axis: 'y', speed: .8 });
        box(g, .05, .8, .05, '#3b4256', .32, .4, 0);
        box(g, .18, .42, .14, '#23293a', .32, .95, 0);
        ['#e8553e', '#f6c445', '#5bb36a'].forEach((col, i) => ball(g, .05, glowMat(col, col), .32, 1.08 - i * .13, .08, 8));
        h = 1.25; break;
      }
      default: h = .5;
    }
    return { g, spin, hands, h };
  };

  // ── Power pole (concrete) with a cross arm, insulators and sometimes a transformer ──
  dio.pole = function (parent, x, y, z, seed = 1, H = 3.1) {
    const r = rng(seed), g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
    cyl(g, .055, .08, H, '#b9b4ab', 0, H / 2, 0, 8);
    const ry = r() * Math.PI; g.rotation.y = ry;
    box(g, .9, .06, .06, '#8b8478', 0, H - .25, 0);
    [-.38, .38].forEach(dx => cyl(g, .025, .025, .08, '#f4ede0', dx, H - .18, 0, 6));
    if (r() < .35) { cyl(g, .12, .12, .3, '#7d858f', .14, H - .7, 0, 10); box(g, .05, .05, .2, '#7d858f', .07, H - .7, 0, false); }
    box(g, .2, .28, .04, '#e9e2d3', 0, 1.3, .07, false);       // a little notice
    const a = new THREE.Vector3(-.38, H - .14, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(g.position);
    const b = new THREE.Vector3(.38, H - .14, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(g.position);
    return [a, b];
  };
  // every wire as one mesh (sagging curves)
  dio.wires = function (parent, spans, color = '#2b2f36') {
    const geos = [];
    spans.forEach(([a, b, sagK = 1]) => {
      const mid = a.clone().lerp(b, .5); mid.y -= (.15 + a.distanceTo(b) * .06) * sagK;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      geos.push(new THREE.TubeGeometry(curve, 10, .013, 3, false));
    });
    if (!geos.length) return null;
    const m = new THREE.Mesh(mergeGeometries(geos), mat(color));
    parent.add(m); return m;
  };

  // ── Street props ──
  dio.prop = function (kind, seed = 1) {
    const g = new THREE.Group(), r = rng(seed);
    switch (kind) {
      case 'cone': {
        for (let i = 0; i < 1 + Math.floor(r() * 3); i++) {
          const x = (r() - .5) * .6, z = (r() - .5) * .6;
          box(g, .2, .03, .2, '#e8641e', x, .015, z);
          mesh(g, G('tCone', () => new THREE.ConeGeometry(.08, .3, 10)), '#ff7a2a', x, .17, z);
          mesh(g, cylG(.055, .066, .05, 10), '#ffffff', x, .17, z);
        }
        break;
      }
      case 'postbox': {
        cyl(g, .14, .14, .55, shiny('#d6282b'), 0, .32, 0, 14);
        const top = ball(g, .14, shiny('#d6282b'), 0, .6, 0, 14); top.scale.y = .5;
        box(g, .16, .03, .05, '#2b2118', 0, .5, .13, false);
        box(g, .1, .1, .02, '#ffffff', 0, .36, .14, false);
        break;
      }
      case 'vending': {
        const c = ['#e63946', '#2a7de1', '#22a55b'][Math.floor(r() * 3)];
        box(g, .5, .9, .4, shiny(c), 0, .45, 0);
        box(g, .38, .45, .02, glowMat('#dfe8f0', '#ffffff'), 0, .58, .2, false);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) cube(g, .06, .1, .02, ['#ffd23f', '#ff8fbf', '#7fd0f2', '#ffffff'][(i + j) % 4], -.12 + j * .08, .44 + i * .13, .215, false);
        box(g, .3, .08, .03, '#2b2118', 0, .16, .2, false);
        break;
      }
      case 'cart': {             // street food cart with a big umbrella
        box(g, .8, .45, .45, kit.surface('wood', '#c47a45', [1, 1]), 0, .45, 0);
        box(g, .84, .05, .5, '#e9e2d3', 0, .7, 0);
        box(g, .5, .25, .3, look.glassMat(), .1, .85, 0);
        [-1, 1].forEach(s => { const w = mesh(g, cylG(.14, .14, .05, 14), '#3b3330', s * .3, .14, .25); w.rotation.x = Math.PI / 2; });
        box(g, .03, 1.1, .03, '#ddd', -.3, 1.0, 0);
        const um = mesh(g, G('umb', () => new THREE.ConeGeometry(.6, .25, 8)), stripeMat('#e63946', '#fff7ea'), -.3, 1.55, 0);
        um.rotation.y = .3;
        for (let i = 0; i < 3; i++) ball(g, .05, '#ffb347', -.15 + i * .12, .78, .1, 8);
        break;
      }
      case 'tuktuk': {           // a little three-wheeled taxi
        const c = ['#2a7de1', '#22a55b', '#e63946'][Math.floor(r() * 3)];
        box(g, .5, .32, .8, shiny(c), 0, .32, 0);
        box(g, .42, .3, .45, '#2b2f36', 0, .63, -.12);
        box(g, .56, .05, .9, shiny('#ffd23f'), 0, .82, -.05);
        [-.25, .25].forEach(x => box(g, .04, .32, .04, '#c9ced6', x, .64, .34, false));
        box(g, .5, .25, .03, look.glassMat(), 0, .66, .37);
        const wl = (x, z) => { const w = mesh(g, cylG(.12, .12, .07, 14), '#2b2118', x, .12, z); w.rotation.z = Math.PI / 2; };
        wl(0, .38); wl(-.26, -.28); wl(.26, -.28);
        ball(g, .05, glowMat('#fff6d8', '#ffe08a'), 0, .4, .42, 8);
        break;
      }
      case 'bench': {
        box(g, .8, .05, .25, kit.surface('wood', '#b07a4a', [1, 1]), 0, .3, 0);
        box(g, .8, .2, .04, kit.surface('wood', '#b07a4a', [1, 1]), 0, .45, -.12);
        [-.35, .35].forEach(x => box(g, .04, .3, .22, '#3b3330', x, .15, 0, false));
        break;
      }
      case 'planter': {
        box(g, .7, .3, .35, kit.surface('stone', '#d9d2c3', [1, .5]), 0, .15, 0);
        for (let i = 0; i < 5; i++) ball(g, .1 + r() * .05, LEAF[Math.floor(r() * 4)], -.24 + i * .12, .34 + r() * .06, (r() - .5) * .1, 8);
        if (r() < .6) for (let i = 0; i < 3; i++) ball(g, .045, ['#ff8fbf', '#ffd166', '#ffffff'][i], -.15 + i * .15, .44, .1, 6);
        break;
      }
      case 'bike': {
        [-1, 1].forEach(s => { const w = mesh(g, G('bW', () => new THREE.TorusGeometry(.14, .02, 6, 16)), '#2b2118', s * .25, .16, 0); void w; });
        const c = ['#e63946', '#2a7de1', '#ffd23f'][Math.floor(r() * 3)];
        box(g, .5, .03, .03, c, 0, .28, 0, false).rotation.z = .1;
        box(g, .03, .25, .03, c, -.08, .25, 0, false);
        box(g, .14, .03, .06, '#2b2118', -.08, .4, 0, false);
        box(g, .03, .28, .03, c, .22, .3, 0, false);
        box(g, .03, .03, .25, '#2b2118', .22, .45, 0, false);
        box(g, .18, .1, .14, '#c9a46a', .32, .36, 0, false);
        break;
      }
      case 'spirit': {           // a tiny Thai spirit house on a post
        box(g, .1, .6, .1, '#e9e2d3', 0, .3, 0);
        box(g, .4, .05, .4, '#e9e2d3', 0, .62, 0);
        box(g, .26, .22, .22, '#f5d27a', 0, .76, 0);
        look.roof(g, { color: '#c9433a', wall: '#f5d27a', y: .87, w: .36, d: .32, h: .18, ridge: 'z', trim: false });
        ball(g, .03, '#e63946', .12, .66, .12, 6); ball(g, .03, '#ffd23f', -.12, .66, .12, 6);
        break;
      }
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  };

  // ── The display base: a thick slab with rounded corners, a soil band and a dark lacquered body ──
  dio.plinth = function (w, d, depth = 2.4) {
    const g = new THREE.Group();
    const soil = kit.surface('rock', '#8a6a45', [w / 4, .4], { bump: 1.5 });
    const body = new THREE.MeshStandardMaterial({ color: '#3a3433', roughness: .45, metalness: .05, envMapIntensity: .8 });
    const trim = new THREE.MeshStandardMaterial({ color: '#efe6d4', roughness: .6 });
    const slab = (ww, dd, h, y, m, r = .35) => { const o = new THREE.Mesh(kit.roundGeo(ww, h, dd, r), m); o.scale.set(ww, h, dd); o.position.y = y; o.receiveShadow = true; g.add(o); return o; };
    slab(w + .1, d + .1, .5, -.25, soil, .12);
    slab(w + .5, d + .5, depth, -.5 - depth / 2, body, .45);
    slab(w + .7, d + .7, .14, -.5 - depth + .07, trim, .1);
    slab(w + .56, d + .56, .08, -.46, trim, .06);
    return g;
  };

  // ── Underside of the floating island (v3.1: the camera can now turn below the island) ──
  // A rounded-rectangle slab of soil that tapers into a rocky point, in layers of earth and stone,
  // with roots, hanging vines, glowing crystals and a few little rocks floating beside it.
  // Returns { g, floaters } — the island bobs the floaters gently.
  dio.floatBase = function (w, d, depth = 13) {
    const g = new THREE.Group(), floaters = [];
    const r = rng(77);
    const RINGS = 9, SEG = 56;
    const shape = (t, a, b) => {                      // superellipse: a rounded rectangle
      const c = Math.cos(t), s = Math.sin(t), n = .3;
      return [a * Math.sign(c) * Math.abs(c) ** n, b * Math.sign(s) * Math.abs(s) ** n];
    };
    const LAYER = ['#a87a4c', '#bf8f5e', '#d2a673', '#e0cfae', '#cdbfa6', '#dccfb6', '#bdb09c', '#a99d8b', '#958a7b', '#82786b'];
    const pos = [], colr = [], idx = [], cc = new THREE.Color();
    const ringY = k => -.5 - depth * (k / RINGS) ** 1.05;
    for (let k = 0; k <= RINGS; k++) {
      const f = k / RINGS, sc = k === 0 ? 1 : Math.max(.05, 1 - f ** 1.5 * .95);   // steep earthy sides first, then a rocky point
      const jig = k === 0 ? 0 : .12 + f * .25;
      for (let i = 0; i < SEG; i++) {
        const t = i / SEG * Math.PI * 2;
        const wob = 1 + jig * (Math.sin(t * 5 + k * 1.7) * .35 + Math.sin(t * 11 + k * 3.1) * .2 + (r() - .5) * .3);
        const [x, z] = shape(t, (w / 2 + .3) * sc * wob, (d / 2 + .3) * sc * wob);
        pos.push(x, ringY(k) + (k && k < RINGS ? (r() - .5) * .5 : 0), z);
        cc.set(LAYER[Math.min(LAYER.length - 1, k)]).multiplyScalar(.9 + r() * .2);
        colr.push(cc.r, cc.g, cc.b);
      }
    }
    for (let k = 0; k < RINGS; k++) for (let i = 0; i < SEG; i++) {
      const a = k * SEG + i, b = k * SEG + (i + 1) % SEG, c2 = a + SEG, e = b + SEG;
      idx.push(a, b, c2, b, e, c2);   // outward-facing
    }
    const tip = pos.length / 3; pos.push(0, ringY(RINGS) - 1.4, 0); cc.set('#4a433c'); colr.push(cc.r, cc.g, cc.b);
    for (let i = 0; i < SEG; i++) idx.push(RINGS * SEG + i, RINGS * SEG + (i + 1) % SEG, tip);
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    geo.setIndex(idx);
    geo = geo.toNonIndexed(); geo.computeVertexNormals();     // flat facets: chunky carved rock
    const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true, emissive: '#2a2018', emissiveIntensity: 1 }));
    rock.receiveShadow = true; g.add(rock);
    // a band of soil under the grass edge
    const band = new THREE.Mesh(kit.roundGeo(w + .5, .7, d + .5, .2), kit.surface('rock', '#7a5a3a', [w / 4, .4], { bump: 1.5 }));
    band.scale.set(w + .5, .7, d + .5); band.position.y = -.4; g.add(band);

    // hanging roots and vines round the edge, under the soil band
    const ROOT = mat('#5b4330'), VINE = mat('#4f8f3a'), LEAF = mat('#6ab04c');
    for (let i = 0; i < 46; i++) {
      const t = r() * Math.PI * 2, out = 1.03 + r() * .03;                   // hanging off the rim, just outside the rock
      const [x, z] = shape(t, (w / 2 + .3) * out, (d / 2 + .3) * out);
      const vine = r() < .4, len = vine ? 1.6 + r() * 2.4 : .8 + r() * 1.6;
      const m = mesh(g, cylG(vine ? .05 : .09, .015, len, 5), vine ? VINE : ROOT, x, -.8 - len / 2, z, false);
      m.rotation.set((r() - .5) * .5, 0, (r() - .5) * .5);
      if (vine) for (let k = 0; k < 3; k++) { const l = mesh(g, sphG(.13, 6, 4), LEAF, x + (r() - .5) * .2, -.9 - len * (k + 1) / 4, z + (r() - .5) * .2, false); l.scale.set(1, .6, 1); }
    }
    // glowing crystal clusters poking out of the underside
    const CRYS = ['#7fe3ff', '#c39bff', '#ff9ed2', '#9dffc9'];
    const oct = G('crys', () => new THREE.OctahedronGeometry(.5, 0));
    for (let i = 0; i < 22; i++) {
      const k = 2 + Math.floor(r() * 6), f = k / RINGS, sc = (1 - f ** 1.5 * .95) * (1.12 + f * .2);   // poking out of the rock face
      const t = r() * Math.PI * 2, [x, z] = shape(t, (w / 2 + .3) * sc, (d / 2 + .3) * sc);
      const col = CRYS[i % CRYS.length], m = glowMat(col, col, { roughness: .2, metalness: .1 });
      for (let j = 0; j < 3; j++) {
        const c = mesh(g, oct, m, x + (r() - .5) * .6, ringY(k) - .2, z + (r() - .5) * .6, false);
        c.scale.set(.35 + r() * .2, .8 + r() * .7, .35 + r() * .2);
        c.rotation.set(Math.PI + (r() - .5) * .8, r() * 3, (r() - .5) * .8);
      }
    }
    // little rocks floating beside the island, each with a tuft of grass and a tree or a crystal
    [[-w / 2 - 3.5, -3, d / 4, 1.6], [w / 2 + 3, -4.5, -d / 5, 1.2], [w / 4, -7, d / 2 + 3, 1.0], [-w / 3, -8.5, -d / 2 - 2.5, 1.3]].forEach(([x, y, z, s], i) => {
      const f = new THREE.Group(); f.position.set(x, y, z); f.scale.setScalar(s);
      const body = mesh(f, G('flt', () => { const c = new THREE.ConeGeometry(1, 2.2, 7, 1); c.rotateX(Math.PI); return c.toNonIndexed(); }), new THREE.MeshStandardMaterial({ color: '#8a7f72', roughness: .95, flatShading: true }), 0, -1.1, 0);
      body.rotation.y = i;
      mesh(f, cylG(1.02, 1, .25, 7), '#6aab45', 0, .1, 0);
      if (i % 2 === 0) { mesh(f, cylG(.08, .1, .6, 6), '#6b4a2f', 0, .5, 0); mesh(f, sphG(.45, 10, 8), '#5f9e3f', 0, 1.0, 0); }
      else { const col = CRYS[i], c = mesh(f, oct, glowMat(col, col, { roughness: .2 }), 0, .7, 0); c.scale.set(.3, .7, .3); }
      g.add(f); floaters.push({ g: f, y, ph: i * 1.7 });
    });
    // merge the still parts (one mesh per material); each floating rock is merged on its own so it can bob
    look.bake(g, new Set(floaters.map(f => f.g)));
    floaters.forEach(f => look.bake(f.g));
    return { g, floaters };
  };

  // ════════ v3.9: every house has its own SHAPE (the user found the shophouses too alike) ════════
  // dio.house(g, p, o): o.form picks the shape below (no form, or 'shop' → the classic shophouse).
  // Every shape stands on the same 3×2 lot (front = +z, door in the middle) and returns { top, eave, keep, hands }.
  const B = .12;                                   // top of the pavement
  const coneG = (r, h, seg) => G(`k${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  const pyrG = G('pyr', () => new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4));   // square base 1×1
  const cone = (g, r, h, m, x, y, z, seg = 16) => mesh(g, coneG(r, h, seg), m, x, y + h / 2, z);
  function pyramid(g, w, d, h, m, x, y, z) { const o = mesh(g, pyrG, M(m), x, y + h / 2, z); o.scale.set(w, h, d); return o; }
  function at(g, x, y, z, ry = 0) { const s = new THREE.Group(); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); return s; }
  const stoneM = c => kit.surface('stone', c, [2, 1], { bump: .6 });
  const GOLD = () => chrome('#e8c35a');
  let clearGlass;
  const glassClear = () => clearGlass || (clearGlass = new THREE.MeshStandardMaterial({ color: '#bfe6ff', roughness: .05, metalness: .2, transparent: true, opacity: .35 }));
  function board(g, p, o, w, x, y, z) { box(g, w, .32, .07, signMat(o.sign || p.th, o.signBg || o.accent, '#ffffff'), x, y, z); }
  function win(g, o, x, y, z, w = .42, h = .42, ry = 0) { look.window(g, x, y, z, { glass: o.glass, w, h, ry, frame: o.frame || '#f6f0e4' }); }
  function door(g, o, x, z, w = .5, h = .7, y = B) { look.door(g, x, y, z, { w, h, color: shade(o.accent, .85), frame: '#f4ede0', lamp: o.lamp }); }
  function flag(g, x, y, z, h, c) { box(g, .04, h, .04, '#c9ced6', x, y + h / 2, z, false); box(g, .45, .28, .02, c, x + .24, y + h - .16, z, false); }
  function crenel(g, m, w, x, y, z, along = 'x') {  // castle teeth along the top of a wall
    const n = Math.max(2, Math.round(w / .3));
    for (let i = 0; i < n; i++) { const t = -w / 2 + (i + .5) * w / n; along === 'x' ? box(g, .17, .2, .2, m, x + t, y + .1, z) : box(g, .2, .2, .17, m, x, y + .1, z + t); }
  }
  function extrudeX(shapePts, len, m, g, x, y, z) {  // a side profile [[z, y], ...] pulled out along x (centred)
    const s = new THREE.Shape(shapePts.map(([a, b]) => new THREE.Vector2(a, b)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(len / 2, 0, 0);
    return mesh(g, geo, m, x, y, z);
  }
  const numMats = {};
  const numMat = (n, col) => numMats[n + col] || (numMats[n + col] = new THREE.MeshStandardMaterial({ roughness: .55, map: canvasTex(128, 128, (gg, w, h) => {
    gg.fillStyle = col; gg.fillRect(0, 0, w, h); gg.strokeStyle = 'rgba(255,255,255,.7)'; gg.lineWidth = 8; gg.strokeRect(8, 8, w - 16, h - 16);
    gg.fillStyle = '#fff'; gg.font = `900 84px ${FONT}`; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText(n, w / 2, h / 2 + 6);
  }) }));

  const FORMS = {
    school(g, p, o) {         // 📝 long two-storey school, porch, bell tower, flag pole
      const wall = PLASTER(o.wall), H = 1.9;
      box(g, 2.8, H, 1.4, wall, 0, B + H / 2, 0);
      box(g, 2.86, .07, 1.46, '#f4ede0', 0, B + .97, 0);
      [-1.05, -.55, .55, 1.05].forEach(x => { win(g, o, x, B + .55, .71, .34, .42); win(g, o, x, B + 1.45, .71, .34, .42); });
      [-.42, .42].forEach(x => cyl(g, .06, .06, .95, '#f4ede0', x, B + .475, .9, 10));
      look.roof(at(g, 0, 0, .78), { color: o.tile, wall: o.wall, y: B + .95, w: 1.05, d: .45, h: .3, ridge: 'z', wallW: .95, wallD: .4 });
      door(g, o, 0, .71);
      board(g, p, o, .66, 0, B + 1.45, .74);
      look.roof(g, { color: o.tile, wall: o.wall, y: B + H, w: 3.05, d: 1.75, h: .6, ridge: 'x', wallW: 2.8, wallD: 1.4 });
      box(g, .5, .6, .5, wall, 0, B + H + .6, 0);
      box(g, .3, .32, .52, '#3a302b', 0, B + H + .66, 0, false);
      ball(g, .1, GOLD(), 0, B + H + .62, 0, 10);
      pyramid(g, .72, .72, .5, look.roofMat(o.tile), 0, B + H + .9, 0);
      flag(g, 1.32, B, .82, 2.5, o.accent);
      return { eave: B + H, top: B + H + 1.4 };
    },
    dome(g, p, o) {           // 📚 round library with a big dome and a columned porch
      const wall = PLASTER(o.wall), H = 1.45, R = .82, cz = -.15;
      cyl(g, R, R, H, wall, 0, B + H / 2, cz, 18);
      cyl(g, R + .06, R + .06, .1, '#f4ede0', 0, B + H, cz, 18);
      [-1.15, 1.15, -2.1, 2.1].forEach(a => win(g, o, Math.sin(a) * (R + .01), B + .75, cz + Math.cos(a) * (R + .01), .28, .5, a));
      mesh(g, G('dome', () => new THREE.SphereGeometry(R, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2)), shiny(o.accent), 0, B + H + .05, cz);
      cyl(g, .13, .15, .3, '#f4ede0', 0, B + H + R + .15, cz, 10);
      cone(g, .17, .32, GOLD(), 0, B + H + R + .3, cz, 10);
      box(g, 1.75, .08, .5, stoneM('#e9e3d6'), 0, B + .04, .76);
      [-.64, -.22, .22, .64].forEach(x => cyl(g, .07, .08, 1.12, '#fbf6ec', x, B + .64, .88, 10));
      box(g, 1.75, .22, .42, '#f4ede0', 0, B + 1.3, .78);
      board(g, p, o, 1.3, 0, B + 1.3, 1.0);
      look.roof(at(g, 0, 0, .78), { color: o.accent, wall: '#fbf6ec', y: B + 1.41, w: 1.85, d: .5, h: .34, ridge: 'z', wallW: 1.75, wallD: .42 });
      door(g, o, 0, .67, .5, .8);
      return { eave: B + H, top: B + H + R + .7 };
    },
    cottage(g, p, o) {        // 🗣️ storybook cottage: very steep roof, chimney, flower boxes, picket fence
      const wall = PLASTER(o.wall);
      box(g, 2.3, 1.1, 1.3, wall, 0, B + .55, -.1);
      [-1.12, -.4, .4, 1.12].forEach(x => box(g, .07, 1.1, .03, '#6b4630', x, B + .55, .56, false));
      box(g, 2.3, .07, .03, '#6b4630', 0, B + 1.05, .56, false);
      [-.76, .76].forEach(x => {
        win(g, o, x, B + .62, .56, .4, .4);
        box(g, .5, .1, .14, '#7a5236', x, B + .34, .63);
        for (let i = 0; i < 4; i++) ball(g, .055, ['#ff8fbf', '#ffd23f', '#ff6b6b', '#c58fff'][i], x - .18 + i * .12, B + .43, .64, 8);
      });
      door(g, o, 0, .56, .46, .62);
      board(g, p, o, .62, 0, B + .88, .6);
      look.roof(g, { color: o.tile, wall: o.wall, y: B + 1.1, w: 2.6, d: 1.75, h: 1.25, ridge: 'x', wallW: 2.3, wallD: 1.3 });
      [-1, 1].forEach(s => { const w = mesh(g, cylG(.17, .17, .04, 16), o.glass, s * 1.16, B + 1.5, -.1); w.rotation.z = Math.PI / 2; const f = mesh(g, G('rimT', () => new THREE.TorusGeometry(.18, .035, 6, 16)), '#f6f0e4', s * 1.18, B + 1.5, -.1); f.rotation.y = Math.PI / 2; });
      box(g, .32, 1.2, .32, stoneM('#a0523d'), -.7, B + 1.9, -.35);
      box(g, .4, .08, .4, '#6d655c', -.7, B + 2.52, -.35);
      [[-1.42, -.36], [.36, 1.42]].forEach(([a, b]) => {
        for (let x = a; x <= b + .001; x += .153) cube(g, .05, .3, .03, '#fffaf0', x, B + .15, .9, false);
        cube(g, b - a, .04, .03, '#fffaf0', (a + b) / 2, B + .2, .89, false);
      });
      return { eave: B + 1.1, top: B + 2.4 };
    },
    pagoda(g, p, o) {         // 🏮 three-tier pagoda with flared roofs and red lanterns
      const wallM = PLASTER(o.wall), red = '#c9433a';
      let y = B;
      [[2.3, 1.5, .95], [1.7, 1.1, .7], [1.15, .8, .6]].forEach(([w, d, h], i) => {
        box(g, w, h, d, wallM, 0, y + h / 2, 0);
        [-1, 1].forEach(sx => [-1, 1].forEach(sz => cyl(g, .06, .06, h, red, sx * (w / 2 + .02), y + h / 2, sz * (d / 2 + .02), 8)));
        if (i) win(g, o, 0, y + h * .5, d / 2 + .01, .34, .3);
        y += h;
        look.roof(g, { color: o.tile, y, w: w + .6, d: d + .6, h: .35, ridge: 'both' });
        [-1, 1].forEach(sx => [-1, 1].forEach(sz => ball(g, .05, GOLD(), sx * (w + .6) / 2, y + .02, sz * (d + .6) / 2, 8)));
        y += .3;
      });
      const s = y + .05;
      cyl(g, .03, .03, .55, GOLD(), 0, s + .27, 0, 8);
      [.15, .3, .45].forEach((k, i) => ball(g, .09 - i * .02, GOLD(), 0, s + k, 0, 10));
      door(g, o, 0, .76, .5, .6);
      board(g, p, o, 1.1, 0, B + .78, .79);
      [-1.18, 1.18].forEach(x => { box(g, .02, .14, .02, '#5a2a1a', x, B + .86, .92, false); const l = ball(g, .13, glowMat('#e63946', '#ff4a2a'), x, B + .7, .92, 12); l.scale.y = .85; });
      return { eave: B + .95, top: s + .6 };
    },
    rocket(g, p, o) {         // 🚀 mission control with a radar dish + a real rocket on its pad and gantry
      const wall = PLASTER(o.wall);
      box(g, 1.5, 1.05, 1.4, wall, -.65, B + .525, 0);
      box(g, 1.56, .08, 1.46, '#e9e3d6', -.65, B + 1.05, 0);
      door(g, o, -.45, .71, .44, .6);
      win(g, o, -1.12, B + .5, .71, .26, .34);
      board(g, p, o, 1.3, -.65, B + .86, .74);
      cyl(g, .05, .05, .4, '#8d949b', -.9, B + 1.27, -.2, 8);
      const dish = mesh(g, G('dish', () => new THREE.SphereGeometry(.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6)), shiny('#eef1f5'), -.9, B + 1.62, -.2);
      dish.rotation.x = Math.PI - .55; dish.material.side = THREE.DoubleSide;
      const rx = .78, y0 = B + .16;
      cyl(g, .62, .7, .16, stoneM('#9aa0a6'), rx, B + .08, 0, 18);
      cyl(g, .18, .26, .25, chrome('#8d949b'), rx, y0 + .125, 0, 12);
      cyl(g, .3, .3, 1.7, shiny('#f6f7f9'), rx, y0 + .25 + .85, 0, 18);
      cyl(g, .305, .305, .14, shiny(o.accent), rx, y0 + .7, 0, 18);
      cone(g, .3, .62, shiny(o.accent), rx, y0 + 1.95, 0, 18);
      ball(g, .11, o.glass, rx, y0 + 1.5, .27, 12).scale.z = .45;
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + Math.PI / 3; box(g, .05, .5, .34, shiny(o.accent), rx + Math.sin(a) * .34, y0 + .5, Math.cos(a) * .34).rotation.y = a; }
      box(g, .16, 2.7, .16, '#e63946', 1.38, B + 1.35, -.5);
      for (let k = 0; k < 6; k++) cube(g, .2, .04, .2, '#ffffff', 1.38, B + .3 + k * .42, -.5, false);
      box(g, .5, .07, .07, '#e63946', 1.15, B + 1.95, -.32).rotation.y = -.6;
      return { eave: B + 1.05, top: B + 2.8 };
    },
    tower(g, p, o) {          // 🕐 a tall clock tower over a little hall
      const wall = PLASTER(o.wall), H = 3.0, w = 1.1, z0 = -.3;
      box(g, w, H, w, wall, 0, B + H / 2, z0);
      [1.0, 2.0].forEach(h => box(g, w + .08, .08, w + .08, '#f4ede0', 0, B + h, z0));
      win(g, o, 0, B + 1.5, z0 + w / 2 + .01, .24, .45);
      box(g, 2.6, .85, .65, wall, 0, B + .425, .57);
      box(g, 2.7, .08, .75, '#e9e3d6', 0, B + .88, .57);
      door(g, o, 0, .9, .44, .68);
      [-.85, .85].forEach(x => win(g, o, x, B + .45, .9, .34, .34));
      board(g, p, o, 1.5, 0, B + 1.08, .88);
      pyramid(g, 1.35, 1.35, .9, look.roofMat(o.tile), 0, B + H, z0);
      ball(g, .08, GOLD(), 0, B + H + .95, z0, 10);
      return { eave: B + .9, top: B + H + 1.05, m: [0, B + 2.5 - .7 * .85, z0 + w / 2 + .01, .85] };
    },
    blocks(g, p, o) {         // 🔢 a stack of giant toy number blocks
      const cols = ['#ff6b6b', '#4dabf7', '#ffd23f', '#69db7c', '#c58fff', '#ff922b'];
      box(g, .98, 1, .98, shiny(cols[1]), 0, B + .5, -.1);
      [[-1, '1', 0, 0], [1, '2', 2, 0]].forEach(([x, n, c]) => box(g, .98, 1, .98, numMat(n, cols[c]), x, B + .5, -.1));
      [[-.5, '3', 3, .15], [.5, '4', 4, -.12]].forEach(([x, n, c, r]) => box(g, .98, .98, .98, numMat(n, cols[c]), x, B + 1.49, -.1).rotation.y = r);
      box(g, .98, .98, .98, numMat('5', cols[5]), 0, B + 2.47, -.1).rotation.y = .3;
      door(g, o, 0, .4, .44, .6);
      board(g, p, o, .82, 0, B + .82, .42);
      return { eave: B + 1, top: B + 3.0 };
    },
    tent(g, p, o) {           // 🎲 a striped round picnic tent with a pennant
      const st = stripeMat(o.accent, '#fff7ea');
      cyl(g, .95, .95, .9, st, 0, B + .45, -.05, 16);
      cone(g, 1.18, 1.2, st, 0, B + .9, -.05, 16);
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, t = mesh(g, coneG(.12, .14, 3), i % 2 ? '#fff7ea' : o.accent, Math.sin(a) * 1.17, B + .84, -.05 + Math.cos(a) * 1.17, false); t.rotation.set(Math.PI, -a, 0); }
      flag(g, 0, B + 2.05, -.05, .6, '#ffd23f');
      door(g, o, 0, .86, .5, .6);
      board(g, p, o, .9, 0, B + .78, .9);
      return { eave: B + .9, top: B + 2.7, m: [1.12, B, .62, .5] };
    },
    bank(g, p, o) {           // 🏦 a stone bank: steps, six columns and a triangle pediment
      const st = stoneM(o.wall);
      [[2.8, .85], [2.6, .78], [2.4, .71]].forEach(([w, z], i) => box(g, w, .09, .3 + (2 - i) * .1, stoneM('#e9e3d6'), 0, B + .045 + i * .09, z - .05));
      box(g, 2.4, 1.5, 1.15, st, 0, B + .27 + .75, -.3);
      for (let i = 0; i < 6; i++) cyl(g, .085, .1, 1.3, '#fbf6ec', -1.1 + i * .44, B + .27 + .65, .62, 12);
      box(g, 2.75, .24, 1.8, '#f4ede0', 0, B + 1.69, -.05);
      board(g, p, o, 1.8, 0, B + 1.69, .87);
      look.roof(g, { color: '#e9e3d6', wall: '#fbf6ec', y: B + 1.81, w: 2.85, d: 1.85, h: .5, ridge: 'z', wallW: 2.7, wallD: 1.75 });
      door(g, o, 0, .29, .62, .95, B + .27);
      return { eave: B + 1.8, top: B + 2.3, m: [0, B + 2.2, 0, .8] };
    },
    barn(g, p, o) {           // 🌾 red barn with a gambrel roof, big X door and a silo
      const red = PLASTER(o.wall);
      box(g, 2.0, 1.1, 1.5, red, -.35, B + .55, 0);
      look.gambrel(at(g, -.35, 0, 0), { y: B + 1.1, L: 1.75, hw: 1.12, h: .95, color: o.tile, wallMat: red, wallL: 1.5, wallHW: 1.0, turn: true });
      door(g, o, -.35, .76, .74, .85);
      [.83, -.83].forEach(r => cube(g, .06, 1.05, .03, '#fffaf0', -.35, B + .45, .84, false).rotation.z = r);
      win(g, o, -.35, B + 1.45, .76, .34, .28);
      board(g, p, o, .78, -.35, B + 1.02, .8);
      cyl(g, .38, .38, 2.0, stoneM('#d9d4c9'), 1.05, B + 1.0, -.2, 14);
      [.5, 1.0, 1.5].forEach(h => cyl(g, .395, .395, .05, '#8d949b', 1.05, B + h, -.2, 14));
      mesh(g, G('silo', () => new THREE.SphereGeometry(.4, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)), shiny('#8d949b'), 1.05, B + 2.0, -.2);
      return { eave: B + 1.1, top: B + 2.5, m: [-.35, B + 1.95, 0, .7] };
    },
    factory(g, p, o) {        // 🤖 a factory with a saw-tooth roof, a striped chimney and a roll-up door
      const wall = PLASTER(o.wall);
      box(g, 2.7, 1.3, 1.5, wall, 0, B + .65, -.15);
      box(g, 2.72, .12, 1.52, stripeMat('#ffd23f', '#2b2f36'), 0, B + 1.25, -.15);
      box(g, .9, .74, .04, shutterMat, -.68, B + .37, .61);
      door(g, o, .62, .61, .42, .62);
      board(g, p, o, 2.0, 0, B + .98, .63);
      for (let i = 0; i < 2; i++) {
        const x0 = -.15 + i * .72;
        const tooth = new THREE.Mesh(G('tooth', () => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(.72, 0), new THREE.Vector2(0, .5)]), { depth: 1.5, bevelEnabled: false })), mat('#8d949b'));
        tooth.position.set(x0, B + 1.31, -.9); tooth.castShadow = true; g.add(tooth);
        box(g, .03, .44, 1.44, o.glass, x0 - .005, B + 1.31 + .24, -.15, false);
      }
      cyl(g, .15, .19, 1.5, stoneM('#a0523d'), 1.15, B + 1.31 + .75, -.65, 12);
      [.1, .3].forEach(k => cyl(g, .155, .155, .1, k > .2 ? '#ffffff' : '#e63946', 1.15, B + 2.6 - k, -.65, 12));
      return { eave: B + 1.3, top: B + 2.8, m: [-.75, B + 1.31, -.15, .75] };
    },
    stage(g, p, o) {          // 📒 a little theatre: red curtains, a gold frame and a lit-up arch
      const wall = PLASTER(o.wall);
      box(g, 2.7, 1.6, 1.25, wall, 0, B + .8, -.3);
      box(g, 2.8, 1.9, .12, PLASTER(shade(o.wall, .92)), 0, B + .95, .38);
      box(g, 1.8, 1.05, .03, stripeMat('#c0392b', '#a52a2a'), 0, B + .78, .45);
      [[0, B + 1.32, 1.9, .07], [0, B + .24, 1.9, .07]].forEach(([x, y, w, h]) => box(g, w, h, .06, GOLD(), x, y, .46, false));
      [-.93, .93].forEach(x => box(g, .07, 1.1, .06, GOLD(), x, B + .78, .46, false));
      box(g, 2.2, .24, .45, kit.surface('wood', '#7a5236', [2, 1]), 0, B + .12, .72);
      door(g, o, 0, .47, .48, .62, B + .24);
      board(g, p, o, 1.6, 0, B + 1.6, .46);
      const arch = mesh(g, G('arch', () => new THREE.CylinderGeometry(.95, .95, .14, 22, 1, false, -Math.PI / 2, Math.PI)), shiny(o.accent), 0, B + 1.9, .38);
      arch.rotation.x = Math.PI / 2;
      const lamp = glowMat('#fff3b0', '#ffd23f');
      for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI; ball(g, .045, lamp, Math.sin(a) * .88, B + 1.9 + Math.cos(a) * .88, .47, 8); }
      return { eave: B + 1.9, top: B + 2.85, m: [0, B + 2.78, .38, .6] };
    },
    castle(g, p, o) {         // 🏆 a small castle: a keep, a front wall with a gate and two round towers
      const st = stoneM(o.wall);
      box(g, 1.6, 1.7, 1.1, st, 0, B + .85, -.35);
      crenel(g, st, 1.6, 0, B + 1.7, .18); crenel(g, st, 1.6, 0, B + 1.7, -.88);
      box(g, 2.2, .9, .3, st, 0, B + .45, .6);
      crenel(g, st, 1.4, 0, B + .9, .66);
      door(g, o, 0, .76, .52, .7);
      board(g, p, o, 1.15, 0, B + 1.3, .21);
      [-1.1, 1.1].forEach(x => {
        cyl(g, .38, .38, 1.7, st, x, B + .85, .5, 14);
        cone(g, .48, .8, look.roofMat(o.tile), x, B + 1.7, .5, 14);
        flag(g, x, B + 2.45, .5, .5, o.tile);
        win(g, o, x, B + 1.15, .89, .18, .3);
      });
      return { eave: B + .9, top: B + 2.95, m: [0, B + 1.7, -.35, .8] };
    },
    studio(g, p, o) {         // 🎨 an artist's studio: a sloping glass roof and paint splashes on the walls
      const wall = PLASTER(o.wall);
      extrudeX([[.6, 0], [.6, 1.2], [-.8, 1.9], [-.8, 0]], 2.4, wall, g, 0, B, -.1);
      const glassRoof = box(g, 2.2, .04, 1.4, o.glass, 0, B + 1.58, -.18); glassRoof.rotation.x = .4636;
      const frameRoof = box(g, 2.5, .05, 1.62, shiny(o.accent), 0, B + 1.54, -.18); frameRoof.rotation.x = .4636;
      const r = rng(o.seed || 3);
      ['#ff6b6b', '#4dabf7', '#ffd23f', '#69db7c', '#c58fff', '#ff922b'].forEach((c, i) => {
        const s = mesh(g, cylG(.09 + r() * .08, .09 + r() * .08, .02, 10), c, -1.05 + i * .42 + (r() - .5) * .1, B + .2 + r() * .15, .51, false); s.rotation.x = Math.PI / 2;
      });
      [-.72, .72].forEach(x => win(g, o, x, B + .66, .51, .56, .52));
      door(g, o, 0, .51, .44, .62);
      board(g, p, o, .7, 0, B + .98, .53);
      return { eave: B + 1.2, top: B + 2.1, m: [1.18, B, .68, .5] };
    },
    power(g, p, o) {          // 💡 a power station with a crackling coil tower
      const wall = PLASTER(o.wall);
      box(g, 1.85, 1.1, 1.3, wall, -.42, B + .55, -.1);
      box(g, 1.89, .14, 1.34, stripeMat('#ffd23f', '#2b2f36'), -.42, B + 1.05, -.1);
      const bolt = new THREE.Shape([[.1, .5], [-.12, 0], [.02, 0], [-.1, -.5], [.14, .08], [0, .08], [.12, .5]].map(([a, b]) => new THREE.Vector2(a, b)));
      mesh(g, G('bolt', () => new THREE.ExtrudeGeometry(bolt, { depth: .04, bevelEnabled: false })), glowMat('#ffd23f', '#ffcc00'), -1.0, B + .55, .55);
      door(g, o, 0, .56, .42, .6);
      board(g, p, o, .8, 0, B + .82, .58);
      const cx = 1.0, cz = -.2;
      cyl(g, .26, .34, .3, '#5b6470', cx, B + .15, cz, 12);
      cyl(g, .1, .14, 1.5, '#e9e3d6', cx, B + 1.05, cz, 10);
      const copper = chrome('#c77d3a');
      for (let k = 0; k < 8; k++) mesh(g, G('coilT', () => new THREE.TorusGeometry(.15, .03, 6, 14)), copper, cx, B + .45 + k * .14, cz).rotation.x = Math.PI / 2;
      mesh(g, G('coilTop', () => new THREE.TorusGeometry(.3, .1, 8, 20)), chrome('#d9dde2'), cx, B + 1.85, cz).rotation.x = Math.PI / 2;
      ball(g, .14, glowMat('#bfe6ff', '#7fd0ff'), cx, B + 1.95, cz, 12);
      return { eave: B + 1.1, top: B + 2.2, m: [-.65, B + 1.12, -.15, .75] };
    },
    mill(g, p, o, keep) {     // ⚙️ a windmill workshop: the sails really turn
      const wall = PLASTER(o.wall);
      cyl(g, .55, .85, 2.0, wall, -.25, B + 1.0, -.15, 8);
      cone(g, .72, .62, look.roofMat(o.tile), -.25, B + 2.0, -.15, 8);
      door(g, o, -.25, .66, .4, .6);
      win(g, o, -.25, B + 1.2, .5, .26, .3);
      cyl(g, .06, .06, .5, '#6b4630', -.25, B + 1.7, .55, 8).rotation.x = Math.PI / 2;
      const sails = at(g, -.25, B + 1.7, .82);
      cyl(sails, .1, .1, .08, '#6b4630', 0, 0, 0, 10).rotation.x = Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const arm = at(sails, 0, 0, 0); arm.rotation.z = k * Math.PI / 2 + .3;
        cube(arm, .05, 1.0, .04, '#6b4630', 0, .55, 0);
        cube(arm, .2, .78, .02, '#fffaf0', .12, .62, 0);
      }
      keep.push(sails);
      box(g, 1.0, .85, 1.3, wall, 1.0, B + .425, -.1);
      box(g, 1.08, .08, 1.38, '#e9e3d6', 1.0, B + .87, -.1);
      board(g, p, o, .9, 1.0, B + .6, .56);
      return { eave: B + .85, top: B + 2.7, spin: [{ o: sails, axis: 'z', speed: .9 }], m: [1.0, B + .9, -.15, .65] };
    },
    watertower(g, p, o) {     // 💧 a pump house under a big water tank on legs
      const wall = PLASTER(o.wall);
      box(g, 1.6, .95, 1.2, wall, -.3, B + .475, .1);
      box(g, 1.68, .08, 1.28, '#e9e3d6', -.3, B + .95, .1);
      door(g, o, 0, .71, .42, .6);
      const port = mesh(g, cylG(.15, .15, .04, 14), o.glass, -.75, B + .55, .71); port.rotation.x = Math.PI / 2;
      board(g, p, o, .9, -.45, B + .82, .73);
      const tx = .95, tz = -.4;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, .07, 1.7, .07, '#8d949b', tx + a * .32, B + .85, tz + b * .32));
      box(g, .74, .05, .74, '#8d949b', tx, B + 1.7, tz);
      cyl(g, .55, .55, .8, shiny(o.accent), tx, B + 2.12, tz, 18);
      cyl(g, .56, .56, .05, '#ffffff', tx, B + 2.12, tz, 18);
      cone(g, .6, .35, shiny(shade(o.accent, .8)), tx, B + 2.52, tz, 18);
      cyl(g, .06, .06, 1.6, '#2a8fd6', tx - .45, B + .9, tz + .2, 8);
      return { eave: B + .95, top: B + 3.0 };
    },
    observatory(g, p, o, keep) {   // 🌦️ a round weather station with a dome, a telescope and a spinning wind gauge
      const wall = PLASTER(o.wall), cx = -.25, cz = -.1;
      cyl(g, .9, .9, 1.2, wall, cx, B + .6, cz, 18);
      mesh(g, G('obsDome', () => new THREE.SphereGeometry(.92, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2)), shiny('#f2f4f7'), cx, B + 1.2, cz);
      const tel = cyl(g, .1, .12, .9, '#3b4256', cx + .1, B + 1.85, cz + .45, 12); tel.rotation.x = .8;
      door(g, o, 0, .74, .42, .6);
      board(g, p, o, .8, 0, B + .92, .77);
      const mx = 1.08, mz = -.3;
      box(g, .06, 2.3, .06, '#8d949b', mx, B + 1.15, mz);
      const cups = at(g, mx, B + 2.3, mz);
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; cube(cups, .3, .02, .02, '#5b6470', Math.cos(a) * .15, 0, Math.sin(a) * .15).rotation.y = -a; ball(cups, .06, o.accent, Math.cos(a) * .3, 0, Math.sin(a) * .3, 8); }
      keep.push(cups);
      const sock = mesh(g, coneG(.09, .4, 10), stripeMat('#ff7a1a', '#ffffff'), mx + .22, B + 1.95, mz); sock.rotation.z = -Math.PI / 2 - .3;
      return { eave: B + 1.2, top: B + 2.5, spin: [{ o: cups, axis: 'y', speed: 3 }], m: [-.25, B + 2.05, -.1, .55] };
    },
    shell(g, p, o) {          // 🔊 a band shell: a half dome over a little stage, speakers on each side
      box(g, 2.6, .3, 1.6, kit.surface('wood', '#7a5236', [2, 1]), 0, B + .15, .05);
      const sh = mesh(g, G('shell', () => new THREE.SphereGeometry(1.1, 22, 10, Math.PI, Math.PI, 0, Math.PI / 2)), shiny(o.accent), 0, B + .3, .05);
      sh.material = sh.material.clone(); sh.material.side = THREE.DoubleSide;
      [.75, .95].forEach(r => { const t = mesh(g, G('rib' + r, () => new THREE.TorusGeometry(r, .03, 6, 20, Math.PI)), '#fff7ea', 0, B + .3, .05); t.rotation.y = 0; });
      door(g, o, 0, -.8, .44, .62, B + .3);
      [-1.18, 1.18].forEach(x => {
        box(g, .45, .85, .4, '#2b2f36', x, B + .3 + .42, .55);
        [.25, .6].forEach((h, i) => { const w = mesh(g, cylG(i ? .08 : .15, i ? .08 : .15, .03, 14), '#5b6470', x, B + .3 + h, .76); w.rotation.x = Math.PI / 2; });
      });
      board(g, p, o, 1.4, 0, B + .17, .88);
      return { eave: B + 1.4, top: B + 1.5, m: [0, B + 1.38, -.15, .7] };
    },
    puzzlecube(g, p, o) {     // 🧩 a giant twisty puzzle cube (the top layer is half-turned)
      const cols = ['#ff6b6b', '#4dabf7', '#ffd23f', '#69db7c', '#ff922b', '#ffffff'], r = rng(o.seed || 5), s = .58, cy = B + .95, cz = -.1;
      const top = at(g, 0, cy + s, cz, .32);
      for (let iy = -1; iy <= 1; iy++) for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
        if (iy === -1 && ix === 0 && iz === 1) continue;     // the doorway
        const parent = iy === 1 ? top : g, y = iy === 1 ? 0 : cy + iy * s;
        box(parent, s - .04, s - .04, s - .04, shiny(cols[Math.floor(r() * 6)]), ix * s, y, iy === 1 ? iz * s : cz + iz * s);
      }
      box(g, s - .04, s - .04, .04, '#2b2f36', 0, cy - s, cz + s * .5);
      door(g, o, 0, cz + s * .55, .4, .5);
      board(g, p, o, .9, 0, B + .17, cz + s * 1.6);
      return { eave: cy + s * 1.5, top: cy + s * 1.5 + .2, m: [0, cy + s * 1.5, cz, .7] };
    },
    glasslift(g, p, o) {      // 🛗 a glass lift tower to the Arcade, on top of a lobby with a neon sign
      const wall = PLASTER(o.wall);
      box(g, 2.6, .95, 1.3, wall, 0, B + .475, 0);
      box(g, 2.68, .08, 1.38, '#3b4256', 0, B + .95, 0);
      door(g, o, 0, .66, .6, .7);
      [-.9, .9].forEach(x => win(g, o, x, B + .5, .66, .4, .4));
      board(g, p, o, 1.0, 0, B + .82, .68);
      const sx = 0, sz = -.25, H = 2.7, y0 = B + .99;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => box(g, .07, H, .07, chrome('#d9dde2'), sx + a * .45, y0 + H / 2, sz + b * .45));
      [.9, 1.8].forEach(h => box(g, .95, .05, .95, chrome('#d9dde2'), sx, y0 + h, sz));
      const glassBox = new THREE.Mesh(G('liftGlass', () => new THREE.BoxGeometry(.88, H, .88)), glassClear()); glassBox.position.set(sx, y0 + H / 2, sz); g.add(glassBox);
      box(g, .7, .75, .7, shiny(o.accent), sx, y0 + 1.3, sz);
      box(g, 1.1, .3, 1.1, '#3b4256', sx, y0 + H + .15, sz);
      return { eave: B + .95, top: y0 + H + .3, m: [0, y0 + H + .3, sz, .7] };
    },
  };

  dio.house = function (g, p, o = {}) {
    const f = FORMS[o.form];
    if (!f) return dio.shop(g, p, o);
    o = Object.assign({}, o, { wall: o.wall || p.color, accent: o.accent || p.roof, tile: o.tile || p.roof, glass: o.glass || look.glassMat() });
    box(g, 2.96, .12, 1.96, kit.surface('stone', '#cfc8bb', [3, 2], { bump: .6 }), 0, .06, 0);   // pavement
    const keep = [], res = f(g, p, o, keep);
    const spin = (res.spin || []).slice();
    let top = res.top, hands = null;
    if (res.m && o.mascot) {
      const [x, y, z, K] = res.m, ms = dio.mascot(o.mascot, { color: o.accent, wall: o.wall });
      ms.g.position.set(x, y, z); ms.g.scale.setScalar(K); g.add(ms.g);
      top = Math.max(top, y + ms.h * K);
      ms.spin.forEach(s => { keep.push(s.o); spin.push(s); });
      if (ms.hands) { hands = ms.hands; keep.push(hands.hour, hands.minute); }
    }
    g.userData.spin = spin;
    return { top, eave: res.eave, keep, hands };
  };


  return dio;
}
