/* neon-look.js — v3.24 cyberpunk neon city look for the island (the user sent toy-brick neon city pictures:
   stacked chunky blocks in blue / orange / lime, glowing signs, pipes and AC boxes, wet streets, a skyline behind).
   Our own art, made in code; shop names are our own. Same interface as the old fantasy-look.js, plus the city extras.

   window.NeonLook(THREE, kit) → F
     F.PAL                      colours (dark street, lit walkway, concrete, neon pink / cyan / lime …)
     F.NEON                     the neon colours houses pick from
     F.noise(x, y)              smooth value noise 0..1
     F.terrain(o)               one height-field mesh: o = { x0, z0, w, d, res, height(u, v), map, glow }
                                flat ground shows the painted map (+ glow map lights up at night), steep parts turn into
                                stacked concrete panels with glowing seams
     F.trees                    { poplar, round, pine, bush, trunk, leafMat, barkMat } — light pylons, glowing blossom
                                trees, antenna trees and planter boxes (the leaves glow a little in their own colour)
     F.rock / F.rockMat         a chunky concrete block (instance it, tint with instance colour)
     F.reed / F.reedMat         a clump of glowing light-sticks (instance it)
     F.sea(radius, inner)       dark harbour water with neon ripples — call F.update(dt) each frame
     F.house(g, p, o)           a city building: o.body (BODIES) + o.roof (ROOFS), o.wall / o.trim / o.neon colours,
                                o.sign (text on its neon sign), o.glass + o.lamp → { top, eave, keep, hands }
     F.PROPS / F.prop(kind)     street props: vending machine, neon bench, cargo crates, planter, scooter, holo sign
     F.cart()                   a hover car (drives the rim road)
     F.lanternPost(g, x, y, z, lampMat)   a curved neon street lamp → lamp position
     F.skyline(o)               towers with lit windows + billboards round the sea, and flying cars → { group, update(dt) }
     F.setNight(k)              0 = day … 1 = night: neon, signs, windows and skyline brighten
*/
window.NeonLook = function (THREE, kit) {
  const F = {};
  F.PAL = {
    grass: '#3b4256', grassLight: '#4a5268', grassDark: '#2c3142', grassTeal: '#34485a',
    path: '#7d8599', pathEdge: '#5a6074', sand: '#8a8f9c', wetSand: '#6c7180',
    rockA: '#6f7484', rockB: '#3f4352', rockC: '#8a8f9e', rockMoss: '#2ff3ff',
    sea: '#1d4a6e', seaDeep: '#0d2240', foam: '#7ff6ff',
    // tree tints (TREE_TINTS in island.js): autumn = light pylons, round = blossom trees, pine = antenna trees, bush = planters
    autumn: ['#2ff3ff', '#5fd0ff', '#8cff3f', '#ffe14a'], round: ['#ff5fc8', '#ff8ad8', '#c77dff', '#ff6fa8'],
    pine: ['#3fd6c8', '#4fa8ff', '#7d6bff'], bush: ['#4fd18a', '#3fbfa0', '#8cff3f'],
  };
  F.NEON = ['#ff3fb4', '#2ff3ff', '#8cff3f', '#a05cff', '#ff8a2a', '#ffe14a', '#ff3b4f', '#3f8cff'];

  // ── smooth value noise ──
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  F.noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ── how bright the neon is: day .55, night 1 (every glowing material registers here) ──
  const glowList = [];   // [material, dayIntensity, nightIntensity]
  const glow = (m, day, night) => { glowList.push([m, day, night]); m.emissiveIntensity = day; return m; };
  let nightK = 0;
  F.setNight = k => {
    if (Math.abs(k - nightK) < .004) return; nightK = k;
    glowList.forEach(([m, d, n]) => { m.emissiveIntensity = d + (n - d) * k; });
    U.night.value = k; seaU.night.value = k;
  };
  const neonMats = new Map();
  const NM = c => { if (!neonMats.has(c)) neonMats.set(c, glow(new THREE.MeshStandardMaterial({ color: c, emissive: c, roughness: .4, envMapIntensity: .2 }), .55, 1.9)); return neonMats.get(c); };
  F.neonMat = NM;

  // ── terrain: the painted map on flat ground, stacked concrete panels with glowing seams on steep faces ──
  const U = { rockA: { value: new THREE.Color(F.PAL.rockA) }, rockB: { value: new THREE.Color(F.PAL.rockB) },
    rockC: { value: new THREE.Color(F.PAL.rockC) }, seam: { value: new THREE.Color(F.PAL.rockMoss) }, night: { value: 0 } };
  F.terrain = function (o) {
    const res = o.res || 3, nx = Math.round(o.w * res), nz = Math.round(o.d * res);
    const geo = new THREE.PlaneGeometry(o.w, o.d, nx, nz);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + o.x0 + o.w / 2, z = pos.getZ(i) + o.z0 + o.d / 2;
      pos.setXYZ(i, x, o.height(x, z), z);
      uv.setXY(i, (x - o.x0) / o.w, 1 - (z - o.z0) / o.d);
    }
    geo.computeVertexNormals();
    // a little shiny, like a street after rain
    const m = new THREE.MeshStandardMaterial({ map: o.map, roughness: .5, metalness: .25, envMapIntensity: .7 });
    if (o.glow) { m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = o.glow; glow(m, .35, 1.25); }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vFwp; varying vec3 vFwn;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vFwp = (modelMatrix * vec4(position, 1.0)).xyz; vFwn = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = 'varying vec3 vFwp; varying vec3 vFwn; uniform vec3 rockA, rockB, rockC, seam; uniform float night; float nSteep;\n' +
        'float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
        sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        {
          nSteep = smoothstep(.82, .5, vFwn.y);
          float layer = vFwp.y * 1.2;
          float li = floor(layer), lf = fract(layer);
          float col = floor((vFwp.x + vFwp.z) * 1.1);
          vec3 rc = mix(rockA, rockC, fh(vec2(li, col)) * .7);
          rc = mix(rc, rockB, smoothstep(.86, .97, lf));                     // dark gap under each panel row
          rc *= .9 + .15 * fh(vec2(col, li + 7.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, rc, nSteep);
        }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float lf2 = fract(vFwp.y * 1.2);
          float line = smoothstep(.9, .94, lf2) * smoothstep(.99, .95, lf2);
          float pick = step(.62, fh(vec2(floor(vFwp.y * 1.2), floor((vFwp.x + vFwp.z) * .35))));
          totalEmissiveRadiance = mix(totalEmissiveRadiance, seam * line * pick * (.35 + night * 1.6), nSteep);
        }`);
    };
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true; mesh.castShadow = true;
    return mesh;
  };

  // ── geometry helpers ──
  const shadeY = (geo, lo = .72, hi = 1.12) => {
    geo.computeBoundingBox();
    const b = geo.boundingBox, pos = geo.attributes.position, c = [];
    for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) - b.min.y) / (b.max.y - b.min.y || 1), v = lo + (hi - lo) * t; c.push(v, v, v); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return geo;
  };
  const merge = (parts) => {
    const pos = [], col = [];
    parts.forEach(g => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = g.attributes.color; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c ? c.getX(i) : 1, c ? c.getY(i) : 1, c ? c.getZ(i) : 1); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const tint = (geo, k) => { const n = geo.attributes.position.count, c = []; for (let i = 0; i < n; i++) c.push(k, k, k); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return geo; };

  // ── trees: the crown (instance colour) glows softly; the stem is a dark metal pole ──
  // poplar → a light pylon: stacked glowing rings on a pole
  const poplar = (() => {
    const parts = [];
    for (let i = 0; i < 5; i++) { const r = .42 - i * .06, g = new THREE.CylinderGeometry(r, r + .05, .26, 8); g.translate(0, 1.0 + i * .5, 0); parts.push(shadeY(g, .85, 1.15)); }
    const tip = new THREE.OctahedronGeometry(.18); tip.translate(0, 3.6, 0); parts.push(tint(tip, 1.3));
    return merge(parts);
  })();
  // round → a blossom tree with puffy glowing crowns (like the pink trees in the pictures)
  const round = (() => {
    const a = new THREE.IcosahedronGeometry(.72, 1); a.translate(0, 1.8, 0);
    const b = new THREE.IcosahedronGeometry(.5, 1); b.translate(.42, 1.5, .2);
    const c = new THREE.IcosahedronGeometry(.46, 1); c.translate(-.38, 1.55, -.18);
    const d = new THREE.IcosahedronGeometry(.36, 1); d.translate(.05, 2.35, .1);
    return shadeY(merge([a, b, c, d]), .7, 1.15);
  })();
  // pine → an antenna tree: thin cones on a mast with a blinking-looking ball on top
  const pine = (() => {
    const parts = [[.55, .5, .9], [.42, .45, 1.45], [.3, .4, 1.95]].map(([r, h, y]) => { const g = new THREE.ConeGeometry(r, h, 6, 1, true); g.translate(0, y + h / 2, 0); return shadeY(g, .7, 1.1); });
    const ball = new THREE.SphereGeometry(.12, 8, 6); ball.translate(0, 2.75, 0); parts.push(tint(ball, 1.4));
    const mast = new THREE.CylinderGeometry(.03, .03, 1.0, 4); mast.translate(0, 2.3, 0); parts.push(tint(mast, .5));
    return merge(parts);
  })();
  // bush → a planter box with a trimmed glowing hedge
  const bush = (() => {
    const box = new THREE.BoxGeometry(.8, .3, .55); box.translate(0, .15, 0); tint(box, .35);
    const hedge = new THREE.BoxGeometry(.7, .32, .45, 2, 1, 2); hedge.translate(0, .45, 0); shadeY(hedge, .8, 1.15);
    return merge([box, hedge]);
  })();
  const trunk = new THREE.CylinderGeometry(.05, .08, 1.3, 6); trunk.translate(0, .65, 0);
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .5, envMapIntensity: .3 });
  const leafU = { leafGlow: { value: .25 } };
  leafMat.onBeforeCompile = sh => {   // glow in the instance's own colour
    Object.assign(sh.uniforms, leafU);
    sh.fragmentShader = 'uniform float leafGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * leafGlow;');
  };
  glowList.push([{ set emissiveIntensity(v) { leafU.leafGlow.value = v; } }, .15, .45]);
  F.trees = { poplar, round, pine, bush, trunk, leafMat, barkMat: new THREE.MeshStandardMaterial({ color: '#2c2f3a', roughness: .5, metalness: .6, flatShading: true }) };

  // ── concrete blocks (instead of boulders) and light-sticks (instead of reeds) ──
  F.rock = (() => { const g = new THREE.BoxGeometry(.8, .5, .6); g.translate(0, .1, 0); return g.toNonIndexed(); })();
  F.rock.computeVertexNormals();
  F.rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: .75, envMapIntensity: .3 });
  F.reed = (() => {
    const r = rng(51), parts = [];
    for (let i = 0; i < 5; i++) {
      const a = r() * Math.PI * 2, d = r() * .14, h = .35 + r() * .4, g = new THREE.CylinderGeometry(.018, .018, h, 4);
      g.translate(Math.cos(a) * d, h / 2, Math.sin(a) * d); parts.push(shadeY(g, .6, 1.4));
    }
    return merge(parts);
  })();
  F.reedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
  F.reedMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, leafU);
    sh.fragmentShader = 'uniform float leafGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (leafGlow * 2.5);');
  };

  // ── the harbour: dark water, neon ripples that shimmer more at night ──
  const seaU = { glint: { value: 0 }, t: { value: 0 }, shallow: { value: new THREE.Color(F.PAL.sea) }, deep: { value: new THREE.Color(F.PAL.seaDeep) }, foam: { value: new THREE.Color(F.PAL.foam) }, night: { value: 0 } };
  F.sea = function (radius, inner) {
    const geo = new THREE.CircleGeometry(radius, 96); geo.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .18, metalness: .35, transparent: true, opacity: .92, envMapIntensity: 1, depthWrite: false });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, seaU, { inner: { value: new THREE.Vector2(inner.w, inner.d) } });
      sh.vertexShader = 'varying vec3 vSp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSp = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vSp; uniform float glint; uniform float t, night; uniform vec3 shallow, deep, foam; uniform vec2 inner; float seaGlow;\n' +
        sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 q = max(abs(vSp.xz) - inner * .5, 0.0);
          float d = length(q);
          vec3 c = mix(shallow, deep, smoothstep(2.0, 26.0, d));
          float rip = sin(vSp.x * .9 + t * .8 + sin(vSp.z * .7 + t * .5) * 1.4) * sin(vSp.z * .8 - t * .6);
          c += rip * .03;
          float shore = smoothstep(2.2, .3, d) * (.5 + .5 * sin(d * 5.0 - t * 1.6));
          seaGlow = shore * .45 + smoothstep(.93, 1.0, rip) * .25;
          diffuseColor.rgb = c;
          diffuseColor.a *= smoothstep(-.5, 2.5, d) * .5 + .5;
        }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, .6, glint);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (glint > .5) {   // v3.28 film look: little moving wave normals, so the sun and sky sparkle on the sea
          vec3 pn = vec3(cos(vSp.x * 1.7 + t * 1.1) * .07 + cos(vSp.x * 4.1 + vSp.z * 2.3 + t * 2.0) * .035, 1.0,
                         cos(vSp.z * 1.3 - t * .9) * .07 + sin(vSp.z * 3.7 - vSp.x * 1.9 + t * 1.7) * .035);
          normal = normalize((viewMatrix * vec4(normalize(pn), 0.0)).xyz);
        }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(foam, vec3(1.0, .25, .75), step(.5, fract(vSp.x * .05 + vSp.z * .03))) * seaGlow * (.05 + night * .32);`);
    };
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true; mesh.renderOrder = 1;
    return mesh;
  };
  F.setGlint = v => { seaU.glint.value = v; };   // v3.28 film look
  F.update = dt => { seaU.t.value += dt; flyT += dt; flyers.forEach(f => f(flyT)); };
  let flyT = 0; const flyers = [];

  // ── buildings ──
  // F.house(g, p, o): one BODY (walls, door, windows, details) + one ROOF (what stands on top) + a neon name sign.
  // Every place gets its own pair (HOUSE_STYLE in island.js). The front faces +z (the door tile is in front of it).
  const mats = new Map();
  const M = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ''); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .55, metalness: .15, flatShading: true, envMapIntensity: .5 }, extra))); return mats.get(k); };
  const litMats = new Map();   // glowing room light behind open fronts (the pink / purple bar in the pictures)
  const LM = c => { if (!litMats.has(c)) litMats.set(c, glow(new THREE.MeshStandardMaterial({ color: c, emissive: c, roughness: .6 }), .35, 1.2)); return litMats.get(c); };
  const add = (g, geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, typeof m === 'string' ? M(m) : m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  const bx = (g, w, h, d, c, x, y, z, cast) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, cast);
  const cyl = (g, rt, rb, h, c, x, y, z, seg = 14, cast) => add(g, new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, cast);
  const neon = (g, w, h, d, nc, x, y, z) => bx(g, w, h, d, NM(nc), x, y, z, false);
  const DARK = '#2a2d38', METAL = '#9aa1ae', STEEL = '#5d6371', PANEL = '#3c4150';
  const shadeC = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();

  // a slab under every building with a glowing strip along the front
  function base(g, w, d, nc) { bx(g, w, .16, d, '#30333f', 0, .08, 0); neon(g, w - .1, .04, .04, nc, 0, .1, d / 2 + .01); }
  function glassAt(g, o, w, h, x, y, z, ry = 0) { const p = bx(g, w, h, .05, o.glass, x, y, z, false); p.rotation.y = ry; bx(g, w + .06, .04, .07, DARK, x, y - h / 2, z, false).rotation.y = ry; return p; }
  function band(g, o, w, y, z, n = 4, h = .32) { const s = w / n; for (let i = 0; i < n; i++) glassAt(g, o, s - .08, h, -w / 2 + s * (i + .5), y, z); }
  function door(g, x, z, nc, h = .62) { bx(g, .42, h, .06, '#1b1e27', x, .16 + h / 2, z, false); neon(g, .5, .04, .05, nc, x, .18 + h, z + .01); [-1, 1].forEach(sd => neon(g, .04, h, .05, nc, x + sd * .23, .16 + h / 2, z + .01)); }
  function ac(g, x, y, z, ry = 0) { const a = new THREE.Group(); a.position.set(x, y, z); a.rotation.y = ry; g.add(a); bx(a, .34, .3, .2, '#c9ced8', 0, 0, 0); add(a, new THREE.CircleGeometry(.11, 12), DARK, 0, 0, .101, false); return a; }
  function pipes(g, x, y0, y1, z, c = '#d8a640', n = 2) { for (let i = 0; i < n; i++) cyl(g, .035, .035, y1 - y0, c, x + i * .09, (y0 + y1) / 2, z, 6, false); }
  function ladder(g, x, y0, y1, z) { [-.1, .1].forEach(dx => cyl(g, .015, .015, y1 - y0, METAL, x + dx, (y0 + y1) / 2, z, 4, false)); for (let y = y0 + .12; y < y1; y += .16) bx(g, .2, .02, .02, METAL, x, y, z, false); }
  function vents(g, x, y, z, n = 4) { for (let i = 0; i < n; i++) bx(g, .32, .03, .04, '#20232c', x, y + i * .07, z, false); }
  function lightBox(g, w, h, c, x, y, z) { bx(g, w, h, .06, LM(c), x, y, z, false); }   // a glowing room seen through an open front

  // the neon name sign: dark board, glowing border and letters (canvas → emissive map)
  function makeSign(text, nc, w = 1.4, h = .42) {
    const W = 512, H = Math.round(512 * h / w), c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#10131c'; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, H * .18); x.fill();
    x.shadowColor = nc; x.shadowBlur = 18; x.strokeStyle = nc; x.lineWidth = 8; x.beginPath(); x.roundRect(14, 14, W - 28, H - 28, H * .14); x.stroke();
    let fs = H * .56; x.font = `900 ${fs}px "Bungee","Arial Black",sans-serif`;
    while (x.measureText(text).width > W * .84 && fs > 12) { fs -= 2; x.font = `900 ${fs}px "Bungee","Arial Black",sans-serif`; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.shadowBlur = 22; x.fillText(text, W / 2, H / 2 + fs * .04);
    x.shadowBlur = 0; x.globalAlpha = .55; x.fillStyle = nc; x.fillText(text, W / 2, H / 2 + fs * .04);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = glow(new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, roughness: .5 }), .55, 1.35);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    return mesh;
  }
  F.makeSign = makeSign;

  // BODIES: build walls/door/windows and return the shape { w, d, top, sign: [y, z, width] | null }
  const BODIES = {
    // 1 stacked offset blocks (blue / orange / grey) with window bands — the school
    stack(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.5, 1.0, 1.4, o.wall, 0, .66, 0); band(g, o, 2.0, .78, .71, 4, .36); door(g, 0, .71, o.neon);
      bx(g, 2.2, .9, 1.5, o.trim, .2, 1.61, -.05); band(g, o, 1.8, 1.62, .71, 3);
      bx(g, 1.3, .6, 1.1, PANEL, -.45, 2.36, -.1); ac(g, .6, 2.2, .2); vents(g, -.9, 1.3, .73);
      return { w: 2.5, d: 1.4, top: 2.66, sign: [1.13, .72, 1.6] };
    },
    // 2 round glass drum with glowing rings — the library
    drum(g, o) {
      base(g, 2.5, 1.7, o.neon);
      cyl(g, .95, .95, 2.0, o.glass, 0, 1.16, 0, 20);
      [.3, .95, 1.6, 2.15].forEach(y => cyl(g, 1.0, 1.0, .07, o.wall, 0, y, 0, 20));
      cyl(g, 1.02, 1.02, .03, NM(o.neon), 0, 1.3, 0, 20, false);
      door(g, 0, .96, o.neon); bx(g, .7, .5, .5, o.trim, .95, .41, .45);
      return { w: 2.0, d: 2.0, top: 2.18, r: 1, sign: [.62, 1.0, 1.1] };
    },
    // 3 capsule pod on steel legs with a round window — Sa-ra's house
    capsule(g, o) {
      base(g, 2.4, 1.6, o.neon);
      [[-.8, -.4], [.8, -.4], [-.8, .4], [.8, .4]].forEach(([x, z]) => cyl(g, .05, .05, .7, STEEL, x, .5, z, 6));
      const pod = add(g, new THREE.CapsuleGeometry(.62, 1.1, 6, 14), o.wall, 0, 1.45, 0); pod.rotation.z = Math.PI / 2; pod.scale.set(1, 1, .95);
      add(g, new THREE.CircleGeometry(.26, 18), o.glass, -.45, 1.5, .6, false); add(g, new THREE.TorusGeometry(.27, .04, 6, 18), NM(o.neon), -.45, 1.5, .61, false);
      bx(g, .4, .7, .06, '#1b1e27', .4, 1.35, .6, false); ladder(g, .4, .16, .95, .55);
      return { w: 2.3, d: 1.24, top: 2.05, sign: null };
    },
    // 4 stacked plates with glowing edges, a lantern-red tower — the Chinese class
    plates(g, o) {
      base(g, 2.6, 1.7, o.neon);
      bx(g, 2.0, .9, 1.2, o.wall, 0, .61, 0); lightBox(g, 1.2, .5, '#ff5f6f', 0, .62, .61); door(g, -.75, .61, o.neon);
      [1.12, 1.82].forEach((y, i) => { bx(g, 2.5 - i * .5, .08, 1.6 - i * .3, o.trim, 0, y, 0); neon(g, 2.5 - i * .5, .03, .03, o.neon, 0, y, .8 - i * .15); });
      bx(g, 1.6, .62, 1.0, o.wall, 0, 1.47, 0); band(g, o, 1.2, 1.47, .51, 3);
      bx(g, 1.1, .5, .8, o.wall, 0, 2.11, 0);
      return { w: 2.0, d: 1.2, top: 2.36, sign: [1.47, .53, .1] };
    },
    // 5 a slim needle tower with a glowing disc balcony — Gravity
    needle(g, o) {
      base(g, 2.2, 1.6, o.neon);
      bx(g, 1.8, .8, 1.2, o.trim, 0, .56, 0); door(g, 0, .61, o.neon); band(g, o, 1.4, .62, .61, 2);
      cyl(g, .42, .5, 2.0, o.wall, 0, 1.96, 0, 10);
      cyl(g, .95, .95, .1, PANEL, 0, 2.4, 0, 20); cyl(g, .96, .96, .03, NM(o.neon), 0, 2.4, 0, 20, false);
      [0, 1, 2, 3, 4, 5].forEach(i => { const a = i / 6 * Math.PI * 2; glassAt(g, o, .22, .4, Math.sin(a) * .47, 1.7, Math.cos(a) * .47, a); });
      return { w: 1.8, d: 1.2, top: 2.96, sign: [1.05, .61, 1.4] };
    },
    // 6 square tower with a big glowing clock face — the clock house
    clocktower(g, o, res) {
      base(g, 2.4, 1.6, o.neon);
      bx(g, 2.2, .9, 1.3, o.trim, 0, .61, 0); door(g, 0, .66, o.neon); band(g, o, 1.8, .68, .66, 4);
      bx(g, 1.2, 1.7, 1.1, o.wall, 0, 1.91, 0);
      add(g, new THREE.CircleGeometry(.42, 24), LM('#dff8ff'), 0, 2.15, .56, false); add(g, new THREE.TorusGeometry(.44, .04, 6, 24), NM(o.neon), 0, 2.15, .57, false);
      const hand = (len, w) => { const h = new THREE.Group(); h.position.set(0, 2.15, .58); g.add(h); bx(h, w, len, .02, '#1b1e27', 0, len / 2, 0, false); return h; };
      res.hands = { hour: hand(.24, .05), minute: hand(.34, .035) };
      vents(g, -.45, 1.3, .56, 3);
      return { w: 1.2, d: 1.1, top: 2.76, sign: [1.2, .66, 1.6] };
    },
    // 7 stacked shipping containers in different colours — Maths
    containers(g, o) {
      base(g, 2.7, 1.7, o.neon);
      const box = (w, h, d, c, x, y, z) => { bx(g, w, h, d, c, x, y, z); for (let i = -w / 2 + .1; i < w / 2; i += .14) bx(g, .03, h - .06, d + .02, shadeC(c, .8), x + i, y, z, false); };
      box(2.4, .7, 1.3, o.wall, 0, .51, 0); box(1.6, .7, 1.2, o.trim, -.3, 1.21, -.05); box(1.2, .6, 1.0, '#e8c43a', .45, 1.86, 0);
      door(g, .7, .66, o.neon, .5); lightBox(g, .8, .4, '#7affd1', -.5, .55, .66);
      ladder(g, 1.05, .2, 1.55, .58);
      return { w: 2.4, d: 1.3, top: 2.16, sign: [1.21, .56, 1.0] };
    },
    // 8 an open street-food kiosk: counter, stools, glowing back wall — the talk corner
    kiosk(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.4, .1, 1.3, PANEL, 0, .21, 0); lightBox(g, 2.2, .9, '#c45cff', 0, .7, -.6);
      bx(g, 2.2, .45, .3, o.wall, 0, .48, .3); neon(g, 2.2, .04, .04, o.neon, 0, .72, .46);
      [-.7, 0, .7].forEach(x => { cyl(g, .03, .03, .35, METAL, x, .33, .62, 6); cyl(g, .13, .13, .06, '#e8742a', x, .52, .62, 10); });
      [-1.12, 1.12].forEach(x => bx(g, .1, 1.4, .1, STEEL, x, .86, .55));
      bx(g, 2.5, .1, 1.5, o.trim, 0, 1.6, 0);
      [-.5, .4].forEach(x => { cyl(g, .06, .05, .2, '#ff8a2a', x, .82, .2, 8, false); });
      return { w: 2.4, d: 1.3, top: 1.65, sign: [1.4, .76, 1.6] };
    },
    // 9 a heavy vault with gold trim and a round safe door — the bank
    vault(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.5, 1.6, 1.4, o.wall, 0, .96, 0);
      [.2, 1.76].forEach(y => bx(g, 2.6, .1, 1.5, o.trim, 0, y, 0));
      add(g, new THREE.CylinderGeometry(.42, .42, .1, 20), M('#d8b24a', { metalness: .7, roughness: .3 }), 0, .78, .72).rotation.x = Math.PI / 2;
      add(g, new THREE.TorusGeometry(.3, .035, 6, 18), NM(o.neon), 0, .78, .78, false);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; bx(g, .05, .16, .04, DARK, Math.cos(a) * .2, .78 + Math.sin(a) * .2, .79, false).rotation.z = a; }
      [-.85, .85].forEach(x => glassAt(g, o, .4, .6, x, 1.0, .71));
      return { w: 2.5, d: 1.4, top: 1.81, sign: [1.45, .72, 1.2] };
    },
    // 10 a 24-hour mini mart: big glass shop front with a glowing canopy
    minimart(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.5, 1.5, 1.4, o.wall, 0, .91, 0);
      glassAt(g, o, 2.1, .75, 0, .62, .71); lightBox(g, 2.0, .7, '#eaffff', 0, .62, .66);
      for (let i = 0; i < 3; i++) bx(g, 1.8, .03, .12, '#ff8a2a', 0, .4 + i * .2, .6, false);   // shelves
      bx(g, 2.6, .08, .45, o.trim, 0, 1.12, .9); neon(g, 2.6, .04, .04, o.neon, 0, 1.08, 1.12);
      ac(g, .8, 1.85, .3); ac(g, -.7, 1.85, -.2);
      return { w: 2.5, d: 1.4, top: 1.66, sign: [1.38, .72, 1.8] };
    },
    // 11 a vertical farm: glass box with racks of glowing green plants — the farm
    vfarm(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.4, .12, 1.4, o.wall, 0, .22, 0); bx(g, 2.4, .12, 1.4, o.wall, 0, 2.0, 0);
      [[-1.15, -.65], [1.15, -.65], [-1.15, .65], [1.15, .65]].forEach(([x, z]) => bx(g, .1, 1.8, .1, o.wall, x, 1.1, z));
      [.6, 1.1, 1.6].forEach(y => { bx(g, 2.2, .05, 1.1, STEEL, 0, y, 0, false); for (let i = 0; i < 7; i++) add(g, new THREE.IcosahedronGeometry(.13, 0), LM('#7dff6a'), -.95 + i * .32, y + .12, .1, false); });
      glassAt(g, o, 2.2, 1.7, 0, 1.1, .68); door(g, .8, .7, o.neon, .5);
      return { w: 2.4, d: 1.4, top: 2.06, sign: [2.3, .72, 1.4] };
    },
    // 12 a robot workshop: big striped shutter door, crane arm — the robot factory
    workshop(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.5, 1.5, 1.4, o.wall, 0, .91, 0);
      bx(g, 1.4, 1.0, .06, '#7b818e', -.3, .66, .71, false); for (let y = .24; y < 1.16; y += .1) bx(g, 1.4, .02, .07, '#555b67', -.3, y, .72, false);
      for (let i = 0; i < 6; i++) bx(g, .2, .1, .07, i % 2 ? '#1b1e27' : '#ffd23f', -.8 + i * .2, 1.22, .72, false);
      door(g, .85, .71, o.neon, .55); vents(g, .85, 1.3, .72, 3);
      bx(g, .12, .9, .12, '#ffd23f', 1.1, 2.1, .3); bx(g, 1.1, .1, .1, '#ffd23f', .6, 2.5, .3); cyl(g, .01, .01, .4, METAL, .1, 2.25, .3, 4, false);
      return { w: 2.5, d: 1.4, top: 1.66, sign: [1.95, .72, .1] };
    },
    // 13 offset cube rooms with little balconies — homework
    cubes(g, o) {
      base(g, 2.6, 1.7, o.neon);
      bx(g, 1.2, .9, 1.2, o.wall, -.6, .61, 0); bx(g, 1.2, .9, 1.2, o.trim, .6, .61, .05);
      bx(g, 1.2, .9, 1.2, o.trim, -.3, 1.51, -.1); bx(g, .9, .7, 1.0, o.wall, .65, 1.41, -.1);
      door(g, -.6, .61, o.neon); glassAt(g, o, .7, .45, .6, .7, .66); glassAt(g, o, .7, .45, -.3, 1.55, .51);
      bx(g, .8, .05, .35, PANEL, -.3, 1.08, .65); neon(g, .8, .2, .02, o.neon, -.3, 1.2, .82);
      ac(g, .65, 1.95, .1);
      return { w: 2.4, d: 1.2, top: 1.96, sign: null };
    },
    // 14 a chunky fortress with gold corner towers — rewards
    fort(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.0, 1.3, 1.2, o.wall, 0, .81, 0);
      [[-1.1, .6], [1.1, .6], [-1.1, -.6], [1.1, -.6]].forEach(([x, z]) => { bx(g, .42, 1.7, .42, o.trim, x, 1.01, z); neon(g, .44, .04, .44, o.neon, x, 1.6, z); });
      door(g, 0, .61, o.neon, .7); band(g, o, 1.2, 1.15, .61, 2);
      return { w: 2.6, d: 1.6, top: 1.86, sign: [1.6, .62, 1.2] };
    },
    // 15 an L-shaped art studio with a huge round window and paint-drip neon — art
    studio(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 1.5, 1.6, 1.4, o.wall, -.5, .96, 0); bx(g, 1.0, 1.0, 1.0, o.trim, .8, .66, .2);
      add(g, new THREE.CircleGeometry(.45, 24), o.glass, -.5, 1.2, .71, false); add(g, new THREE.TorusGeometry(.47, .05, 6, 24), NM(o.neon), -.5, 1.2, .72, false);
      ['#ff3fb4', '#2ff3ff', '#ffe14a', '#8cff3f'].forEach((c, i) => neon(g, .05, .25 + i * .08, .03, c, -1.0 + i * .14, 1.65 - i * .04, .72));
      door(g, .8, .71, o.neon, .55);
      return { w: 2.5, d: 1.4, top: 1.76, sign: [.45, .72, .1] };
    },
    // 16 a power tower with a glowing coil — electricity
    coil(g, o) {
      base(g, 2.6, 1.7, o.neon);
      bx(g, 2.2, .9, 1.3, o.wall, 0, .61, 0); door(g, -.6, .66, o.neon); vents(g, .5, .35, .66, 6);
      cyl(g, .32, .42, 1.2, o.trim, 0, 1.66, 0, 10);
      for (let i = 0; i < 4; i++) add(g, new THREE.TorusGeometry(.4 - i * .03, .04, 6, 16), NM(o.neon), 0, 1.25 + i * .25, 0, false).rotation.x = Math.PI / 2;
      pipes(g, .85, 1.06, 1.8, -.3, '#ffd23f', 2);
      return { w: 2.2, d: 1.3, top: 2.26, sign: [.95, .66, .1] };
    },
    // 17 a box on tall steel legs with cross-bracing — gears
    stilts(g, o) {
      base(g, 2.6, 1.6, o.neon);
      [[-1, -.5], [1, -.5], [-1, .5], [1, .5]].forEach(([x, z]) => bx(g, .12, 1.1, .12, STEEL, x, .7, z));
      [-.5, .5].forEach(z => { const c1 = bx(g, 2.1, .05, .05, METAL, 0, .7, z, false); c1.rotation.z = .5; const c2 = bx(g, 2.1, .05, .05, METAL, 0, .7, z, false); c2.rotation.z = -.5; });
      bx(g, 2.3, 1.0, 1.3, o.wall, 0, 1.75, 0); band(g, o, 1.8, 1.8, .66, 3, .4);
      ladder(g, -.6, .16, 1.25, .62); lightBox(g, .8, .5, '#ffb03f', .5, .5, 0);
      return { w: 2.3, d: 1.3, top: 2.25, sign: [1.38, .66, 1.4] };
    },
    // 18 a big round water tank with pipes and a gauge — water
    tank(g, o) {
      base(g, 2.6, 1.7, o.neon);
      cyl(g, .8, .8, 1.6, o.wall, -.3, .96, 0, 18);
      [.4, 1.0, 1.6].forEach(y => cyl(g, .82, .82, .06, o.trim, -.3, y, 0, 18));
      bx(g, .9, 1.0, 1.0, o.trim, .75, .66, .1); door(g, .75, .61, o.neon, .5);
      add(g, new THREE.CircleGeometry(.18, 16), LM('#bff6ff'), -.3, 1.15, .82, false); add(g, new THREE.TorusGeometry(.19, .03, 6, 16), NM(o.neon), -.3, 1.15, .83, false);
      pipes(g, .35, .2, 1.4, .5, '#3fb6ff', 2); cyl(g, .05, .05, .8, '#3fb6ff', -.3, 1.6, .55, 6, false).rotation.z = Math.PI / 2;
      return { w: 2.4, d: 1.6, top: 1.76, r: 1, sign: null };
    },
    // 19 a tall striped weather tower — weather
    striped(g, o) {
      base(g, 2.4, 1.6, o.neon);
      bx(g, 2.0, .9, 1.2, o.trim, 0, .61, 0); door(g, .5, .61, o.neon); glassAt(g, o, .6, .4, -.5, .7, .61);
      for (let i = 0; i < 5; i++) bx(g, 1.0, .3, .9, i % 2 ? '#e8ecf2' : o.wall, 0, 1.21 + i * .3, -.05);
      neon(g, .04, 1.5, .04, o.neon, .5, 1.81, .41); neon(g, .04, 1.5, .04, o.neon, -.5, 1.81, .41);
      return { w: 1.0, d: .9, top: 2.56, sign: [1.6, .41, .1] };
    },
    // 20 a round stage with speakers and a glowing floor — sound
    stage(g, o) {
      cyl(g, 1.3, 1.35, .3, '#30333f', 0, .15, 0, 20); cyl(g, 1.0, 1.0, .03, LM('#ff5fc8'), 0, .32, 0, 20, false);
      cyl(g, 1.32, 1.32, .04, NM(o.neon), 0, .28, 0, 20, false);
      [-1, 1].forEach(sd => { bx(g, .45, .8, .4, '#1b1e27', sd * .95, .72, -.3); [.55, .85].forEach(y => add(g, new THREE.CircleGeometry(.12, 14), STEEL, sd * .95, y, -.09, false)); });
      bx(g, 1.6, 1.2, .2, o.wall, 0, .9, -.75);
      [-1, 1].forEach(sd => { bx(g, .1, 1.5, .1, STEEL, sd * 1.15, 1.05, .5); bx(g, .1, .1, 1.3, STEEL, sd * 1.15, 1.8, -.15); });
      bx(g, 2.4, .1, .1, STEEL, 0, 1.8, .5); bx(g, 2.4, .1, .1, STEEL, 0, 1.8, -.75);   // a lighting truss over the stage
      return { w: 2.3, d: 1.2, top: 1.85, r: 1, sign: [1.25, -.64, 1.4] };
    },
    // 21 stacked cubes turned a little more on every floor — the puzzle house
    twist(g, o) {
      base(g, 2.4, 1.7, o.neon);
      [o.wall, o.trim, o.wall, o.trim].forEach((c, i) => { const b = bx(g, 1.5 - i * .15, .55, 1.3 - i * .12, c, 0, .44 + i * .55, 0); b.rotation.y = i * .28; });
      door(g, 0, .66, o.neon, .45);
      [1, 2].forEach(i => { const w = glassAt(g, o, .45, .3, 0, .44 + i * .55, (1.3 - i * .12) / 2 + .02); w.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), i * .28); w.rotation.y = i * .28; });
      return { w: 1.5, d: 1.3, top: 2.36, sign: null };
    },
    // 22 a clean white clinic with a glowing red heart — body
    clinic(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.5, 1.5, 1.4, o.wall, 0, .91, 0); bx(g, 2.6, .12, 1.5, o.trim, 0, 1.6, 0);
      glassAt(g, o, 1.0, .6, -.6, .62, .71); door(g, .6, .71, o.neon, .6);
      const heart = new THREE.Shape(); heart.moveTo(0, -.18); heart.bezierCurveTo(-.3, .02, -.16, .26, 0, .1); heart.bezierCurveTo(.16, .26, .3, .02, 0, -.18);
      add(g, new THREE.ExtrudeGeometry(heart, { depth: .05, bevelEnabled: false }), NM('#ff3b4f'), -.6, 1.2, .71, false).scale.setScalar(1.4);
      return { w: 2.5, d: 1.4, top: 1.66, sign: [1.2, .72, .1] };
    },
    // 23 a narrow tall apartment block with balconies and hanging signs — English
    apartments(g, o) {
      base(g, 2.4, 1.7, o.neon);
      bx(g, 1.5, 2.6, 1.2, o.wall, -.3, 1.46, 0);
      [.9, 1.6, 2.3].forEach((y, i) => { glassAt(g, o, .9, .4, -.3, y, .61); bx(g, 1.1, .05, .3, PANEL, -.3, y - .26, .74); neon(g, 1.1, .03, .03, F.NEON[(i + 3) % 8], -.3, y - .22, .89); });
      bx(g, .8, 1.1, 1.0, o.trim, .85, .71, .1); door(g, .85, .61, o.neon, .5); door(g, -.3, .61, o.neon, .5);
      neon(g, .06, .9, .3, '#ff3fb4', .5, 2.0, .45);   // a vertical hanging sign
      ac(g, -1.1, 1.3, .2, Math.PI / 2);
      return { w: 1.5, d: 1.2, top: 2.76, sign: null };
    },
    // 24 a round eco house with a green glowing ring — safety & green
    eco(g, o) {
      base(g, 2.4, 1.7, o.neon);
      cyl(g, .95, 1.0, 1.2, o.wall, 0, .76, 0, 16);
      cyl(g, 1.02, 1.02, .05, NM(o.neon), 0, 1.0, 0, 16, false);
      door(g, 0, .99, o.neon, .55);
      [-.6, .6].forEach(x => glassAt(g, o, .35, .35, x, .9, Math.sqrt(1 - x * x * .8) * .95 - .02, x * -.7));
      return { w: 2.0, d: 2.0, top: 1.36, r: 1, sign: null };
    },
    // 25 a low dark circuit-chip block: gold pins, glowing circuit traces, a glass floor on top — coding
    chip(g, o) {
      base(g, 2.7, 1.7, o.neon);
      bx(g, 2.4, .95, 1.4, o.wall, 0, .64, 0);
      for (let i = 0; i < 8; i++) bx(g, .1, .2, .1, '#d8b24a', -1.05 + i * .3, .32, .74, false);
      [-1, 1].forEach(sd => { for (let i = 0; i < 4; i++) bx(g, .1, .2, .1, '#d8b24a', sd * 1.24, .32, -.45 + i * .3, false); });
      // circuit traces + pads on the front
      [[-.75, .95, .6, .04], [-.45, .78, .04, .34], [-.2, .62, .5, .04], [.05, .62, .04, .3], [-.95, .62, .04, .3]].forEach(([x, y, w, h]) => neon(g, w, h, .03, o.neon, x, y, .715));
      [[-1.05, .95], [-.45, .95], [.05, .77], [-.95, .47]].forEach(([x, y]) => add(g, new THREE.CircleGeometry(.05, 10), NM(o.neon), x, y, .72, false));
      door(g, .65, .71, o.neon, .6);
      bx(g, 1.7, .7, 1.1, o.trim, -.1, 1.46, -.05); band(g, o, 1.3, 1.46, .51, 3);
      neon(g, 1.7, .04, .04, o.neon, -.1, 1.12, .51);
      return { w: 1.7, d: 1.1, top: 1.81, sign: null };
    },
  };

  // ROOFS: what stands on top (each returns how high the building now reaches)
  const ROOFS = {
    // a big neon billboard on legs (like the green sign in the first picture) — uses the place name
    billboard(g, b, o, spin) { [-.5, .5].forEach(x => bx(g, .08, .5, .08, STEEL, x, b.top + .25, 0)); bx(g, 1.7, .7, .14, '#2f5fd0', 0, b.top + .8, 0); const s = makeSign(o.sign, o.neon, 1.5, .55); s.position.set(0, b.top + .8, .08); g.add(s); return b.top + 1.2; },
    // a tall antenna mast with blinking tips
    mast(g, b, o) { bx(g, .5, .2, .5, PANEL, .4, b.top + .1, -.1); cyl(g, .03, .05, 1.4, METAL, .4, b.top + .9, -.1, 6); [.6, 1.0].forEach(y => bx(g, .5, .03, .03, METAL, .4, b.top + y, -.1, false)); add(g, new THREE.SphereGeometry(.07, 8, 6), NM('#ff3b4f'), .4, b.top + 1.62, -.1, false); return b.top + 1.7; },
    // a water tank on legs
    tankroof(g, b, o) { [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].forEach(([x, z]) => cyl(g, .03, .03, .35, STEEL, x + .5, b.top + .18, z, 5)); cyl(g, .34, .34, .55, '#c9ced8', .5, b.top + .62, 0, 12); cyl(g, .36, .1, .15, '#9aa1ae', .5, b.top + .97, 0, 12); return b.top + 1.05; },
    // a helipad with a glowing H ring
    helipad(g, b, o) { cyl(g, b.w * .42, b.w * .42, .08, '#30333f', 0, b.top + .04, 0, 20); add(g, new THREE.TorusGeometry(b.w * .36, .03, 6, 28), NM(o.neon), 0, b.top + .09, 0, false).rotation.x = Math.PI / 2; [-.18, .18].forEach(x => bx(g, .06, .03, .4, '#ffffff', x, b.top + .1, 0, false)); bx(g, .36, .03, .06, '#ffffff', 0, b.top + .1, 0, false); return b.top + .15; },
    // a satellite dish that slowly turns
    dish(g, b, o, spin) { const d = new THREE.Group(); d.position.set(-.3, b.top + .35, 0); g.add(d); cyl(g, .05, .07, .35, STEEL, -.3, b.top + .17, 0, 6); const m = add(d, new THREE.SphereGeometry(.42, 14, 6, 0, Math.PI * 2, 0, .9), M('#e8ecf2', { side: THREE.DoubleSide }), 0, .1, 0); m.rotation.x = -1.1; add(d, new THREE.SphereGeometry(.05, 6, 4), NM(o.neon), 0, .3, .2, false); spin.push({ o: d, axis: 'y', speed: .35 }); return b.top + .9; },
    // a cluster of AC boxes and vents
    acunits(g, b, o) { ac(g, -.5, b.top + .15, .1); ac(g, 0, b.top + .15, -.1, .3); ac(g, .5, b.top + .15, .15); bx(g, .3, .45, .3, '#5d6371', .2, b.top + .22, -.4); pipes(g, -.7, b.top, b.top + .55, -.35, '#d8a640', 2); return b.top + .6; },
    // a glass dome with a glowing ring
    dome(g, b, o) { const r = Math.min(b.w, b.d) * .45; add(g, new THREE.SphereGeometry(r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), o.glass, 0, b.top, 0); add(g, new THREE.TorusGeometry(r, .04, 6, 24), NM(o.neon), 0, b.top + .02, 0, false).rotation.x = Math.PI / 2; return b.top + r; },
    // tilted solar panels in a row
    solar(g, b, o) { for (let i = 0; i < 3; i++) { const p = bx(g, .55, .04, .5, '#1f3a7a', -.6 + i * .6, b.top + .25, 0); p.rotation.x = -.5; cyl(g, .02, .02, .25, STEEL, -.6 + i * .6, b.top + .12, .05, 4); } return b.top + .45; },
    // a little rooftop garden with a glowing blossom tree
    garden(g, b, o) { bx(g, b.w * .8, .12, b.d * .7, '#3a4a3e', 0, b.top + .06, 0); add(g, new THREE.IcosahedronGeometry(.32, 1), LM('#ff8ad8'), .3, b.top + .75, 0).scale.y = .8; cyl(g, .03, .04, .5, '#2c2f3a', .3, b.top + .35, 0, 5); add(g, new THREE.IcosahedronGeometry(.18, 0), LM('#7dff6a'), -.4, b.top + .25, .1); return b.top + 1.0; },
    // a sharp glowing spike
    spike(g, b, o) { add(g, new THREE.ConeGeometry(.35, 1.3, 4), o.trim, 0, b.top + .65, 0).rotation.y = Math.PI / 4; [0, 1, 2, 3].forEach(i => { const e = neon(g, .03, 1.3, .03, o.neon, 0, b.top + .65, 0); e.rotation.y = Math.PI / 4 + i * Math.PI / 2; e.rotation.z = .26; e.translateX(.17); }); return b.top + 1.3; },
    // a floating hologram ring that spins
    holoring(g, b, o, spin) { cyl(g, .25, .3, .2, PANEL, 0, b.top + .1, 0, 10); const r = new THREE.Group(); r.position.y = b.top + .7; g.add(r); const m = glow(new THREE.MeshStandardMaterial({ color: o.neon, emissive: o.neon, flatShading: true }), .7, 1.8); add(r, new THREE.TorusGeometry(.42, .04, 6, 28), m, 0, 0, 0, false).rotation.x = Math.PI / 2; add(r, new THREE.OctahedronGeometry(.16), m, 0, 0, 0, false); spin.push({ o: r, axis: 'y', speed: .9 }); return b.top + 1.1; },
    // tangled pipes with valves
    pipework(g, b, o) { [[-.6, .2], [-.3, -.2], [.4, .1]].forEach(([x, z], i) => { cyl(g, .06, .06, .7, i % 2 ? '#d8a640' : '#c9ced8', x, b.top + .35, z, 8); cyl(g, .06, .06, .5, '#c9ced8', x + .25, b.top + .7, z, 8).rotation.z = Math.PI / 2; add(g, new THREE.TorusGeometry(.08, .025, 5, 10), NM('#ff3b4f'), x, b.top + .5, z + .07, false); }); return b.top + .8; },
    // a big rotating beacon lamp
    beacon(g, b, o, spin) { cyl(g, .2, .26, .3, PANEL, 0, b.top + .15, 0, 10); const l = new THREE.Group(); l.position.y = b.top + .45; g.add(l); add(l, new THREE.CylinderGeometry(.16, .16, .25, 10), NM(o.neon), 0, 0, 0, false); bx(l, .5, .06, .08, '#1b1e27', 0, 0, 0, false); spin.push({ o: l, axis: 'y', speed: 2 }); return b.top + .7; },
    // a little rooftop crane
    crane(g, b, o) { bx(g, .1, 1.1, .1, '#ffd23f', -.5, b.top + .55, 0); bx(g, 1.3, .08, .08, '#ffd23f', -.1, b.top + 1.1, 0); bx(g, .3, .2, .2, '#1b1e27', -.85, b.top + 1.1, 0); cyl(g, .01, .01, .5, METAL, .45, b.top + .85, 0, 4, false); bx(g, .2, .15, .2, '#ff8a2a', .45, b.top + .55, 0); return b.top + 1.2; },
    // a big fan that spins in its frame
    fan(g, b, o, spin) { bx(g, .9, .9, .15, PANEL, 0, b.top + .45, 0); const f = new THREE.Group(); f.position.set(0, b.top + .45, .09); g.add(f); for (let i = 0; i < 4; i++) bx(f, .7, .12, .02, '#c9ced8', 0, 0, 0, false).rotation.z = i * Math.PI / 4; add(f, new THREE.CircleGeometry(.08, 10), NM(o.neon), 0, 0, .02, false); spin.push({ o: f, axis: 'z', speed: 3 }); return b.top + .9; },
    // a striped neon canopy on poles (a rooftop hangout)
    canopy(g, b, o) { [[-.6, -.35], [.6, -.35], [-.6, .35], [.6, .35]].forEach(([x, z]) => cyl(g, .03, .03, .6, METAL, x, b.top + .3, z, 5)); bx(g, 1.4, .06, .9, o.trim, 0, b.top + .62, 0); neon(g, 1.4, .04, .04, o.neon, 0, b.top + .58, .45); bx(g, .5, .25, .3, '#e8742a', 0, b.top + .13, 0); return b.top + .7; },
    // stepped plates getting smaller (a little tiered top)
    tiers(g, b, o) { for (let i = 0; i < 3; i++) { bx(g, b.w * (.7 - i * .18), .18, b.d * (.7 - i * .18), i % 2 ? o.wall : o.trim, 0, b.top + .09 + i * .18, 0); neon(g, b.w * (.7 - i * .18), .03, .03, o.neon, 0, b.top + .18 + i * .18, b.d * (.35 - i * .09)); } return b.top + .55; },
    // solar sails like a ship
    sails(g, b, o) { cyl(g, .03, .03, 1.2, METAL, 0, b.top + .6, 0, 5); const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(.6, 0), new THREE.Vector2(0, 1)]); const m = M('#e8ecf2', { side: THREE.DoubleSide }); add(g, new THREE.ShapeGeometry(sh), m, .03, b.top + .15, 0); const s2 = add(g, new THREE.ShapeGeometry(sh), m, -.03, b.top + .15, 0); s2.scale.x = -1; neon(g, .03, 1.0, .03, o.neon, 0, b.top + .65, .03); return b.top + 1.2; },
    // three glowing letters standing on the roof (the first letters of the name)
    letters(g, b, o) { const t = makeSign(o.sign.split(' ')[0].slice(0, 4), o.neon, 1.1, .5); t.position.set(0, b.top + .4, 0); g.add(t); const back = t.clone(); back.rotation.y = Math.PI; g.add(back); bx(g, 1.0, .08, .1, STEEL, 0, b.top + .1, 0); return b.top + .7; },
    // a sharp glass pyramid
    pyramid(g, b, o) { const r = Math.min(b.w, b.d) * .5; add(g, new THREE.ConeGeometry(r, r * 1.1, 4), o.glass, 0, b.top + r * .55, 0).rotation.y = Math.PI / 4; add(g, new THREE.SphereGeometry(.07, 8, 6), NM(o.neon), 0, b.top + r * 1.12, 0, false); return b.top + r * 1.15; },
    // a forest of thin antennas
    antennas(g, b, o) { const r = rng(7); for (let i = 0; i < 6; i++) { const h = .4 + r() * .8, x = (r() - .5) * b.w * .7, z = (r() - .5) * b.d * .6; cyl(g, .015, .015, h, METAL, x, b.top + h / 2, z, 4, false); if (i % 2 === 0) add(g, new THREE.SphereGeometry(.04, 6, 4), NM(i % 4 ? '#ff3b4f' : o.neon), x, b.top + h, z, false); } return b.top + 1.1; },
    // a glowing cage box (a rooftop gym)
    cage(g, b, o) { const w = b.w * .6, d = b.d * .6, h = .6; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => neon(g, .04, h, .04, o.neon, sx * w / 2, b.top + h / 2, sz * d / 2)); [-1, 1].forEach(s => { neon(g, w, .04, .04, o.neon, 0, b.top + h, s * d / 2); neon(g, .04, .04, d, o.neon, s * w / 2, b.top + h, 0); }); bx(g, .3, .2, .3, '#ff8a2a', 0, b.top + .1, 0); return b.top + .7; },
    // a rooftop deck with sun umbrellas
    deck(g, b, o) { bx(g, b.w * .8, .06, b.d * .7, '#8a6142', 0, b.top + .03, 0); [-.45, .45].forEach((x, i) => { cyl(g, .02, .02, .55, METAL, x, b.top + .3, 0, 4); add(g, new THREE.ConeGeometry(.35, .15, 8), i ? '#ff3fb4' : '#2ff3ff', x, b.top + .6, 0); }); neon(g, b.w * .8, .03, .03, o.neon, 0, b.top + .07, b.d * .35); return b.top + .7; },
    // a big glowing orb on a stand
    // four glowing arrows turning round a mast, and a small CODE sign — coding
    arrows(g, b, o, spin) {
      cyl(g, .04, .05, 1.0, STEEL, 0, b.top + .5, 0, 6);
      const sh = new THREE.Shape([[-.28, -.07], [.06, -.07], [.06, -.17], [.3, 0], [.06, .17], [.06, .07], [-.28, .07]].map(([x, y]) => new THREE.Vector2(x, y)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }); geo.translate(0, 0, -.025);
      const r = new THREE.Group(); r.position.y = b.top + .85; g.add(r);
      ['#7dff6a', '#2ff3ff', '#ffe14a', '#ff3fb4'].forEach((c, i) => { const a = new THREE.Mesh(geo, NM(c)); const k = i * Math.PI / 2; a.position.set(Math.cos(k) * .42, (i % 2) * .12, -Math.sin(k) * .42); a.rotation.y = k; r.add(a); });
      spin.push({ o: r, axis: 'y', speed: .6 });
      const s = makeSign(o.sign, o.neon, .9, .3); s.position.set(0, b.top + .28, b.d / 2 - .1); g.add(s);
      return b.top + 1.15;
    },
    orb(g, b, o) { cyl(g, .15, .25, .3, PANEL, 0, b.top + .15, 0, 10); add(g, new THREE.SphereGeometry(.32, 16, 12), LM(o.neon), 0, b.top + .6, 0, false); add(g, new THREE.TorusGeometry(.4, .025, 6, 24), METAL, 0, b.top + .6, 0, false).rotation.x = 1.2; return b.top + .95; },
  };

  F.house = function (g, p, o = {}) {
    const spin = [], res = {};
    o = Object.assign({ wall: '#2f5fd0', trim: '#e8742a', neon: '#2ff3ff', sign: (p.en || '').toUpperCase() }, o);
    if (o.body === 'portal') return portal(g, spin, o);
    const b = (BODIES[o.body] || BODIES.stack)(g, o, res);
    if (b.sign && o.roof !== 'billboard') {   // the neon name sign on the front
      const [y, z, w] = b.sign, s = makeSign(o.sign, o.neon, w > .5 ? w : 1.2, .36);
      s.position.set(w > .5 ? 0 : w, y, z + .045); g.add(s);
    }
    const out = (ROOFS[o.roof] || ROOFS.acunits)(g, b, o, spin);
    g.userData.spin = spin;
    return { top: out, eave: b.top, keep: [...spin.map(s => s.o), ...(res.hands ? [res.hands.hour, res.hands.minute] : [])], hands: res.hands || null };
  };
  // the way up to the Arcade: a neon gate with a glowing rainbow ring and a spinning hologram
  function portal(g, spin) {
    cyl(g, 1.25, 1.35, .3, '#30333f', 0, .15, 0, 20);
    const ringM = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#c77dff', roughness: .3 }); glow(ringM, .8, 2);
    add(g, new THREE.TorusGeometry(.9, .06, 8, 40), ringM, 0, .31, 0, false).rotation.x = Math.PI / 2;
    add(g, new THREE.CircleGeometry(.85, 32), glow(new THREE.MeshStandardMaterial({ color: '#cbb6ff', emissive: '#8f6bff', transparent: true, opacity: .55, depthWrite: false }), .5, 1.4), 0, .32, 0, false).rotation.x = -Math.PI / 2;
    F.NEON.slice(0, 6).forEach((c, i) => { const a = i / 6 * Math.PI * 2 + .3; bx(g, .2, 1.3, .2, '#3c4150', Math.cos(a) * 1.05, .95, Math.sin(a) * 1.05).rotation.y = -a; neon(g, .06, 1.1, .22, c, Math.cos(a) * 1.05, .95, Math.sin(a) * 1.05).rotation.y = -a; });
    const holo = new THREE.Group(); holo.position.y = 1.6; g.add(holo);
    const hm = glow(new THREE.MeshStandardMaterial({ color: '#d9c8ff', emissive: '#9a6bff', flatShading: true, roughness: .2 }), 1, 2);
    add(holo, new THREE.OctahedronGeometry(.34), hm, 0, 0, 0, false).scale.y = 1.6;
    add(holo, new THREE.TorusGeometry(.55, .02, 6, 30), NM('#2ff3ff'), 0, 0, 0, false).rotation.x = Math.PI / 2;
    spin.push({ o: holo, axis: 'y', speed: 1.1 });
    g.userData.spin = spin;
    return { top: 2.5, eave: .9, keep: [holo], hands: null };
  }
  F.BODIES = Object.keys(BODIES); F.ROOFS = Object.keys(ROOFS);

  // ── street props (each fills one tile, faces +z toward the path) ──
  F.PROPS = ['vending', 'bench', 'crates', 'planter', 'scooter', 'holosign'];
  F.prop = function (kind, seed = 1) {
    const g = new THREE.Group(), r = rng(seed * 13 + 5), nc = F.NEON[Math.floor(r() * F.NEON.length)];
    if (kind === 'vending') { bx(g, .55, 1.0, .4, nc === '#ffe14a' ? '#3f8cff' : '#e8ecf2', 0, .5, 0); bx(g, .4, .55, .03, LM(nc), -.03, .62, .2, false); bx(g, .1, .08, .03, '#1b1e27', .2, .3, .21, false); neon(g, .55, .05, .05, nc, 0, 1.02, .19); }
    else if (kind === 'bench') { bx(g, 1.0, .06, .32, '#3c4150', 0, .38, 0); bx(g, 1.0, .22, .05, '#3c4150', 0, .58, -.15); [-.42, .42].forEach(x => bx(g, .06, .38, .3, STEEL, x, .19, 0)); neon(g, .96, .03, .03, nc, 0, .34, .17); }
    else if (kind === 'crates') { bx(g, .5, .45, .45, '#e8742a', -.15, .23, 0); bx(g, .4, .38, .4, '#3f8cff', .24, .19, .1); bx(g, .36, .3, .36, '#8cff3f', -.1, .6, .02).rotation.y = .4; }
    else if (kind === 'planter') { bx(g, .6, .3, .6, '#3c4150', 0, .15, 0); neon(g, .62, .03, .62, nc, 0, .31, 0); add(g, new THREE.IcosahedronGeometry(.28, 1), LM('#ff8ad8'), 0, .55, 0, false).scale.y = .8; }
    else if (kind === 'scooter') { bx(g, .7, .12, .25, nc === '#2ff3ff' ? '#ff3fb4' : '#2ff3ff', 0, .3, 0); bx(g, .3, .25, .22, '#e8ecf2', -.15, .45, 0); cyl(g, .02, .02, .45, METAL, .3, .55, 0, 4); [-.3, .3].forEach(x => add(g, new THREE.TorusGeometry(.1, .04, 6, 12), '#1b1e27', x, .14, 0)); neon(g, .5, .03, .03, nc, 0, .23, .13); }
    else { cyl(g, .04, .04, 1.1, STEEL, 0, .55, 0, 6); const m = glow(new THREE.MeshStandardMaterial({ color: nc, emissive: nc, transparent: true, opacity: .75, side: THREE.DoubleSide }), .7, 1.8); add(g, new THREE.PlaneGeometry(.55, .4), m, 0, 1.1, 0, false); neon(g, .6, .03, .03, nc, 0, .88, 0); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  };
  // a hover car for the rim road (was the pony cart): floats, glowing underside
  F.cart = function () {
    const g = new THREE.Group();
    const body = new THREE.Group(); body.position.y = .35; g.add(body);
    bx(body, .85, .3, 1.4, '#ff3fb4', 0, .25, 0); bx(body, .7, .25, .7, '#1b1e27', 0, .52, -.1);
    add(body, new THREE.BoxGeometry(.66, .22, .66), M('#7fe6ff', { metalness: .6, roughness: .1 }), 0, .53, -.1, false);
    neon(body, .9, .04, .04, '#2ff3ff', 0, .1, .7); neon(body, .9, .04, .04, '#ff3b4f', 0, .25, -.7);
    [[-.4, .5], [.4, .5], [-.4, -.5], [.4, -.5]].forEach(([x, z]) => cyl(body, .16, .18, .08, NM('#2ff3ff'), x, .04, z, 12, false));
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.userData.wheels = [];
    g.userData.hover = body;
    return g;
  };
  // a curved neon street lamp: returns the lamp position so the caller can hang a glow mesh/light
  F.lanternPost = function (g, x, y0, z, lampMat) {
    cyl(g, .05, .07, 2.2, STEEL, x, y0 + 1.1, z, 6);
    bx(g, .5, .05, .07, STEEL, x + .2, y0 + 2.18, z, false);
    bx(g, .36, .05, .12, lampMat, x + .3, y0 + 2.12, z, false);
    neon(g, .04, .9, .04, F.NEON[Math.abs(Math.round(x * 3 + z * 7)) % F.NEON.length], x - .06, y0 + 1.2, z + .05);
    return new THREE.Vector3(x + .3, y0 + 2.05, z);
  };

  // ── the city behind the harbour: towers with lit windows and billboards, and flying cars ──
  F.skyline = function (o = {}) {
    const R0 = o.r0 || 80, R1 = o.r1 || 125, N = o.n || 70, group = new THREE.Group(), r = rng(77);
    // one window texture (lit / dark panes) shared by every tower
    const wc = document.createElement('canvas'); wc.width = 64; wc.height = 256; const x = wc.getContext('2d');
    x.fillStyle = '#141826'; x.fillRect(0, 0, 64, 256);
    for (let yy = 4; yy < 256; yy += 8) for (let xx = 3; xx < 64; xx += 8) { const k = r(); x.fillStyle = k < .38 ? ['#ffd27a', '#7ff6ff', '#ff8ad8', '#ffffff'][Math.floor(r() * 4)] : '#1e2436'; x.fillRect(xx, yy, 5, 5); }
    const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, 3); wt.magFilter = THREE.NearestFilter;
    const towerM = glow(new THREE.MeshStandardMaterial({ color: '#8a93b0', map: wt, emissive: '#ffffff', emissiveMap: wt, roughness: .6, metalness: .3 }), .25, 1.1);
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
    const towers = new THREE.InstancedMesh(geo, towerM, N); const dummy = new THREE.Object3D(), tops = [];
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2 + r() * .05, d = R0 + r() * (R1 - R0), w = 5 + r() * 7, h = 18 + r() * 42 * (d > 100 ? 1.3 : 1);
      dummy.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); dummy.scale.set(w, h, w * (.7 + r() * .6)); dummy.rotation.y = -a; dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix); tops.push({ a, d, w, h });
    }
    towers.setColorAt(0, new THREE.Color('#ffffff')); for (let i = 0; i < N; i++) towers.setColorAt(i, new THREE.Color().setHSL(.6 + r() * .2, .25, .55 + r() * .25));
    group.add(towers);
    // neon edges on the tops of some towers + big billboards (our own made-up names)
    const ADS = ['NEO 24', 'RAMEN', 'SKY BUS', 'ROBO', 'PIXEL', 'MOON TEA', 'GAMES', 'ไฟฟ้า', 'HOTEL', 'TOFU', 'BOTS', 'NOODLE'];
    tops.forEach((t, i) => {
      if (i % 3 === 0) { const e = new THREE.Mesh(new THREE.BoxGeometry(t.w + .4, .5, t.w + .4), NM(F.NEON[i % 8])); e.position.set(Math.cos(t.a) * t.d, t.h - 2.2, Math.sin(t.a) * t.d); e.rotation.y = -t.a; group.add(e); }
      if (i % 4 === 1) {
        const s = makeSign(ADS[i % ADS.length], F.NEON[(i * 3) % 8], 9, 4.2);
        const toC = new THREE.Vector3(-Math.cos(t.a), 0, -Math.sin(t.a));
        s.position.set(Math.cos(t.a) * (t.d - t.w * .5 - .3), t.h * (.45 + r() * .35), Math.sin(t.a) * (t.d - t.w * .5 - .3));
        s.lookAt(s.position.clone().add(toC)); group.add(s);
      }
    });
    // flying cars: little glowing capsules on loops at different heights
    const carGeo = new THREE.CapsuleGeometry(.35, 1.1, 4, 8); carGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(carGeo, NM(F.NEON[i % 8])); group.add(c);
      const rad = 48 + r() * 40, hgt = 12 + r() * 18, sp = (.05 + r() * .06) * (i % 2 ? 1 : -1), ph = r() * 6.28;
      flyers.push(t => { const a = ph + t * sp; c.position.set(Math.cos(a) * rad, hgt + Math.sin(t * .4 + ph) * 1.5, Math.sin(a) * rad); c.rotation.y = -a + (sp > 0 ? 0 : Math.PI); });
    }
    group.traverse(m => { m.castShadow = false; m.receiveShadow = false; });
    return { group };
  };
  return F;
};
