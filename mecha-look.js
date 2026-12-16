/* =========================================================
   mecha-look.js — the giant robots of the Robot Factory (v3.10)
   ES module:  import { MechaLook } from './mecha-look.js?v=3.17';
               const mecha = MechaLook(THREE, kit);
   Every design here is original (no real show's robots, names or logos): two families,
     🛡️ MECHA     armoured knights with V-fins, visors, shields, beam sabers and thruster packs (they turn into jets)
     🚗 TRANSFORM car-bots with windscreens on the chest, wheels on shoulders and legs (they turn into cars)
   5 slots × 20 parts = 100 parts to mix:
     mecha.SLOTS                  [{ id, th, emoji }]  head · chest · arms · legs · back
     mecha.PARTS[slot]            [{ id, en, style: 'M'|'T', o }]   (10 'M' then 10 'T' per slot)
     mecha.SCHEMES                [{ id, th, A, B, C, D, E }]  armour, second armour, accent, frame, eye glow
     mecha.PRESETS                20 ready robots { id, en, th, scheme, parts: { head, chest, ... } (indexes), power, speed, armor }
     mecha.build(cfg)             → rig { root, body, torso, head, armL, armR, legL, legR, back, flames[], veh, mode, hand }
       cfg = { scheme, parts: { head: i, chest: i, arms: i, legs: i, back: i } }
       mode: 'car' or 'jet' (from the chest's family); veh = the wheels or wings that pop out when it transforms
     mecha.HIP                    height of the hip pivot (robot standing)
   Robot faces +z. Pivot tree: root → body (at the hips) → torso → head / arms / back;  body → legs
   ========================================================= */
export function MechaLook(THREE, kit) {
  const M = {};
  const HIP = M.HIP = 2.45;

  // ── materials (cached) ──
  const cache = {};
  const mk = (k, f) => cache[k] || (cache[k] = f());
  const armor = c => mk('a' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: .34, metalness: .18, envMapIntensity: 1 }));
  const metal = c => mk('m' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: .32, metalness: .75, envMapIntensity: 1.2 }));
  const glow = c => mk('g' + c, () => new THREE.MeshBasicMaterial({ color: c }));
  const RUBBER = mk('rubber', () => new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: .85 }));
  const GLASS = mk('glass', () => new THREE.MeshStandardMaterial({ color: '#7fc8ff', roughness: .05, metalness: .3, envMapIntensity: 1.6, transparent: true, opacity: .85 }));
  const CHROME = metal('#d9dee5'), GOLD = metal('#f2c23a');
  const FLAME = mk('flame', () => new THREE.MeshBasicMaterial({ color: '#ffb23d', transparent: true, opacity: .9 }));
  const FLAME2 = mk('flame2', () => new THREE.MeshBasicMaterial({ color: '#fff3a8' }));

  // ── geometry helpers ──
  const geo = {};
  const G = (k, f) => geo[k] || (geo[k] = f());
  function B(g, w, h, d, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const o = kit.box(g, w, h, d, m, x, y, z); o.rotation.set(rx, ry, rz); return o;
  }
  function C(g, r, h, m, x = 0, y = 0, z = 0, axis = 'y', seg = 16, r2 = r) {
    const o = new THREE.Mesh(G(`c${r}|${r2}|${h}|${seg}`, () => new THREE.CylinderGeometry(r, r2, h, seg)), m);
    o.position.set(x, y, z); if (axis === 'x') o.rotation.z = Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2;
    o.castShadow = o.receiveShadow = true; g.add(o); return o;
  }
  function K(g, r, h, m, x, y, z, rx = 0, rz = 0, seg = 12) {
    const o = new THREE.Mesh(G(`k${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), m);
    o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; g.add(o); return o;
  }
  function S(g, r, m, x, y, z, sx = 1, sy = 1, sz = 1) {
    const o = new THREE.Mesh(G('s' + r, () => new THREE.SphereGeometry(r, 18, 12)), m);
    o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); return o;
  }
  function tire(g, r, w, x, y, z, P) {        // a wheel on the side (axle along x)
    C(g, r, w, RUBBER, x, y, z, 'x', 20);
    C(g, r * .55, w + .04, P ? P.C : CHROME, x, y, z, 'x', 12);
    C(g, r * .2, w + .08, CHROME, x, y, z, 'x', 8);
  }

  M.SLOTS = [
    { id: 'head', th: 'หัว', emoji: '🤖' },
    { id: 'chest', th: 'ตัว', emoji: '🛡️' },
    { id: 'arms', th: 'แขน', emoji: '💪' },
    { id: 'legs', th: 'ขา', emoji: '🦿' },
    { id: 'back', th: 'หลัง', emoji: '🚀' },
  ];

  // ════════════════ HEAD (origin = neck, face +z) ════════════════
  function head(g, P, o) {
    C(g, .2, .32, P.D, 0, .16, 0);
    const w = o.w || 1, h = o.h || .9, d = o.d || .95, y = .32 + h / 2, fz = d / 2;
    if (o.shape === 'dome') { S(g, .58, P.A, 0, y + .02, 0, w / 1.05, h / 1.05, d / 1.05); B(g, w * .95, h * .45, d * .9, P.A, 0, y - h * .2, 0); }
    else B(g, w, h, d, P.A, 0, y, 0);
    B(g, w * .86, .16, .08, P.C, 0, y + h * .28, fz + .01);                 // forehead band
    B(g, w * .72, h * .46, .06, P.D, 0, y - h * .04, fz + .02);              // dark face recess
    // eyes
    const ey = y + .02, ez = fz + .07;
    if (o.eyes === 'twin') [-1, 1].forEach(s => B(g, .24, .09, .05, P.E, s * .17, ey, ez, 0, 0, -s * .16));
    else if (o.eyes === 'mono') { B(g, w * .7, .15, .05, P.D, 0, ey, ez - .01); S(g, .085, P.E, .08, ey, ez + .02); }
    else if (o.eyes === 'visor') B(g, w * .7, .13, .05, P.E, 0, ey, ez);
    else if (o.eyes === 'goggle') [-1, 1].forEach(s => { C(g, .15, .07, P.D, s * .2, ey, ez - .01, 'z'); C(g, .1, .09, P.E, s * .2, ey, ez, 'z'); });
    else if (o.eyes === 'tri') [-.22, 0, .22].forEach((x, i) => B(g, .13, .13, .05, P.E, x, ey + (i === 1 ? .05 : 0), ez, 0, 0, Math.PI / 4));
    // mouth
    const my = y - h * .24;
    if (o.mouth === 'vent') [-.12, 0, .12].forEach(x => B(g, .06, .2, .06, P.B, x, my, fz + .05));
    else if (o.mouth === 'mask') { B(g, w * .5, .24, .1, P.B, 0, my, fz + .04); B(g, w * .3, .03, .03, P.D, 0, my, fz + .1); }
    else if (o.mouth === 'grill') { B(g, w * .58, .26, .08, CHROME, 0, my, fz + .04); [-.06, .02].forEach(dy => B(g, w * .54, .03, .03, P.D, 0, my + dy, fz + .09)); }
    else if (o.mouth === 'plate') { B(g, w * .62, h * .34, .1, CHROME, 0, my + .03, fz + .04); B(g, .04, h * .3, .03, P.D, 0, my + .03, fz + .1); }
    // ears
    if (o.ears === 'round') [-1, 1].forEach(s => C(g, .2, .14, P.C, s * (w / 2 + .05), y, 0, 'x'));
    else if (o.ears === 'fin') [-1, 1].forEach(s => B(g, .08, .5, .3, P.B, s * (w / 2 + .05), y + .2, -.05, 0, 0, -s * .35));
    else if (o.ears === 'cyl') [-1, 1].forEach(s => { C(g, .16, .2, CHROME, s * (w / 2 + .08), y, 0, 'x'); C(g, .08, .24, P.C, s * (w / 2 + .1), y, 0, 'x'); });
    else if (o.ears === 'lights') [-1, 1].forEach(s => B(g, .16, .3, .3, glow(s < 0 ? '#ff3344' : '#3d8bff'), s * (w / 2 + .08), y + .05, 0));
    else if (o.ears === 'antenna') [-1, 1].forEach(s => { B(g, .04, .8, .04, CHROME, s * (w / 2 + .02), y + .55, -.1, 0, 0, -s * .2); S(g, .06, P.E, s * (w / 2 + .1), y + .95, -.1); });
    else if (o.ears === 'wolf') [-1, 1].forEach(s => K(g, .2, .5, P.A, s * w * .32, y + h / 2 + .2, -.05, 0, -s * .25, 4));
    // top piece
    const ty = y + h / 2;
    if (o.top === 'v' || o.top === 'v2') {
      const L = o.top === 'v' ? .6 : .95, a = o.top === 'v' ? .85 : 1.1;
      [-1, 1].forEach(s => B(g, .08, L, .08, P.Y, s * Math.sin(a) * L / 2 + s * .06, ty - .05 + Math.cos(a) * L / 2, fz - .02, 0, 0, -s * a));
      B(g, .16, .16, .1, P.C, 0, ty - .04, fz + .02, 0, 0, Math.PI / 4);
    } else if (o.top === 'kabuto') {
      [-1, 1].forEach(s => { B(g, .1, .9, .1, P.Y, s * .32, ty + .25, fz - .02, 0, 0, -s * .75); B(g, .12, .55, .6, P.B, s * (w / 2 + .08), y - .05, 0, 0, 0, s * .4); });
      S(g, .1, P.C, 0, ty - .02, fz + .02);
    } else if (o.top === 'horn') K(g, .14, .7, P.Y, 0, ty + .1, fz - .05, .7);
    else if (o.top === 'twinhorn') [-1, 1].forEach(s => K(g, .12, .6, P.Y, s * w * .38, ty + .15, .1, 0, -s * .5));
    else if (o.top === 'blade') B(g, .08, .6, .7, P.C, 0, ty + .25, -.05);
    else if (o.top === 'mohawk') B(g, .14, .26, d * 1.1, P.C, 0, ty + .1, 0);
    else if (o.top === 'plume') for (let i = 0; i < 4; i++) B(g, .12, .22 + i * .06, .2, P.C, 0, ty + .1 + i * .03, .3 - i * .22);
    else if (o.top === 'crest3') { B(g, .1, .32, .6, P.C, 0, ty + .12, 0); [-1, 1].forEach(s => B(g, .05, .55, .05, CHROME, s * w * .42, ty + .22, -.1, 0, 0, -s * .15)); }
    else if (o.top === 'flames') [-1, 1].forEach(s => [0, 1, 2].forEach(i => B(g, .1, .3 - i * .06, .22, i % 2 ? P.Y : P.C, s * (w / 2 - .05), ty + .05 + i * .12, .2 - i * .2, 0, 0, -s * .5)));
    else if (o.top === 'spoiler') { [-1, 1].forEach(s => B(g, .05, .25, .05, P.D, s * .3, ty + .12, -.25)); B(g, w * 1.05, .07, .3, P.C, 0, ty + .26, -.28); }
    else if (o.top === 'cannon') { B(g, .3, .2, .4, P.B, 0, ty + .08, -.1); C(g, .07, .6, CHROME, 0, ty + .12, .3, 'z'); }
    else if (o.top === 'bolt') [[0, .1, .5], [.1, .35, -.5], [0, .55, .5]].forEach(([x, yy, r]) => B(g, .1, .3, .12, P.Y, x, ty + yy, 0, 0, 0, r));
    else if (o.top === 'dish') { B(g, .04, .4, .04, CHROME, 0, ty + .2, -.1); S(g, .1, P.E, 0, ty + .45, -.1); }
    else if (o.top === 'siren') { B(g, w * .7, .14, .3, P.D, 0, ty + .07, 0); B(g, .25, .14, .26, glow('#ff3344'), -.18, ty + .16, 0); B(g, .25, .14, .26, glow('#3d8bff'), .18, ty + .16, 0); }
    return ty;
  }
  const HEAD = [
    { en: 'V-FIN', style: 'M', o: { top: 'v', eyes: 'twin', mouth: 'vent' } },
    { en: 'GRAND V', style: 'M', o: { top: 'v2', eyes: 'twin', mouth: 'mask', ears: 'round' } },
    { en: 'MONO EYE', style: 'M', o: { shape: 'dome', eyes: 'mono', mouth: 'vent', w: 1.05 } },
    { en: 'RHINO', style: 'M', o: { top: 'horn', eyes: 'mono', mouth: 'mask' } },
    { en: 'FALCON', style: 'M', o: { top: 'blade', eyes: 'visor', mouth: 'vent', ears: 'fin' } },
    { en: 'KNIGHT', style: 'M', o: { top: 'plume', eyes: 'visor', mouth: 'mask', h: 1 } },
    { en: 'SAMURAI', style: 'M', o: { top: 'kabuto', eyes: 'twin', mouth: 'mask' } },
    { en: 'SPARTAN', style: 'M', o: { top: 'mohawk', eyes: 'goggle', mouth: 'vent' } },
    { en: 'OWL', style: 'M', o: { shape: 'dome', eyes: 'goggle', ears: 'fin', w: 1.1 } },
    { en: 'TITAN', style: 'M', o: { top: 'twinhorn', eyes: 'visor', mouth: 'grill', w: 1.25, h: .8 } },
    { en: 'ROADSTER', style: 'T', o: { top: 'crest3', eyes: 'twin', mouth: 'plate' } },
    { en: 'BLAZE', style: 'T', o: { top: 'flames', eyes: 'visor', mouth: 'grill' } },
    { en: 'DOZER', style: 'T', o: { eyes: 'visor', mouth: 'grill', ears: 'cyl', w: 1.15, h: .85 } },
    { en: 'COMET', style: 'T', o: { shape: 'dome', top: 'dish', eyes: 'visor', mouth: 'plate' } },
    { en: 'HOWLER', style: 'T', o: { eyes: 'twin', mouth: 'plate', ears: 'wolf' } },
    { en: 'RACER', style: 'T', o: { top: 'spoiler', eyes: 'visor', mouth: 'grill', w: 1.15, h: .8 } },
    { en: 'PATROL', style: 'T', o: { top: 'siren', eyes: 'twin', mouth: 'grill', ears: 'cyl' } },
    { en: 'HORNET', style: 'T', o: { eyes: 'tri', mouth: 'plate', ears: 'antenna' } },
    { en: 'TANKER', style: 'T', o: { top: 'cannon', eyes: 'visor', mouth: 'grill', ears: 'round' } },
    { en: 'STORM', style: 'T', o: { top: 'bolt', eyes: 'twin', mouth: 'plate', ears: 'fin' } },
  ];

  // ════════════════ CHEST (origin = waist, up to y ≈ 2) ════════════════
  function chest(g, P, o) {
    B(g, 1.1, .55, .9, P.D, 0, .2, 0);                                        // waist
    // hip skirt: front plate + side plates
    const sk = o.skirt || 'plates';
    if (sk === 'plates') { [-1, 1].forEach(s => B(g, .62, .62, .14, P.A, s * .36, -.05, .52, -.12)); B(g, .3, .4, .16, P.C, 0, .05, .55); }
    else if (sk === 'long') { [-1, 1].forEach(s => B(g, .55, .85, .14, P.B, s * .34, -.18, .52, -.1)); B(g, .25, .7, .16, P.C, 0, -.1, .56); }
    else if (sk === 'bumper') { B(g, 1.5, .35, .3, CHROME, 0, .05, .5); [-1, 1].forEach(s => B(g, .26, .14, .05, glow('#fff3c4'), s * .5, .07, .67)); }
    [-1, 1].forEach(s => B(g, .16, .6, .8, P.A, s * .7, .0, 0));                // side plates
    // torso block
    const sh = o.shape || 'block';
    if (sh === 'v') { B(g, 2.25, .85, 1.3, P.A, 0, 1.6, 0); B(g, 1.6, .7, 1.15, P.A, 0, .95, 0); }
    else if (sh === 'wide') B(g, 2.5, 1.15, 1.3, P.A, 0, 1.35, 0);
    else if (sh === 'slim') B(g, 1.75, 1.45, 1.15, P.A, 0, 1.25, 0);
    else if (sh === 'round') { B(g, 1.95, 1.3, 1.25, P.A, 0, 1.3, 0); S(g, .62, P.B, 0, 1.35, .35, 1.2, 1, .6); }
    else if (sh === 'car') { B(g, 2.2, 1.35, 1.3, P.A, 0, 1.3, 0); B(g, 2.25, .14, 1.35, P.B, 0, 1.98, 0); }
    else B(g, 2.05, 1.35, 1.3, P.A, 0, 1.3, 0);
    B(g, 1.15, .26, 1.0, P.B, 0, 2.02, 0);                                    // collar
    const fz = .66;
    if (o.style === 'M') {
      // chest plates with vents + a core
      [-1, 1].forEach(s => {
        B(g, .78, .5, .14, P.B, s * .47, 1.55, fz + .02);
        if (o.vents) [0, 1, 2].forEach(i => B(g, .5, .05, .05, P.D, s * .47, 1.42 + i * .1, fz + .1));
      });
      if (o.core === 'gem') B(g, .3, .3, .12, P.E, 0, 1.2, fz + .05, 0, 0, Math.PI / 4);
      else if (o.core === 'reactor') { const t = new THREE.Mesh(G('torus', () => new THREE.TorusGeometry(.22, .06, 8, 20)), P.E); t.position.set(0, 1.15, fz + .06); g.add(t); S(g, .12, P.C, 0, 1.15, fz + .04); }
      else if (o.core === 'cockpit') B(g, .55, .38, .1, GLASS, 0, 1.12, fz + .04);
      else if (o.core === 'star') [0, 1].forEach(i => B(g, .3, .3, .1, P.C, 0, 1.15, fz + .05, 0, 0, i * Math.PI / 4));
      else if (o.core === 'vent') [0, 1, 2, 3].forEach(i => B(g, .6, .05, .05, P.D, 0, .95 + i * .1, fz + .05));
      if (o.collarFins) [-1, 1].forEach(s => B(g, .1, .5, .5, P.C, s * .55, 2.2, .2, 0, 0, s * .4));
    } else {
      // car front: windscreen, bonnet, grille, headlights
      [-1, 1].forEach(s => { B(g, .86, .62, .06, GLASS, s * .45, 1.5, fz + .04, -.15); B(g, .9, .07, .1, P.B, s * .45, 1.83, fz + .06); });
      B(g, .08, .66, .1, P.B, 0, 1.5, fz + .07);
      const gr = o.grill || 'bars';
      if (gr === 'bars') { B(g, 1.1, .4, .1, CHROME, 0, .95, fz + .04); [0, 1, 2].forEach(i => B(g, 1.0, .04, .05, P.D, 0, .85 + i * .1, fz + .1)); }
      else if (gr === 'mesh') { B(g, 1.0, .38, .1, P.D, 0, .95, fz + .04); for (let i = 0; i < 5; i++) B(g, .04, .34, .05, CHROME, -.4 + i * .2, .95, fz + .1); }
      else if (gr === 'big') { B(g, 1.4, .5, .12, CHROME, 0, .95, fz + .04); B(g, 1.3, .04, .05, P.D, 0, .95, fz + .11); }
      if (o.lights !== false) [-1, 1].forEach(s => B(g, .3, .16, .06, glow('#fff3c4'), s * .78, .98, fz + .06));
      if (o.badge) B(g, .26, .26, .08, P.C, 0, 1.18, fz + .06, 0, 0, Math.PI / 4);
      if (o.stripes) [-1, 1].forEach(s => B(g, .14, 1.3, .03, P.C, s * .14, 1.3, fz + .02));
    }
  }
  const CHEST = [
    { en: 'GUARDIAN', style: 'M', o: { core: 'gem', vents: true } },
    { en: 'V-FRAME', style: 'M', o: { shape: 'v', core: 'reactor', vents: true } },
    { en: 'HEAVY', style: 'M', o: { shape: 'wide', core: 'vent', skirt: 'long' } },
    { en: 'PILOT', style: 'M', o: { core: 'cockpit', vents: false } },
    { en: 'STAR CORE', style: 'M', o: { shape: 'v', core: 'star', collarFins: true } },
    { en: 'ROUND', style: 'M', o: { shape: 'round', core: 'gem' } },
    { en: 'SPEEDER', style: 'M', o: { shape: 'slim', core: 'reactor', skirt: 'long' } },
    { en: 'FORTRESS', style: 'M', o: { shape: 'wide', core: 'reactor', vents: true, collarFins: true } },
    { en: 'COMMANDER', style: 'M', o: { shape: 'v', core: 'gem', vents: true, collarFins: true, skirt: 'long' } },
    { en: 'SCOUT', style: 'M', o: { shape: 'slim', core: 'star' } },
    { en: 'COUPE', style: 'T', o: { shape: 'car', grill: 'bars', skirt: 'bumper' } },
    { en: 'MUSCLE', style: 'T', o: { shape: 'car', grill: 'big', badge: true, stripes: true, skirt: 'bumper' } },
    { en: 'TRUCK', style: 'T', o: { shape: 'wide', grill: 'big', skirt: 'bumper' } },
    { en: 'RALLY', style: 'T', o: { grill: 'mesh', badge: true, skirt: 'bumper' } },
    { en: 'POLICE', style: 'T', o: { shape: 'car', grill: 'bars', badge: true, skirt: 'bumper' } },
    { en: 'SPORT', style: 'T', o: { shape: 'v', grill: 'mesh', stripes: true, skirt: 'bumper' } },
    { en: 'JEEP', style: 'T', o: { grill: 'bars', lights: true } },
    { en: 'RACECAR', style: 'T', o: { shape: 'slim', grill: 'mesh', stripes: true, badge: true, skirt: 'bumper' } },
    { en: 'VAN', style: 'T', o: { shape: 'wide', grill: 'mesh', skirt: 'bumper' } },
    { en: 'HOTROD', style: 'T', o: { shape: 'v', grill: 'big', badge: true, skirt: 'bumper' } },
  ];

  // ════════════════ ARMS (origin = shoulder, side s = −1 left / +1 right, hangs down) ════════════════
  function arm(g, P, o, s) {
    C(g, .22, .5, P.D, 0, 0, 0, 'x');
    const sh = o.sh || 'block';
    if (sh === 'block') B(g, .85, .7, .95, P.A, s * .22, .08, 0);
    else if (sh === 'round') S(g, .5, P.A, s * .2, .05, 0, 1, .9, 1);
    else if (sh === 'spike') { B(g, .85, .7, .95, P.A, s * .22, .08, 0); [-.25, .25].forEach(z => K(g, .1, .45, P.Y, s * .4, .62, z, 0, -s * .3)); }
    else if (sh === 'layer') [0, 1, 2].forEach(i => B(g, .9 - i * .08, .22, .95 - i * .1, i % 2 ? P.B : P.A, s * (.22 + i * .04), .3 - i * .2, 0, 0, 0, -s * .25));
    else if (sh === 'wing') { B(g, .85, .7, .95, P.A, s * .22, .08, 0); B(g, .1, .7, .6, P.C, s * .62, .4, -.1, 0, 0, -s * .3); }
    else if (sh === 'big') { B(g, 1.05, .85, 1.1, P.A, s * .3, .12, 0); B(g, .5, .14, 1.12, P.C, s * .5, .4, 0); }
    else if (sh === 'wheel') { B(g, .7, .6, .85, P.A, s * .2, .05, 0); tire(g, .48, .3, s * .62, .1, 0, P); }
    else if (sh === 'exhaust') { B(g, .8, .65, .9, P.A, s * .22, .05, 0); [-.18, .18].forEach(z => C(g, .08, .7, CHROME, s * .3, .55, z)); }
    else if (sh === 'tank') { C(g, .4, .9, P.A, s * .25, .1, 0, 'z'); C(g, .42, .1, P.C, s * .25, .1, .35, 'z'); }
    else if (sh === 'light') { B(g, .85, .65, .95, P.A, s * .22, .05, 0); B(g, .5, .18, .2, glow('#fff3c4'), s * .25, .45, .3); }
    // upper arm, elbow, forearm, hand
    B(g, .36, .72, .36, P.D, 0, -.62, 0);
    C(g, .18, .45, P.D, 0, -1.02, 0, 'x');
    const fw = o.fat ? .68 : .55;
    B(g, fw, .9, fw + .05, P.A, 0, -1.42, 0);
    B(g, fw + .04, .14, fw + .08, P.B, 0, -1.08, 0);
    const hand = new THREE.Group(); hand.position.set(0, -2.02, .05); g.add(hand);
    B(hand, .38, .34, .4, P.D, 0, 0, 0);
    g.userData.hand = hand;
    const fo = o.fore;
    if (fo === 'shield' && s < 0) { B(g, .12, 1.45, .95, P.B, s * .44, -1.35, .1); B(g, .14, .9, .55, P.A, s * .46, -1.35, .1); B(g, .16, .22, .22, P.C, s * .48, -1.2, .1, Math.PI / 4); }
    if (fo === 'roundshield' && s < 0) { C(g, .6, .12, P.B, s * .42, -1.35, .1, 'x', 20); C(g, .3, .16, P.C, s * .44, -1.35, .1, 'x', 16); }
    if ((fo === 'shield' || fo === 'roundshield' || fo === 'cannon') && s > 0) { C(g, .1, .8, CHROME, .0, -1.55, .55, 'z'); B(g, .26, .3, .5, P.D, 0, -1.5, .2); }
    if (fo === 'cannon' && s < 0) C(g, .1, .8, CHROME, 0, -1.55, .55, 'z');
    if (fo === 'blade') B(g, .05, 1.0, .22, P.E, s * .32, -1.5, 0);
    if (fo === 'gatling' && s > 0) { [0, 1, 2].forEach(i => C(g, .05, .9, CHROME, Math.cos(i * 2.1) * .1, -1.6 + Math.sin(i * 2.1) * .1, .5, 'z', 8)); C(g, .2, .3, P.D, 0, -1.6, .1, 'z'); }
    if (fo === 'spikes') [-.2, .2].forEach(z => K(g, .08, .3, P.Y, s * .35, -1.3, z, 0, -s * Math.PI / 2));
    if (fo === 'drill' && s > 0) { K(hand, .22, .7, CHROME, 0, -.5, 0, Math.PI); }
    if (fo === 'hook' && s > 0) { B(hand, .08, .4, .08, CHROME, 0, -.35, 0); B(hand, .25, .08, .08, CHROME, -.1, -.55, 0); }
    if (fo === 'blaster' && s > 0) { B(hand, .24, .28, .9, P.D, 0, .0, .4); C(hand, .07, .4, CHROME, 0, .05, .95, 'z'); }
    if (fo === 'saw' && s > 0) { C(g, .45, .06, CHROME, s * .38, -1.45, 0, 'x', 14); C(g, .1, .1, P.C, s * .4, -1.45, 0, 'x'); }
    if (fo === 'fist') { hand.scale.setScalar(1.45); }
    if (fo === 'wheel2') tire(g, .38, .26, s * .42, -1.5, 0, P);
    if (fo === 'missile' && s > 0) { B(g, .3, .55, .5, P.B, s * .35, -1.3, .05); [-.12, .12].forEach(z => K(g, .06, .2, glow('#ff4040'), s * .35, -1.0, z)); }
  }
  const ARMS = [
    { en: 'SHIELD & GUN', style: 'M', o: { sh: 'block', fore: 'shield' } },
    { en: 'ROUND SHIELD', style: 'M', o: { sh: 'round', fore: 'roundshield' } },
    { en: 'SPIKE GUARD', style: 'M', o: { sh: 'spike', fore: 'spikes' } },
    { en: 'LAYERED', style: 'M', o: { sh: 'layer', fore: 'blade' } },
    { en: 'WING SHOULDER', style: 'M', o: { sh: 'wing', fore: 'blade' } },
    { en: 'HEAVY CANNON', style: 'M', o: { sh: 'big', fore: 'cannon', fat: true } },
    { en: 'GATLING', style: 'M', o: { sh: 'block', fore: 'gatling' } },
    { en: 'MISSILE', style: 'M', o: { sh: 'layer', fore: 'missile' } },
    { en: 'GIANT FISTS', style: 'M', o: { sh: 'big', fore: 'fist', fat: true } },
    { en: 'KNIGHT', style: 'M', o: { sh: 'round', fore: 'shield' } },
    { en: 'WHEEL SHOULDER', style: 'T', o: { sh: 'wheel', fore: 'blaster' } },
    { en: 'EXHAUST', style: 'T', o: { sh: 'exhaust', fore: 'fist', fat: true } },
    { en: 'TOW HOOK', style: 'T', o: { sh: 'wheel', fore: 'hook' } },
    { en: 'DRILL', style: 'T', o: { sh: 'tank', fore: 'drill', fat: true } },
    { en: 'SAW', style: 'T', o: { sh: 'block', fore: 'saw' } },
    { en: 'HEADLIGHT', style: 'T', o: { sh: 'light', fore: 'blaster' } },
    { en: 'TIRE ARMS', style: 'T', o: { sh: 'exhaust', fore: 'wheel2' } },
    { en: 'TANKER', style: 'T', o: { sh: 'tank', fore: 'blaster' } },
    { en: 'BIG RIG', style: 'T', o: { sh: 'wheel', fore: 'fist', fat: true } },
    { en: 'ROCKETEER', style: 'T', o: { sh: 'light', fore: 'missile' } },
  ];

  // ════════════════ LEGS (origin = hip joint, side s, down to −2.45) ════════════════
  function leg(g, P, o, s) {
    C(g, .24, .45, P.D, 0, 0, 0, 'x');
    const tw = o.heavy ? .78 : o.slim ? .5 : .62;
    B(g, tw, .95, tw + .08, P.A, 0, -.6, 0);
    B(g, .42, .3, .42, P.D, 0, -1.12, 0);
    const kn = o.knee || 'plate';
    if (kn === 'plate') B(g, .5, .45, .2, P.B, 0, -1.15, .36, -.2);
    else if (kn === 'spike') { B(g, .45, .4, .2, P.B, 0, -1.15, .34); K(g, .12, .4, P.Y, 0, -1.05, .5, Math.PI / 2.4); }
    else if (kn === 'round') S(g, .26, P.C, 0, -1.15, .3);
    const sw = o.heavy ? .9 : o.slim ? .62 : .74;
    B(g, sw, 1.0, sw + .15, P.A, 0, -1.7, 0);
    B(g, sw + .03, .14, sw + .18, P.B, 0, -1.3, 0);
    if (o.thruster) { B(g, .4, .55, .3, P.D, 0, -1.65, -(sw / 2 + .12)); C(g, .14, .2, CHROME, 0, -1.98, -(sw / 2 + .12)); }
    if (o.fins) B(g, .08, .6, .45, P.C, s * (sw / 2 + .05), -1.6, -.1, 0, 0, s * .2);
    if (o.wheel) tire(g, .44, .3, s * (sw / 2 + .18), -1.8, -.12, P);
    if (o.tread) { B(g, .26, 1.1, 1.05, RUBBER, s * (sw / 2 + .14), -1.75, 0); for (let i = 0; i < 5; i++) B(g, .28, .05, .08, CHROME, s * (sw / 2 + .15), -2.2 + i * .23, .5); }
    if (o.pipes) [-.12, .12].forEach(z => C(g, .06, .9, CHROME, s * (sw / 2 + .06), -1.6, z - .2));
    // foot
    const ft = o.foot || 'boot';
    if (ft === 'boot') { B(g, .82, .34, 1.25, P.B, 0, -2.27, .16); B(g, .6, .12, .3, P.C, 0, -2.1, .7); }
    else if (ft === 'claw') { B(g, .7, .3, .8, P.B, 0, -2.28, 0); [-.22, 0, .22].forEach(x => B(g, .16, .2, .45, P.D, x, -2.33, .55)); }
    else if (ft === 'big') B(g, 1.0, .4, 1.45, P.B, 0, -2.25, .18);
    else if (ft === 'wheel') { B(g, .7, .3, 1.0, P.B, 0, -2.25, .1); tire(g, .2, .7, 0, -2.3, .55); }
    const flame = new THREE.Group(); flame.position.set(0, -2.5, -.05); g.add(flame);
    K(flame, .22, .9, FLAME, 0, -.45, 0, Math.PI); K(flame, .11, .5, FLAME2, 0, -.25, 0, Math.PI);
    flame.visible = false; g.userData.flame = flame;
  }
  const LEGS = [
    { en: 'STANDARD', style: 'M', o: { knee: 'plate', thruster: true } },
    { en: 'HEAVY', style: 'M', o: { heavy: true, knee: 'plate', foot: 'big', thruster: true } },
    { en: 'RUNNER', style: 'M', o: { slim: true, knee: 'round', foot: 'claw' } },
    { en: 'SPIKE KNEE', style: 'M', o: { knee: 'spike', thruster: true } },
    { en: 'FINNED', style: 'M', o: { knee: 'plate', fins: true, thruster: true } },
    { en: 'RAPTOR', style: 'M', o: { slim: true, knee: 'spike', foot: 'claw', fins: true } },
    { en: 'FORTRESS', style: 'M', o: { heavy: true, knee: 'round', foot: 'big' } },
    { en: 'JET BOOTS', style: 'M', o: { knee: 'plate', thruster: true, fins: true, foot: 'big' } },
    { en: 'KNIGHT', style: 'M', o: { knee: 'round', foot: 'boot', fins: true } },
    { en: 'SKY LEGS', style: 'M', o: { slim: true, knee: 'plate', thruster: true } },
    { en: 'WHEEL LEGS', style: 'T', o: { wheel: true } },
    { en: 'TREADS', style: 'T', o: { heavy: true, tread: true, foot: 'big' } },
    { en: 'HOT PIPES', style: 'T', o: { pipes: true, wheel: true } },
    { en: 'SKATE', style: 'T', o: { slim: true, foot: 'wheel', knee: 'round' } },
    { en: 'MONSTER', style: 'T', o: { heavy: true, wheel: true, knee: 'spike', foot: 'big' } },
    { en: 'RACER', style: 'T', o: { slim: true, wheel: true, fins: true } },
    { en: 'DOZER', style: 'T', o: { heavy: true, tread: true, knee: 'plate' } },
    { en: 'STREET', style: 'T', o: { wheel: true, pipes: true, foot: 'claw' } },
    { en: 'HIGHWAY', style: 'T', o: { wheel: true, knee: 'round', foot: 'big' } },
    { en: 'ROCKET WHEELS', style: 'T', o: { wheel: true, thruster: true, fins: true } },
  ];

  // ════════════════ BACK (origin = middle of the torso's back, things stick out towards −z) ════════════════
  function back(g, P, o) {
    const k = o.k;
    B(g, 1.2, 1.0, .3, P.D, 0, 0, -.1);
    if (k === 'twin') [-1, 1].forEach(s => { B(g, .45, 1.0, .55, P.B, s * .42, .05, -.4); C(g, .17, .3, CHROME, s * .42, -.6, -.4, 'y', 14, .22); });
    else if (k === 'quad') [-1, 1].forEach(s => [-1, 1].forEach(t => { C(g, .15, .7, P.B, s * .38, t * .35, -.42, 'z'); C(g, .17, .12, CHROME, s * .38, t * .35, -.82, 'z'); }));
    else if (k === 'binder') [-1, 1].forEach(s => { B(g, .38, 1.7, .75, P.A, s * .95, .45, -.4, 0, 0, s * .35); B(g, .4, .3, .8, P.C, s * 1.2, 1.15, -.4, 0, 0, s * .35); });
    else if (k === 'funnels') for (let i = 0; i < 6; i++) { const a = -1.1 + i * .44; B(g, .14, 1.3, .26, i % 2 ? P.B : P.A, Math.sin(a) * .9, .55 + Math.cos(a) * .6, -.45, 0, 0, -a); }
    else if (k === 'cannon') { B(g, .8, .9, .5, P.B, 0, 0, -.35); C(g, .16, 2.6, CHROME, .62, .95, .35, 'z'); B(g, .35, .35, .9, P.D, .62, .95, -.5); }
    else if (k === 'sabers') { B(g, .9, .85, .45, P.B, 0, 0, -.35); [-1, 1].forEach(s => { C(g, .07, .55, CHROME, s * .3, .7, -.4, 'y', 10); C(g, .09, .1, P.C, s * .3, .45, -.4, 'y', 10); }); }
    else if (k === 'wings') [-1, 1].forEach(s => { B(g, 1.9, .12, .9, P.A, s * 1.1, .55, -.45, 0, 0, s * .45); B(g, 1.4, .13, .25, P.C, s * 1.15, .5, -.12, 0, 0, s * .45); });
    else if (k === 'halo') { const t = new THREE.Mesh(G('halo', () => new THREE.TorusGeometry(1.0, .07, 8, 36)), P.E); t.position.set(0, 1.25, -.45); g.add(t); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B(g, .16, .16, .12, P.C, Math.cos(a), 1.25 + Math.sin(a), -.45); } }
    else if (k === 'tanks') [-1, 1].forEach(s => { C(g, .26, 1.2, P.B, s * .35, 0, -.45); S(g, .26, P.B, s * .35, .6, -.45); C(g, .14, .2, CHROME, s * .35, -.7, -.45); });
    else if (k === 'radar') { B(g, .7, .8, .4, P.B, 0, 0, -.3); B(g, .06, .8, .06, CHROME, 0, .8, -.4); C(g, .55, .1, P.A, 0, 1.2, -.4, 'y', 20); }
    else if (k === 'doors') [-1, 1].forEach(s => { const d = new THREE.Group(); d.position.set(s * .4, .3, -.25); d.rotation.set(0, s * .35, s * .55); g.add(d); B(d, 1.1, .85, .1, P.A, s * .55, 0, 0); B(d, .7, .38, .11, GLASS, s * .55, .16, 0); B(d, .2, .05, .12, CHROME, s * .9, -.1, .02); });
    else if (k === 'spoiler') { B(g, .9, .8, .4, P.B, 0, 0, -.3); [-1, 1].forEach(s => B(g, .08, .7, .08, P.D, s * .45, .65, -.5)); B(g, 2.2, .1, .55, P.C, 0, 1.02, -.55); [-1, 1].forEach(s => B(g, .08, .35, .6, P.C, s * 1.1, .92, -.55)); }
    else if (k === 'roof') { B(g, 1.6, .4, 1.0, P.A, 0, .5, -.6); [-1, 1].forEach(s => B(g, .05, .28, .75, GLASS, s * .81, .5, -.6)); B(g, 1.4, .05, .7, P.C, 0, .73, -.6); }
    else if (k === 'jets') [-1, 1].forEach(s => { C(g, .3, 1.2, P.B, s * .55, .2, -.5, 'y'); C(g, .32, .12, CHROME, s * .55, .82, -.5); C(g, .2, .2, P.D, s * .55, -.48, -.5); });
    else if (k === 'missiles') [-1, 1].forEach(s => { B(g, .55, .8, .6, P.B, s * .5, .55, -.4); [-.13, .13].forEach(x => [-.15, .15].forEach(z => K(g, .07, .22, glow('#ff4040'), s * .5 + x, 1.05, -.4 + z))); });
    else if (k === 'exhausts') { B(g, 1.0, .8, .4, P.B, 0, 0, -.3); [-.36, -.12, .12, .36].forEach(x => { C(g, .08, .9, CHROME, x, .7, -.45); C(g, .1, .08, P.D, x, 1.16, -.45); }); }
    else if (k === 'ladder') { B(g, .9, .8, .4, P.B, 0, 0, -.3); const L = new THREE.Group(); L.position.set(0, .5, -.5); L.rotation.x = -.35; g.add(L); [-1, 1].forEach(s => B(L, .07, 2.2, .07, CHROME, s * .3, 1.0, 0)); for (let i = 0; i < 7; i++) B(L, .6, .05, .05, CHROME, 0, .1 + i * .3, 0); }
    else if (k === 'rotor') { B(g, .7, .8, .4, P.B, 0, 0, -.3); B(g, .08, 1.0, .08, CHROME, 0, .9, -.4); const r = new THREE.Group(); r.position.set(0, 1.42, -.4); g.add(r); B(r, 3.2, .05, .2, P.D, 0, 0, 0); B(r, .2, .05, 3.2, P.D, 0, 0, 0); g.userData.spin = r; }
    else if (k === 'container') { B(g, 1.6, 1.3, .8, P.A, 0, .3, -.6); for (let i = 0; i < 4; i++) B(g, .05, 1.2, .82, P.B, -.6 + i * .4, .3, -.6); }
    else if (k === 'booster') { C(g, .38, 1.5, P.A, 0, .2, -.6); K(g, .38, .5, P.C, 0, 1.2, -.6); C(g, .26, .25, CHROME, 0, -.65, -.6, 'y', 14, .34); }
    else if (k === 'surf') { const b = B(g, .7, 2.2, .12, P.C, 0, .4, -.45); b.rotation.z = .2; B(g, .1, 2.0, .13, P.A, 0, .4, -.44, 0, 0, .2); }
  }
  const BACK = [
    { en: 'TWIN BOOSTER', style: 'M', o: { k: 'twin' } },
    { en: 'QUAD BOOSTER', style: 'M', o: { k: 'quad' } },
    { en: 'WING BINDER', style: 'M', o: { k: 'binder' } },
    { en: 'FAN FINS', style: 'M', o: { k: 'funnels' } },
    { en: 'SHOULDER CANNON', style: 'M', o: { k: 'cannon' } },
    { en: 'TWIN SABERS', style: 'M', o: { k: 'sabers' } },
    { en: 'SKY WINGS', style: 'M', o: { k: 'wings' } },
    { en: 'HALO', style: 'M', o: { k: 'halo' } },
    { en: 'FUEL TANKS', style: 'M', o: { k: 'tanks' } },
    { en: 'RADAR', style: 'M', o: { k: 'radar' } },
    { en: 'CAR DOORS', style: 'T', o: { k: 'doors' } },
    { en: 'SPOILER', style: 'T', o: { k: 'spoiler' } },
    { en: 'CAR ROOF', style: 'T', o: { k: 'roof' } },
    { en: 'JET ENGINES', style: 'T', o: { k: 'jets' } },
    { en: 'MISSILE PODS', style: 'T', o: { k: 'missiles' } },
    { en: 'EXHAUST STACK', style: 'T', o: { k: 'exhausts' } },
    { en: 'FIRE LADDER', style: 'T', o: { k: 'ladder' } },
    { en: 'ROTOR', style: 'T', o: { k: 'rotor' } },
    { en: 'CONTAINER', style: 'T', o: { k: 'container' } },
    { en: 'BIG ROCKET', style: 'T', o: { k: 'booster' } },
  ];
  M.PARTS = { head: HEAD, chest: CHEST, arms: ARMS, legs: LEGS, back: BACK };

  M.SCHEMES = [
    { id: 'hero',   th: 'ฮีโร่',     A: '#f2f4f8', B: '#1fa8a0', C: '#ff8a1f', D: '#3a3f4b', E: '#5ff2ff' },
    { id: 'crimson', th: 'แดงเพลิง', A: '#d7263d', B: '#7a0f1d', C: '#ffd23f', D: '#2b2b33', E: '#ffec5c' },
    { id: 'night',  th: 'ราตรี',     A: '#2b2f3a', B: '#6c3bd1', C: '#ff2fb3', D: '#15171d', E: '#ff4dd2' },
    { id: 'forest', th: 'ป่า',       A: '#3f8f4f', B: '#c9b37a', C: '#ff8a1f', D: '#2e3528', E: '#ffd24d' },
    { id: 'gold',   th: 'ทองคำ',     A: '#f0c03a', B: '#fff4cf', C: '#e63946', D: '#4a3a20', E: '#ffffff' },
    { id: 'frost',  th: 'น้ำแข็ง',   A: '#dff3ff', B: '#5fb7ff', C: '#ffffff', D: '#33475b', E: '#9ad8ff' },
    { id: 'fire',   th: 'ไฟ',        A: '#ff6a1f', B: '#ffd23f', C: '#b5179e', D: '#3a1f1a', E: '#fffb8a' },
    { id: 'sea',    th: 'ทะเล',      A: '#1fa8a0', B: '#f4f1e8', C: '#ffb000', D: '#20343a', E: '#7fffe7' },
    { id: 'police', th: 'ตำรวจ',     A: '#f4f6fa', B: '#1d2a44', C: '#e63946', D: '#202634', E: '#4fc3ff' },
    { id: 'sunset', th: 'พระอาทิตย์ตก', A: '#ff7aa2', B: '#ffd2a1', C: '#6a4cff', D: '#3b2a3a', E: '#fff0a0' },
    { id: 'steel',  th: 'เหล็ก',     A: '#9aa4b1', B: '#5c6675', C: '#ffcc00', D: '#2a2f36', E: '#ff4040' },
    { id: 'lime',   th: 'มะนาว',     A: '#b8f23a', B: '#26262e', C: '#00d1ff', D: '#2a2a2a', E: '#b8ff3a' },
  ];

  // 20 ready robots (part numbers are indexes into PARTS[slot]: 0–9 mecha, 10–19 transform)
  const R = (id, en, th, scheme, head, chest, arms, legs, back, power, speed, armor, car) => ({ id, en, th, scheme, parts: { head, chest, arms, legs, back }, power, speed, armor, car });
  // car looks (v3.11): each car-bot turns into its own kind of car; a custom robot gets one from its back part
  M.CARS = ['sport', 'muscle', 'truck', 'dozer', 'police', 'racer', 'tanker', 'rally', 'roadster', 'fire'];
  M.PRESETS = [
    R('nova',    'NOVA STRIKER',   'โนวา สไตรเกอร์',   'hero',    0, 0, 0, 0, 0, 7, 7, 7),
    R('azure',   'AZURE KNIGHT',   'อัศวินฟ้าคราม',     'frost',   5, 8, 9, 8, 6, 6, 6, 9),
    R('crimson', 'CRIMSON FALCON', 'เหยี่ยวเพลิง',      'crimson', 4, 6, 4, 9, 6, 7, 10, 5),
    R('titan',   'IRON TITAN',     'ไททันเหล็ก',        'steel',   9, 7, 5, 6, 4, 10, 3, 10),
    R('viper',   'SHADOW VIPER',   'อสรพิษเงา',         'night',   1, 1, 3, 5, 3, 8, 8, 6),
    R('guardian','STAR GUARDIAN',  'ผู้พิทักษ์ดวงดาว',  'gold',    1, 4, 1, 7, 7, 8, 7, 8),
    R('rhino',   'THUNDER RHINO',  'แรดสายฟ้า',          'forest',  3, 2, 6, 1, 8, 9, 4, 9),
    R('samurai', 'JADE SAMURAI',   'ซามูไรหยก',          'sea',     6, 4, 3, 3, 5, 9, 7, 7),
    R('spartan', 'SUN SPARTAN',    'สปาร์ตันสุริยะ',     'fire',    7, 0, 7, 4, 1, 8, 7, 7),
    R('owl',     'FROST OWL',      'นกฮูกน้ำแข็ง',       'frost',   8, 3, 1, 2, 9, 6, 8, 6),
    R('blazer',  'ROAD BLAZER',    'โรดเบลเซอร์',        'crimson', 11, 11, 10, 10, 11, 7, 9, 6, 'sport'),
    R('wolf',    'TURBO WOLF',     'หมาป่าเทอร์โบ',      'steel',   14, 15, 11, 12, 15, 8, 8, 7, 'muscle'),
    R('highway', 'HIGHWAY HERO',   'ฮีโร่ทางด่วน',       'hero',    10, 10, 15, 18, 10, 7, 8, 8, 'truck'),
    R('dozer',   'DOZER MAX',      'โดเซอร์แม็กซ์',      'gold',    12, 12, 13, 16, 18, 10, 3, 10, 'dozer'),
    R('patrol',  'SIREN PATROL',   'สายตรวจไซเรน',       'police',  16, 14, 10, 10, 12, 7, 9, 7, 'police'),
    R('hornet',  'NITRO HORNET',   'แตนไนโตร',           'lime',    17, 17, 19, 19, 14, 8, 10, 5, 'racer'),
    R('tanker',  'SKY TANKER',     'สกายแทงเกอร์',       'sea',     18, 18, 17, 11, 19, 9, 5, 9, 'tanker'),
    R('storm',   'STORM RACER',    'สตอร์มเรเซอร์',      'night',   19, 19, 16, 15, 11, 7, 10, 6, 'rally'),
    R('sunset',  'SUNSET ROADSTER','โรดสเตอร์แสงอาทิตย์', 'sunset', 15, 13, 14, 13, 13, 7, 9, 6, 'roadster'),
    R('rescue',  'RESCUE TITAN',   'ไททันกู้ภัย',        'fire',    13, 16, 12, 17, 16, 8, 6, 9, 'fire'),
  ];


  // ── the extra bits for each kind of car (added to the vehicle group; the robot's back is the roof, about y 2) ──
  const CARKIT = {
    sport(v, P) { [-1, 1].forEach(s => B(v, .14, .5, 4.2, P.C, s * 1.32, .95, .1)); B(v, 2.8, .1, .7, P.D, 0, 2.35, -2.5); [-1, 1].forEach(s => B(v, .1, .45, .1, P.D, s * 1, 2.1, -2.5)); },
    muscle(v, P) { B(v, 1, .35, 1.1, P.D, 0, 1.6, 2.1); B(v, .7, .1, .1, glow('#ffb23d'), 0, 1.7, 2.66); [-1, 1].forEach(s => C(v, .14, .9, CHROME, s * .7, .7, -2.9, 'z')); },
    truck(v, P) { [-1, 1].forEach(s => { C(v, .16, 2.6, CHROME, s * 1.35, 2.2, .9); C(v, .2, .2, metal('#333'), s * 1.35, 3.5, .9); }); B(v, 2.9, .5, .4, CHROME, 0, .9, 2.85); [-1, 1].forEach(s => B(v, .5, .3, .08, glow('#fff3c4'), s * .9, 1.4, 2.9)); },
    dozer(v, P) { B(v, 3.6, 1.3, .25, P.Y, 0, .95, 3.25, -.25); [-1, 1].forEach(s => B(v, .2, .2, 1, P.D, s * 1.2, .9, 2.7)); C(v, .2, .3, glow('#ffb23d'), 0, 2.35, .4); },
    police(v, P) { B(v, 1.6, .16, .4, P.D, 0, 2.3, .3); B(v, .6, .2, .34, glow('#ff2f4a'), -.42, 2.44, .3); B(v, .6, .2, .34, glow('#2f8cff'), .42, 2.44, .3); [-1, 1].forEach(s => B(v, .06, .4, 3.6, glow('#ffffff'), s * 1.33, 1.05, 0)); },
    racer(v, P) { B(v, 3.2, .12, .9, P.C, 0, 2.7, -2.6); [-1, 1].forEach(s => B(v, .12, .9, .9, P.D, s * 1.4, 2.25, -2.6)); B(v, 2.6, .1, .8, P.D, 0, .35, 3); [-1, 1].forEach(s => B(v, .1, .18, 4.4, glow(P.s.E), s * 1.2, .25, 0)); },
    tanker(v, P) { C(v, .95, 2.6, CHROME, 0, 2.75, -1.4, 'z', 20); [-1.4, -.2].forEach(z => C(v, 1, .1, P.C, 0, 2.75, z - .4, 'z', 20)); B(v, .6, .2, .6, P.D, 0, 3.75, -1.4); },
    rally(v, P) { B(v, 2, .12, 1, P.D, 0, 2.3, .4); [-.75, -.25, .25, .75].forEach(x => S(v, .17, glow('#fff3a0'), x, 2.42, .95)); [-1, 1].forEach(s => B(v, .5, .5, .06, P.D, s * 1.45, .5, -2.4)); },
    roadster(v, P) { [-1, 1].forEach(s => { S(v, .3, CHROME, s * .85, 1.25, 2.55); S(v, .2, glow('#fff3c4'), s * .85, 1.25, 2.72); }); B(v, 2.4, .5, .08, GLASS, 0, 2.2, 1.4, -.5); B(v, 2.8, .2, .2, CHROME, 0, .55, 2.8); },
    fire(v, P) { [-1, 1].forEach(s => B(v, .1, .1, 4.4, metal('#c9ccd2'), s * .5, 2.45, -.4)); for (let i = 0; i < 8; i++) B(v, 1.05, .08, .08, metal('#c9ccd2'), 0, 2.45, -2.4 + i * .55); B(v, .6, .22, .3, glow('#ff2f4a'), -.4, 2.35, 1.6); B(v, .6, .22, .3, glow('#ff2f4a'), .4, 2.35, 1.6); },
  };

  // ════════════════ build a whole robot ════════════════
  M.palette = function (sid) {
    const s = M.SCHEMES.find(x => x.id === sid) || M.SCHEMES[0];
    return { A: armor(s.A), B: armor(s.B), C: armor(s.C), D: metal(s.D), E: glow(s.E), Y: GOLD, s };
  };
  M.build = function (cfg) {
    const P = M.palette(cfg.scheme), pick = slot => M.PARTS[slot][cfg.parts[slot] ?? 0] || M.PARTS[slot][0];
    const root = new THREE.Group(), body = new THREE.Group(), torso = new THREE.Group();
    body.position.y = HIP; root.add(body); body.add(torso);
    const ch = pick('chest');
    chest(torso, P, Object.assign({ style: ch.style }, ch.o));
    const head_ = new THREE.Group(); head_.position.set(0, 2.12, 0); torso.add(head_);
    head(head_, P, pick('head').o);
    const armL = new THREE.Group(), armR = new THREE.Group();
    armL.position.set(-1.3, 1.78, 0); armR.position.set(1.3, 1.78, 0); torso.add(armL, armR);
    arm(armL, P, pick('arms').o, -1); arm(armR, P, pick('arms').o, 1);
    const back_ = new THREE.Group(); back_.position.set(0, 1.25, -.62); torso.add(back_);
    back(back_, P, pick('back').o);
    const legL = new THREE.Group(), legR = new THREE.Group();
    legL.position.set(-.55, 0, 0); legR.position.set(.55, 0, 0); body.add(legL, legR);
    leg(legL, P, pick('legs').o, -1); leg(legR, P, pick('legs').o, 1);
    // back flames (seen when boosting)
    const bf = new THREE.Group(); bf.position.set(0, -.75, -.5); back_.add(bf);
    [-.4, .4].forEach(x => { K(bf, .2, .8, FLAME, x, -.4, 0, Math.PI); K(bf, .1, .45, FLAME2, x, -.22, 0, Math.PI); });
    bf.visible = false;
    // the vehicle bits that pop out when it transforms
    const mode = ch.style === 'T' ? 'car' : 'jet';
    const veh = new THREE.Group(); root.add(veh);
    if (mode === 'car') {
      [[1.45, 1.55], [-1.45, 1.55], [1.45, -1.6], [-1.45, -1.6]].forEach(([x, z]) => { const w = new THREE.Group(); w.position.set(x, .58, z); veh.add(w); tire(w, .58, .5, 0, 0, 0, P); (veh.userData.wheels = veh.userData.wheels || []).push(w); });
      B(veh, 2.4, .45, .35, P.B, 0, .75, 2.55); [-1, 1].forEach(s => B(veh, .45, .2, .06, glow('#fff3c4'), s * .75, .82, 2.74));
      B(veh, 2.3, .12, .55, P.C, 0, 1.95, -2.35); [-1, 1].forEach(s => B(veh, .1, .5, .1, P.D, s * .8, 1.72, -2.35));
      [-1, 1].forEach(s => B(veh, .3, .14, .06, glow('#ff3344'), s * .8, 1.05, -2.62));
      const car = cfg.car || M.CARS[(cfg.parts.back ?? 0) % 10];
      CARKIT[car](veh, P);
      veh.userData.car = car;
    } else {
      [-1, 1].forEach(s => { B(veh, 2.6, .12, 1.7, P.A, s * 2.2, 3.05, -.2, 0, s * .25, 0); B(veh, 1.6, .13, .3, P.C, s * 2.4, 3.06, .45, 0, s * .25, 0); B(veh, .12, 1.1, .9, P.B, s * .7, 3.9, -2.2, 0, 0, s * .3); });
    }
    veh.scale.setScalar(.001); veh.visible = false;
    const flames = [legL.userData.flame, legR.userData.flame, bf];
    return { root, body, torso, head: head_, armL, armR, legL, legR, back: back_, flames, veh, mode, hand: armR.userData.hand, spin: back_.userData.spin || null, P };
  };
  return M;
}
