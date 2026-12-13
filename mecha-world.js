/* =========================================================
   mecha-world.js — the endless open world for the Mecha Factory (robot_game.html, v3.11)
     const mw = MechaWorld(THREE, kit)
     mw.MAPS                      20 map themes { id, th, en, sky, fog, ground, alt, pat, decor[], dens, grav }
     const w = mw.create(scene, mapIndex)
       w.update(x, z)             call every frame with the player's spot: keeps the ground and the decor around them
       w.push(x, z, r)            → [x, z] moved out of solid things (buildings, trees, rocks)
       w.dispose()                remove it all
   The world never ends: it is cut into 40 × 40 squares, built from a seed as you get near and dropped
   when you leave, so the same square always looks the same. All the art is simple original shapes.
   ========================================================= */
export function MechaWorld(THREE, kit) {
  const CH = 40, R = 2;   // square size, squares kept on each side (5 × 5 around the player)

  // ── shared materials and geometry (cached) ──
  const mc = {}, gc = {};
  const M = (c, o = {}) => mc[c + JSON.stringify(o)] || (mc[c + JSON.stringify(o)] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6 }, o)));
  const GL = c => mc['g' + c] || (mc['g' + c] = new THREE.MeshBasicMaterial({ color: c }));
  const G = (k, f) => gc[k] || (gc[k] = f());
  const mesh = (g, geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; g.add(o); return o; };
  const cyl = (g, r, h, c, x, y, z, r2 = r, seg = 10) => mesh(g, G(`c${r}|${r2}|${h}|${seg}`, () => new THREE.CylinderGeometry(r, r2, h, seg)), typeof c === 'string' ? M(c) : c, x, y, z);
  const cone = (g, r, h, c, x, y, z, seg = 10) => mesh(g, G(`k${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), typeof c === 'string' ? M(c) : c, x, y, z);
  const ball = (g, r, c, x, y, z, seg = 12) => mesh(g, G(`s${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, seg * .7 | 0))), typeof c === 'string' ? M(c) : c, x, y, z);
  const box = (g, w, h, d, c, x, y, z) => { const o = mesh(g, G('box', () => new THREE.BoxGeometry(1, 1, 1)), typeof c === 'string' ? M(c) : c, x, y, z); o.scale.set(w, h, d); return o; };
  const disc = (g, r, c, x, z, y = .03) => { const o = mesh(g, G('d' + r, () => new THREE.CircleGeometry(r, 24)), typeof c === 'string' ? M(c) : c, x, y, z, false); o.rotation.x = -Math.PI / 2; return o; };

  // ── the decor pieces: each one builds into g (at 0,0,0) and says how wide its solid core is (0 = drive through) ──
  const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
  const D = {
    tree(g, rnd, o) { const s = .8 + rnd() * .6; cyl(g, .3 * s, 2.4 * s, o.trunk || '#8a5a33', 0, 1.2 * s, 0); const c = pick(rnd, o.leaf || ['#3fae4a', '#58c25a', '#2f9a48']); ball(g, 1.6 * s, c, 0, 3.2 * s, 0); ball(g, 1.1 * s, c, .9 * s, 2.7 * s, .3 * s); return .7 * s; },
    pine(g, rnd, o) { const s = .8 + rnd() * .7, c = o.leaf ? pick(rnd, o.leaf) : '#2f7a45'; cyl(g, .25 * s, 1.2 * s, '#7a4a2a', 0, .6 * s, 0); [0, 1, 2].forEach(i => { cone(g, (1.8 - i * .45) * s, 1.9 * s, c, 0, (1.6 + i * 1.1) * s, 0); if (o.snow) cone(g, (.9 - i * .2) * s, .8 * s, '#ffffff', 0, (2.3 + i * 1.1) * s, 0); }); return .6 * s; },
    palm(g, rnd) { const s = .9 + rnd() * .5, lean = (rnd() - .5) * .5; for (let i = 0; i < 6; i++) cyl(g, .26 - i * .02, .9 * s, '#a9824f', lean * i * .4, .45 * s + i * .85 * s, 0); const top = new THREE.Group(); top.position.set(lean * 2.2, 5.3 * s, 0); g.add(top); for (let i = 0; i < 7; i++) { const l = box(top, 2.6 * s, .08, .6, '#3fae4a', 0, 0, 0); l.rotation.y = i / 7 * Math.PI * 2; l.rotation.z = -.35; l.position.set(Math.cos(i / 7 * Math.PI * 2) * 1.1 * s, -.3, -Math.sin(i / 7 * Math.PI * 2) * 1.1 * s); } ball(top, .3, '#7a5a2a', 0, -.2, 0); return .4; },
    cactus(g, rnd) { const s = .8 + rnd() * .6, c = '#4f9a4a'; cyl(g, .45 * s, 3.4 * s, c, 0, 1.7 * s, 0); ball(g, .45 * s, c, 0, 3.4 * s, 0); [-1, 1].forEach(k => { if (rnd() < .8) { cyl(g, .28 * s, 1.1 * s, c, k * .8 * s, (1.6 + rnd()) * s, 0); cyl(g, .28 * s, .9 * s, c, k * .45 * s, 1.3 * s, 0).rotation.z = Math.PI / 2; } }); return .5 * s; },
    rock(g, rnd, o) { const s = .7 + rnd() * 1.6, r = mesh(g, G('rock', () => new THREE.DodecahedronGeometry(1, 0)), M(o.rock ? pick(rnd, o.rock) : '#9a948a', { flatShading: true }), 0, s * .45, 0); r.scale.set(s, s * (.6 + rnd() * .4), s * (.8 + rnd() * .4)); r.rotation.y = rnd() * 6; return s * .85; },
    bush(g, rnd, o) { const c = o.leaf ? pick(rnd, o.leaf) : '#4fb84f'; [0, 1, 2].forEach(i => ball(g, .7 + rnd() * .3, c, (i - 1) * .7, .5, rnd() * .4)); return 0; },
    flowers(g, rnd) { for (let i = 0; i < 6; i++) { const x = (rnd() - .5) * 3, z = (rnd() - .5) * 3; cyl(g, .04, .5, '#3f9a3f', x, .25, z, .04, 5); ball(g, .18, pick(rnd, ['#ff6fa5', '#ffd23f', '#ffffff', '#9a7aff', '#ff8a3d']), x, .55, z, 8); } return 0; },
    mound(g, rnd, o) { const s = 3 + rnd() * 4, b = ball(g, 1, o.mound || '#e2b870', 0, 0, 0, 16); b.scale.set(s, s * .22, s * (.7 + rnd() * .5)); b.castShadow = false; return 0; },
    building(g, rnd, o) { const w = 5 + rnd() * 5, d = 5 + rnd() * 5, h = 6 + rnd() * (o.tall || 18), c = pick(rnd, o.walls || ['#d8dee6', '#b9c6d6', '#e6d8c6', '#c9d6cf', '#9fb0c4']); box(g, w, h, d, c, 0, h / 2, 0); const win = o.neon ? GL(pick(rnd, ['#ff4dd2', '#4fe3ff', '#ffe14d', '#7a5cff'])) : M('#7fb8e8', { roughness: .15, metalness: .3 }); for (let y = 1.6; y < h - 1; y += 2.2) { box(g, w + .06, .7, d * .8, win, 0, y, 0); box(g, w * .8, .7, d + .06, win, 0, y, 0); } box(g, w * .4, 1, d * .4, '#8a919c', 0, h + .5, 0); return Math.max(w, d) * .62; },
    lamp(g, rnd, o) { cyl(g, .1, 4.4, '#5a6270', 0, 2.2, 0); box(g, 1, .1, .1, '#5a6270', .45, 4.4, 0); ball(g, .3, GL(o.neon ? pick(rnd, ['#ff4dd2', '#4fe3ff']) : '#fff3c4'), .9, 4.2, 0, 10); return .25; },
    parked(g, rnd) { const c = pick(rnd, ['#e63946', '#3d8bff', '#ffd23f', '#2fb36a', '#f4f6fa']); box(g, 2, .8, 4, c, 0, .7, 0); box(g, 1.7, .7, 2, M('#7fc8ff', { roughness: .1 }), 0, 1.4, -.2); [[.9, 1.3], [-.9, 1.3], [.9, -1.3], [-.9, -1.3]].forEach(([x, z]) => cyl(g, .38, .3, '#1d1f24', x, .38, z).rotation.z = Math.PI / 2); g.rotation.y = rnd() * 6; return 1.6; },
    snowman(g, rnd) { ball(g, 1, '#ffffff', 0, 1, 0); ball(g, .7, '#ffffff', 0, 2.3, 0); ball(g, .48, '#ffffff', 0, 3.2, 0); cone(g, .1, .6, '#ff8a1f', 0, 3.2, .7).rotation.x = Math.PI / 2; [-.16, .16].forEach(x => ball(g, .07, '#222', x, 3.35, .42, 6)); g.rotation.y = rnd() * 6; return .9; },
    ice(g, rnd) { const s = 1 + rnd() * 2, b = box(g, s, s * (1 + rnd()), s, M('#bfe8ff', { roughness: .05, metalness: .2, transparent: true, opacity: .8 }), 0, s * .7, 0); b.rotation.y = rnd() * 2; b.rotation.z = (rnd() - .5) * .3; return s * .7; },
    umbrella(g, rnd) { cyl(g, .06, 3, '#ffffff', 0, 1.5, 0); cone(g, 1.8, .8, pick(rnd, ['#ff5a5a', '#ffd23f', '#3db8ff', '#ff8fbf']), 0, 3.1, 0, 8); box(g, 1.8, .1, .9, '#ffffff', 1.4, .1, 0); return .2; },
    lava(g, rnd) { const s = 2 + rnd() * 3; disc(g, s, GL('#ff6a1f'), 0, 0, .04).scale.set(1, 1 + rnd() * .5, 1); disc(g, s * .6, GL('#ffd23f'), 0, 0, .06); return 0; },
    volcano(g, rnd) { const s = 4 + rnd() * 5; cone(g, s, s * 1.3, M('#3a2a28', { flatShading: true }), 0, s * .65, 0, 9); cone(g, s * .28, s * .3, GL('#ff6a1f'), 0, s * 1.2, 0, 9); return s * .8; },
    log(g, rnd) { const l = cyl(g, .45, 3.4, '#8a5a33', 0, .45, 0); l.rotation.z = Math.PI / 2; g.rotation.y = rnd() * 6; return 0; },
    mushroom(g, rnd, o) { const s = o.giant ? 2 + rnd() * 2.5 : .6 + rnd() * .5; cyl(g, .35 * s, 1.6 * s, '#f4ead8', 0, .8 * s, 0, .45 * s); const cap = ball(g, 1.1 * s, pick(rnd, o.caps || ['#e63946', '#ff8a1f', '#9a5cff', '#3db8ff']), 0, 1.6 * s, 0, 16); cap.scale.y = .6; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; ball(g, .18 * s, '#ffffff', Math.cos(a) * .7 * s, 1.95 * s, Math.sin(a) * .7 * s, 8); } return o.giant ? .5 * s : 0; },
    lollipop(g, rnd) { const s = 1 + rnd() * 1.4; cyl(g, .1 * s, 3 * s, '#ffffff', 0, 1.5 * s, 0); const d = cyl(g, 1 * s, .3 * s, pick(rnd, ['#ff4f9a', '#ffd23f', '#5fd3ff', '#9a6fff', '#5fe07a']), 0, 3.4 * s, 0, 1 * s, 20); d.rotation.x = Math.PI / 2; ball(g, .3 * s, '#ffffff', 0, 3.4 * s, .12 * s); g.rotation.y = rnd() * 6; return .2 * s; },
    cane(g, rnd) { for (let i = 0; i < 8; i++) cyl(g, .22, .5, i % 2 ? '#ffffff' : '#e63946', 0, .25 + i * .5, 0); const t = mesh(g, G('caneTop', () => new THREE.TorusGeometry(.5, .22, 8, 16, Math.PI)), M('#e63946'), .5, 4, 0); void t; g.rotation.y = rnd() * 6; return .25; },
    gumdrop(g, rnd) { const s = .8 + rnd() * 1.2, b = ball(g, s, M(pick(rnd, ['#ff4f9a', '#ffd23f', '#5fe07a', '#ff8a3d', '#9a6fff']), { roughness: .2 }), 0, s * .5, 0, 16); b.scale.y = .9; return s * .8; },
    crater(g, rnd) { const s = 2 + rnd() * 3, t = mesh(g, G('crater', () => new THREE.TorusGeometry(1, .22, 6, 20)), M('#8e9098', { flatShading: true }), 0, .05, 0, false); t.rotation.x = Math.PI / 2; t.scale.set(s, s, 1.5); disc(g, s * .85, '#a3a6ae', 0, 0, .02); return 0; },
    dome(g, rnd) { const s = 2.5 + rnd() * 2, b = ball(g, s, M('#f4f6fa', { roughness: .2 }), 0, 0, 0, 20); b.scale.y = .8; cyl(g, .12, 3, '#9aa4b1', s * .6, s * .8 + 1, 0); ball(g, .25, GL('#ff4040'), s * .6, s * .8 + 2.6, 0, 8); return s * .9; },
    antenna(g) { cyl(g, .12, 4, '#9aa4b1', 0, 2, 0); const d = ball(g, 1, '#f4f6fa', 0, 4.2, 0, 14); d.scale.set(1, .3, 1); d.rotation.x = .6; return .3; },
    tower(g, rnd) { const h = 10 + rnd() * 18, w = 3 + rnd() * 3; box(g, w, h, w, '#151026', 0, h / 2, 0); const c = GL(pick(rnd, ['#ff4dd2', '#4fe3ff', '#ffe14d', '#7a5cff', '#5fff9a'])); [-1, 1].forEach(sx => [-1, 1].forEach(sz => box(g, .15, h, .15, c, sx * w / 2, h / 2, sz * w / 2))); for (let y = 2; y < h; y += 3) box(g, w + .1, .15, w + .1, c, 0, y, 0); return w * .75; },
    crystal(g, rnd, o) { const c = pick(rnd, o.cry || ['#9a6fff', '#5fd3ff', '#ff6fd0', '#7affd6']), m = M(c, { roughness: .1, metalness: .2, emissive: c, emissiveIntensity: .35, flatShading: true }); const n = 3 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) { const s = .6 + rnd() * 1.4, k = mesh(g, G('oct', () => new THREE.OctahedronGeometry(1, 0)), m, (rnd() - .5) * 2, s * 1.2, (rnd() - .5) * 2); k.scale.set(s * .5, s * 1.6, s * .5); k.rotation.set((rnd() - .5) * .6, rnd() * 3, (rnd() - .5) * .6); } return 1.2; },
    leaves(g, rnd) { for (let i = 0; i < 4; i++) { const b = ball(g, .6 + rnd() * .4, pick(rnd, ['#e0702a', '#c9452a', '#f0b23a']), (rnd() - .5) * 2, .1, (rnd() - .5) * 2, 8); b.scale.y = .3; b.castShadow = false; } return 0; },
    pumpkin(g, rnd) { const s = .6 + rnd() * .6, b = ball(g, s, '#ff8a1f', 0, s * .8, 0, 14); b.scale.y = .8; cyl(g, .08 * s, .4 * s, '#4f7a2a', 0, s * 1.5, 0); return s; },
    willow(g, rnd) { const s = .9 + rnd() * .5; cyl(g, .35 * s, 3 * s, '#5a4a33', 0, 1.5 * s, 0); const c = cone(g, 2.2 * s, 3.4 * s, '#6a8a3a', 0, 3.3 * s, 0, 12); c.rotation.x = Math.PI; c.position.y = 3.6 * s; ball(g, 1.4 * s, '#7a9a4a', 0, 4.8 * s, 0); return .5; },
    pond(g, rnd) { const s = 2.5 + rnd() * 3; disc(g, s, M('#3f6a5a', { roughness: .1, metalness: .3 }), 0, 0, .04); for (let i = 0; i < 4; i++) disc(g, .4, '#5fae4a', (rnd() - .5) * s, (rnd() - .5) * s, .06); return 0; },
    reeds(g, rnd) { for (let i = 0; i < 7; i++) { const x = (rnd() - .5) * 2, z = (rnd() - .5) * 2, h = 1.4 + rnd(); cyl(g, .05, h, '#7a8a3a', x, h / 2, z, .05, 5); cyl(g, .12, .4, '#6a4a2a', x, h, z, .12, 6); } return 0; },
    acacia(g, rnd) { const s = .9 + rnd() * .6; cyl(g, .25 * s, 3.4 * s, '#6a4a2a', 0, 1.7 * s, 0); const c = cyl(g, 2.6 * s, .7 * s, '#7a9a3a', 0, 3.6 * s, 0, 2 * s, 14); void c; return .4; },
    tuft(g, rnd) { for (let i = 0; i < 5; i++) cone(g, .2, .9 + rnd() * .5, '#c9a64a', (rnd() - .5) * 1.5, .45, (rnd() - .5) * 1.5, 5); return 0; },
    hay(g, rnd) { const h = cyl(g, 1, 1.4, '#e8c55a', 0, 1, 0, 1, 16); h.rotation.z = Math.PI / 2; g.rotation.y = rnd() * 6; return 1; },
    barn(g, rnd) { box(g, 6, 4, 8, '#c9302c', 0, 2, 0); const r = cyl(g, 3.6, 8.2, '#5a4a40', 0, 4.6, 0, 3.6, 3); r.rotation.x = Math.PI / 2; r.scale.y = 1; box(g, 2.4, 3, .1, '#ffffff', 0, 1.5, 4.02); g.rotation.y = Math.floor(rnd() * 4) * Math.PI / 2; return 4.4; },
    fence(g, rnd) { for (let i = 0; i < 6; i++) box(g, .2, 1.2, .2, '#f4ead8', i * 1.4 - 3.5, .6, 0); [.4, .9].forEach(y => box(g, 7.2, .14, .1, '#f4ead8', 0, y, 0)); g.rotation.y = rnd() * 3; return 0; },
    corn(g, rnd) { for (let i = 0; i < 9; i++) { const h = 2 + rnd(); cyl(g, .08, h, '#5fae3a', (i % 3 - 1) * .8, h / 2, (Math.floor(i / 3) - 1) * .8, .08, 5); ball(g, .16, '#ffd23f', (i % 3 - 1) * .8 + .1, h * .7, (Math.floor(i / 3) - 1) * .8, 6).scale.y = 2; } return 0; },
    cube(g, rnd) { const s = 1.5 + rnd() * 2.5, c = pick(rnd, ['#4fe3ff', '#ff4dd2', '#5fff9a']); box(g, s, s, s, '#0d1a2e', 0, s / 2 + .2, 0); [-1, 1].forEach(a => [-1, 1].forEach(b => { box(g, s + .05, .08, .08, GL(c), 0, s / 2 + .2 + a * s / 2, b * s / 2); box(g, .08, s + .05, .08, GL(c), a * s / 2, s / 2 + .2, b * s / 2); })); g.rotation.y = rnd() * 2; return s * .7; },
    pillar(g, rnd) { const h = 6 + rnd() * 10; cyl(g, .5, h, '#0d1a2e', 0, h / 2, 0); cyl(g, .55, .2, GL(pick(rnd, ['#4fe3ff', '#ff4dd2'])), 0, h, 0); for (let y = 1; y < h; y += 2) cyl(g, .52, .08, GL('#4fe3ff'), 0, y, 0); return .5; },
    sakura(g, rnd) { const s = .9 + rnd() * .5; cyl(g, .3 * s, 2.6 * s, '#5a3a2a', 0, 1.3 * s, 0); [[0, 3.3, 0, 1.6], [1, 2.9, .4, 1.1], [-.9, 3, -.3, 1.2]].forEach(([x, y, z, r]) => ball(g, r * s, pick(rnd, ['#ffb7d5', '#ffc9e0', '#ff9ec4']), x * s, y * s, z * s)); return .5 * s; },
    lantern(g) { box(g, 1, .3, 1, '#a9a49a', 0, .15, 0); cyl(g, .2, 1.2, '#a9a49a', 0, .9, 0); box(g, .8, .6, .8, '#bdb8ae', 0, 1.8, 0); box(g, .5, .35, .5, GL('#ffe7a0'), 0, 1.8, 0); cone(g, .8, .5, '#8a857c', 0, 2.35, 0, 4); return .5; },
    tires(g, rnd) { const n = 2 + Math.floor(rnd() * 4); for (let i = 0; i < n; i++) { const t = mesh(g, G('tire', () => new THREE.TorusGeometry(.7, .3, 8, 16)), M('#22242a'), 0, .3 + i * .55, 0); t.rotation.x = Math.PI / 2; } return 1; },
    crate(g, rnd) { const s = 1 + rnd(); box(g, s, s, s, '#b57a3f', 0, s / 2, 0).rotation.y = rnd(); return s * .7; },
    scrap(g, rnd) { for (let i = 0; i < 6; i++) { const b = box(g, .6 + rnd() * 1.6, .3 + rnd() * .8, .6 + rnd() * 1.6, pick(rnd, ['#8a7a6a', '#9aa4b1', '#a0522d', '#5c6675']), (rnd() - .5) * 2.4, .3 + i * .35, (rnd() - .5) * 2.4); b.rotation.set(rnd(), rnd(), rnd()); } return 1.6; },
  };

  // ── the 20 maps (each one is picked at random when you head out) ──
  // decor: [piece, weight, options]; dens: how many pieces in a 40 × 40 square
  const MAPS = [
    { id: 'meadow', th: 'ทุ่งหญ้า', en: 'GREEN MEADOW', sky: '#8fd3ff', ground: '#6cc24a', alt: '#5bb03c', pat: 'speckle', dens: 14, decor: [['tree', 4], ['bush', 3], ['flowers', 4], ['rock', 1]] },
    { id: 'desert', th: 'ทะเลทราย', en: 'SUN DESERT', sky: '#ffdca8', ground: '#e8c27a', alt: '#dcb168', pat: 'speckle', dens: 10, decor: [['cactus', 4], ['rock', 2, { rock: ['#c9925a', '#b47a4a'] }], ['mound', 3]] },
    { id: 'snow', th: 'เมืองหิมะ', en: 'SNOW LAND', sky: '#dcecff', ground: '#f4f8fc', alt: '#e2ecf6', pat: 'speckle', dens: 12, decor: [['pine', 5, { snow: true }], ['snowman', 1], ['ice', 2]] },
    { id: 'city', th: 'เมืองใหญ่', en: 'BIG CITY', sky: '#a9d8ff', ground: '#8a919c', alt: '#f4f6fa', pat: 'grid', dens: 9, decor: [['building', 5], ['lamp', 3], ['parked', 2]] },
    { id: 'beach', th: 'ชายหาด', en: 'SUNNY BEACH', sky: '#7fd8ff', ground: '#f2dfa6', alt: '#e8d090', pat: 'speckle', dens: 9, decor: [['palm', 4], ['umbrella', 3], ['rock', 1, { rock: ['#d8c8a8'] }]] },
    { id: 'volcano', th: 'ภูเขาไฟ', en: 'VOLCANO', sky: '#ff9a6a', ground: '#4a3a36', alt: '#5a463f', pat: 'speckle', dens: 9, decor: [['volcano', 1], ['lava', 3], ['rock', 3, { rock: ['#2e2624', '#3e3330'] }]] },
    { id: 'forest', th: 'ป่าลึก', en: 'DEEP FOREST', sky: '#9fd8b0', ground: '#3f8a3a', alt: '#357a32', pat: 'speckle', dens: 18, decor: [['pine', 4], ['tree', 3, { leaf: ['#2f8a3f', '#3f9a3a'] }], ['log', 1], ['mushroom', 2]] },
    { id: 'candy', th: 'แดนขนมหวาน', en: 'CANDY LAND', sky: '#ffd0ee', ground: '#ffb3d9', alt: '#ffc7e3', pat: 'checker', dens: 13, decor: [['lollipop', 4], ['cane', 3], ['gumdrop', 3]] },
    { id: 'moon', th: 'ดวงจันทร์', en: 'MOON BASE', sky: '#101528', ground: '#b9bcc4', alt: '#a7aab3', pat: 'speckle', dens: 9, grav: .45, decor: [['crater', 4], ['rock', 2, { rock: ['#8e9098'] }], ['antenna', 1], ['dome', 1]] },
    { id: 'mars', th: 'ดาวแดง', en: 'RED PLANET', sky: '#e8a07a', ground: '#c4623a', alt: '#b5562f', pat: 'speckle', dens: 9, grav: .6, decor: [['rock', 4, { rock: ['#8a3a20', '#a04a2a'] }], ['crater', 2], ['dome', 1]] },
    { id: 'neon', th: 'เมืองนีออน', en: 'NEON CITY', sky: '#1a1035', ground: '#20183a', alt: '#ff4dd2', pat: 'neon', dens: 9, decor: [['tower', 4], ['lamp', 3, { neon: true }], ['building', 2, { neon: true, walls: ['#2a2040', '#1a2040'] }]] },
    { id: 'autumn', th: 'ป่าใบไม้แดง', en: 'AUTUMN WOODS', sky: '#ffe2b8', ground: '#c98a3a', alt: '#b97a30', pat: 'speckle', dens: 15, decor: [['tree', 5, { leaf: ['#e0702a', '#c9452a', '#f0b23a'] }], ['leaves', 3], ['pumpkin', 2]] },
    { id: 'crystal', th: 'หุบเขาคริสตัล', en: 'CRYSTAL VALLEY', sky: '#2a2050', ground: '#5a4a8a', alt: '#4a3c78', pat: 'speckle', dens: 11, decor: [['crystal', 5], ['rock', 2, { rock: ['#3a2f60'] }]] },
    { id: 'shroom', th: 'ดินแดนเห็ดยักษ์', en: 'MUSHROOM LAND', sky: '#c8f0ff', ground: '#7ac85a', alt: '#6ab84a', pat: 'speckle', dens: 12, decor: [['mushroom', 4, { giant: true }], ['mushroom', 3], ['flowers', 2]] },
    { id: 'swamp', th: 'หนองน้ำ', en: 'FROG SWAMP', sky: '#b8d0a0', ground: '#5a6a3a', alt: '#4f5f33', pat: 'speckle', dens: 13, decor: [['willow', 4], ['pond', 3], ['reeds', 3]] },
    { id: 'savanna', th: 'ทุ่งซาวันนา', en: 'SAVANNA', sky: '#ffe8a8', ground: '#d8b85a', alt: '#c9a84a', pat: 'speckle', dens: 9, decor: [['acacia', 4], ['tuft', 4], ['rock', 1, { rock: ['#a08a6a'] }]] },
    { id: 'farm', th: 'ฟาร์มสุขใจ', en: 'HAPPY FARM', sky: '#9ad8ff', ground: '#7ab84a', alt: '#8ac85a', pat: 'stripe', dens: 10, decor: [['hay', 3], ['barn', 1], ['fence', 2], ['corn', 3]] },
    { id: 'cyber', th: 'โลกไซเบอร์', en: 'CYBER GRID', sky: '#050a1a', ground: '#0a1a2a', alt: '#4fe3ff', pat: 'neon', dens: 10, decor: [['cube', 4], ['pillar', 3]] },
    { id: 'sakura', th: 'สวนซากุระ', en: 'BLOSSOM PARK', sky: '#ffe6f0', ground: '#9ad08a', alt: '#ffc9e0', pat: 'petal', dens: 12, decor: [['sakura', 5], ['lantern', 2], ['bush', 2]] },
    { id: 'junk', th: 'ลานเศษเหล็ก', en: 'JUNKYARD', sky: '#c8d0d8', ground: '#8a8070', alt: '#7a7060', pat: 'speckle', dens: 12, decor: [['tires', 3], ['crate', 3], ['scrap', 3], ['parked', 1]] },
  ];

  // ── the ground: one big sheet with a little pattern, moved along with the player (snapped, so the pattern stays put) ──
  function groundTex(m) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = m.ground; x.fillRect(0, 0, 256, 256);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    if (m.pat === 'speckle' || m.pat === 'petal') {
      for (let i = 0; i < 260; i++) { x.fillStyle = m.alt; x.globalAlpha = .35 + r() * .5; const w = 3 + r() * 9; x.beginPath(); x.ellipse(r() * 256, r() * 256, w, w * (.4 + r() * .4), r() * 3, 0, 7); x.fill(); }
    } else if (m.pat === 'grid') {
      x.fillStyle = '#7a818c'; x.fillRect(0, 0, 256, 256); x.fillStyle = m.alt; x.globalAlpha = .9;
      x.fillRect(0, 124, 256, 8); x.fillRect(124, 0, 8, 256);
      for (let i = 0; i < 256; i += 32) { x.fillStyle = '#ffd23f'; x.fillRect(i + 4, 127, 16, 2); x.fillRect(127, i + 4, 2, 16); }
    } else if (m.pat === 'neon') {
      x.strokeStyle = m.alt; x.lineWidth = 3; x.shadowColor = m.alt; x.shadowBlur = 10;
      for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    } else if (m.pat === 'checker') {
      x.fillStyle = m.alt; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 64, j * 64, 64, 64);
    } else if (m.pat === 'stripe') {
      x.fillStyle = m.alt; for (let i = 0; i < 256; i += 64) x.fillRect(0, i, 256, 30);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  function create(scene, idx) {
    const m = MAPS[idx], root = new THREE.Group(); scene.add(root);
    const TILE = 24, SIZE = TILE * 14;
    const tex = groundTex(m); tex.repeat.set(SIZE / TILE, SIZE / TILE);
    const gm = new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }); gm.userData.noDress = true;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), gm); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);
    const chunks = new Map();
    const total = m.decor.reduce((a, d) => a + d[1], 0);
    function seedRnd(cx, cz) { let s = (Math.abs(cx * 73856093 ^ cz * 19349663 ^ (idx + 1) * 83492791) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
    function build(cx, cz) {
      const g = new THREE.Group(), solids = [], rnd = seedRnd(cx, cz);
      g.position.set(cx * CH, 0, cz * CH); root.add(g);
      const near0 = Math.abs(cx) <= 0 && Math.abs(cz) <= 0;   // keep the start spot clear
      for (let i = 0; i < m.dens; i++) {
        const x = (rnd() - .5) * CH, z = (rnd() - .5) * CH;
        let w = rnd() * total, d = m.decor[0]; for (const e of m.decor) { if ((w -= e[1]) < 0) { d = e; break; } }
        if (near0 && Math.hypot(x, z) < 12) continue;
        const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p);
        const r = D[d[0]](p, rnd, d[2] || {});
        if (r > 0) solids.push([cx * CH + x, cz * CH + z, r]);
      }
      chunks.set(cx + ',' + cz, { g, solids });
    }
    let lastKey = '';
    function update(x, z) {
      ground.position.set(Math.round(x / TILE) * TILE, 0, Math.round(z / TILE) * TILE);
      const cx = Math.round(x / CH), cz = Math.round(z / CH), key = cx + ',' + cz;
      if (key === lastKey) return; lastKey = key;
      for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (!chunks.has((cx + i) + ',' + (cz + j))) build(cx + i, cz + j);
      for (const [k, c] of chunks) { const [a, b] = k.split(',').map(Number); if (Math.abs(a - cx) > R + 1 || Math.abs(b - cz) > R + 1) { root.remove(c.g); chunks.delete(k); } }
    }
    function push(x, z, r) {
      const cx = Math.round(x / CH), cz = Math.round(z / CH);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const c = chunks.get((cx + i) + ',' + (cz + j)); if (!c) continue;
        for (const [sx, sz, sr] of c.solids) {
          const dx = x - sx, dz = z - sz, L = Math.hypot(dx, dz), min = sr + r;
          if (L < min && L > .001) { x = sx + dx / L * min; z = sz + dz / L * min; }
        }
      }
      return [x, z];
    }
    function dispose() { scene.remove(root); tex.dispose(); gm.dispose(); ground.geometry.dispose(); chunks.clear(); }
    update(0, 0);
    return { map: m, root, update, push, dispose, chunks };
  }

  return { MAPS, create, CH };
}
