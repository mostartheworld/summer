/* fantasy-look.js — v3.21 painted fantasy island look (the user wanted the island "not Minecraft": soft hills,
   rocky cliffs, curvy cream paths, autumn trees, a sea with a beach). Our own art, made in code.

   window.FantasyLook(THREE, kit) → F
     F.PAL                      the colour palette (muted teal greens, cream paths, warm rock, autumn oranges)
     F.noise(x, y)              smooth value noise 0..1
     F.terrain(o)               one height-field mesh for the whole island: o = { x0, z0, w, d, res, height(u, v), map }
                                flat ground shows the painted map, steep parts turn into layered rock (shader)
     F.trees                    { poplar, round, pine, bush, trunk, leafMat, barkMat } low-poly, flat-shaded
     F.rock / F.rockMat         a lumpy boulder (instance it, tint with instance colour)
     F.reed                     a clump of pale reeds (instance it)
     F.sea(radius)              painted sea around the island (gentle moving ripples) — call F.update(dt) each frame
*/
window.FantasyLook = function (THREE, kit, pal) {   // v3.33 pal = colour overrides (the meadow theme)
  const F = {};
  F.PAL = {
    grass: '#6c9f58', grassLight: '#8fbb6c', grassDark: '#4f8452', grassTeal: '#4f8f78',
    path: '#ead8aa', pathEdge: '#cbb284', sand: '#ead7a2', wetSand: '#cdb987',
    rockA: '#8e8b84', rockB: '#5f5d5e', rockC: '#aaa395', rockMoss: '#5f8a58',
    sea: '#4f9cc4', seaDeep: '#2f6f9d', foam: '#f4f1e6',
    autumn: ['#e39a3b', '#d77f2c', '#efb049', '#e8a640'], round: ['#5f9a74', '#6fa26a', '#4f8a78', '#7aab69'],
    pine: ['#2f5d55', '#36685a', '#294f4c'], bush: ['#4f8a6e', '#5f9a68', '#6c9f5a'],
  };
  if (pal) Object.assign(F.PAL, pal);

  // ── smooth value noise ──
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  F.noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ── terrain: a height field; the shader paints steep faces as layered rock with moss on top ──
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
    const m = new THREE.MeshStandardMaterial({ map: o.map, roughness: .95, envMapIntensity: .3 });
    const U = { rockA: { value: new THREE.Color(F.PAL.rockA) }, rockB: { value: new THREE.Color(F.PAL.rockB) },
      rockC: { value: new THREE.Color(F.PAL.rockC) }, moss: { value: new THREE.Color(F.PAL.rockMoss) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vFwp; varying vec3 vFwn;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vFwp = (modelMatrix * vec4(position, 1.0)).xyz; vFwn = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = 'varying vec3 vFwp; varying vec3 vFwn; uniform vec3 rockA, rockB, rockC, moss;\n' +
        'float fh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
        sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        {
          float steep = smoothstep(.82, .5, vFwn.y);
          float wob = sin(vFwp.x * 1.9) * .18 + sin(vFwp.z * 1.4 + 1.3) * .18 + sin((vFwp.x + vFwp.z) * 4.1) * .05;
          float layer = vFwp.y * 1.55 + wob;
          float li = floor(layer), lf = fract(layer);
          vec3 rc = mix(rockA, rockC, fh(vec2(li, 3.1)));
          rc = mix(rc, rockB, smoothstep(.72, .95, lf) * .8);               // dark crack under each layer
          rc *= .88 + .2 * fh(floor(vFwp.xz * 2.3 + li));                    // chunky blocks
          float top = smoothstep(.55, .9, vFwn.y + .25);                     // moss where the face leans back
          rc = mix(rc, moss, top * .55);
          diffuseColor.rgb = mix(diffuseColor.rgb, rc, steep);
        }`);
    };
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true; mesh.castShadow = true;
    return mesh;
  };

  // ── low-poly trees: lumpy crowns, flat shading so every facet catches the light like a painting ──
  const lumpy = (geo, seed, amt) => {
    const r = rng(seed), pos = geo.attributes.position, cache = new Map();
    for (let i = 0; i < pos.count; i++) {
      const k = pos.getX(i).toFixed(3) + ',' + pos.getY(i).toFixed(3) + ',' + pos.getZ(i).toFixed(3);
      if (!cache.has(k)) cache.set(k, 1 + (r() - .5) * amt);
      const s = cache.get(k); pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * (1 + (s - 1) * .5), pos.getZ(i) * s);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const shadeY = (geo, lo = .72, hi = 1.12) => {   // darker underneath, lighter on top (baked in vertex colours)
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
  // tall autumn poplar: a pointed flame-shaped crown
  const poplar = (() => {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2(Math.sin(Math.pow(t, .8) * Math.PI) * .52 * (1 - t * .35), .7 + t * 2.7)); }
    const g = lumpy(new THREE.LatheGeometry(pts, 7), 3, .28).toNonIndexed();
    return shadeY(g, .7, 1.15);
  })();
  const round = (() => {
    const a = lumpy(new THREE.IcosahedronGeometry(.75, 1), 7, .3); a.translate(0, 1.75, 0);
    const b = lumpy(new THREE.IcosahedronGeometry(.5, 1), 9, .3); b.translate(.38, 1.45, .2);
    const c = lumpy(new THREE.IcosahedronGeometry(.45, 1), 11, .3); c.translate(-.35, 1.5, -.18);
    return shadeY(merge([a, b, c]), .68, 1.12);
  })();
  const pine = (() => {
    const parts = [[.78, 1.1, .55], [.62, 1, 1.15], [.44, .9, 1.7], [.26, .7, 2.2]].map(([r, h, y], i) => {
      const g = lumpy(new THREE.ConeGeometry(r, h, 7, 1), 20 + i, .18); g.translate(0, y + h / 2, 0); return g;
    });
    return shadeY(merge(parts), .62, 1.1);
  })();
  const bush = (() => {
    const a = lumpy(new THREE.IcosahedronGeometry(.42, 1), 31, .3); a.translate(0, .3, 0);
    const b = lumpy(new THREE.IcosahedronGeometry(.3, 1), 33, .3); b.translate(.3, .22, .1);
    return shadeY(merge([a, b]), .7, 1.1);
  })();
  const trunk = new THREE.CylinderGeometry(.06, .11, 1.3, 6); trunk.translate(0, .65, 0);
  F.trees = {
    poplar, round, pine, bush, trunk,
    leafMat: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .9, envMapIntensity: .25 }),
    barkMat: new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: .9, flatShading: true }),
  };

  // ── boulders and reeds ──
  F.rock = (() => { const g = lumpy(new THREE.DodecahedronGeometry(.5, 0), 41, .45); g.scale(1, .7, 1); return g.toNonIndexed(); })();
  F.rock.computeVertexNormals();
  F.rockMat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: .92, envMapIntensity: .2 });
  F.reed = (() => {
    const r = rng(51), pos = [], col = [];
    for (let i = 0; i < 9; i++) {
      const a = r() * Math.PI * 2, d = r() * .14, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .45 + r() * .45, w = .02;
      const lx = (r() - .5) * .25, lz = (r() - .5) * .25;
      pos.push(x - w, 0, z, x + w, 0, z, x + lx, h, z + lz); col.push(.7, .7, .7, .7, .7, .7, 1.15, 1.15, 1.15);
      // a fluffy plume at the tip
      pos.push(x + lx - .035, h - .12, z + lz, x + lx + .035, h - .12, z + lz, x + lx, h + .06, z + lz); col.push(1.25, 1.2, 1.1, 1.25, 1.2, 1.1, 1.3, 1.25, 1.15);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  })();
  F.reedMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 });

  // ── the sea: painted blue that gets deeper away from the shore, with soft moving ripples ──
  const seaU = { glint: { value: 0 }, t: { value: 0 }, shallow: { value: new THREE.Color(F.PAL.sea) }, deep: { value: new THREE.Color(F.PAL.seaDeep) }, foam: { value: new THREE.Color(F.PAL.foam) } };
  F.sea = function (radius, inner) {
    const geo = new THREE.CircleGeometry(radius, 96); geo.rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .35, metalness: 0, transparent: true, opacity: .9, envMapIntensity: .6, depthWrite: false });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, seaU, { inner: { value: new THREE.Vector2(inner.w, inner.d) } });
      sh.vertexShader = 'varying vec3 vSp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSp = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = 'varying vec3 vSp; uniform float glint; uniform float t; uniform vec3 shallow, deep, foam; uniform vec2 inner;\n' +
        sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec2 q = max(abs(vSp.xz) - inner * .5, 0.0);
          float d = length(q);
          vec3 c = mix(shallow, deep, smoothstep(2.0, 22.0, d));
          float rip = sin(vSp.x * .9 + t * .8 + sin(vSp.z * .7 + t * .5) * 1.4) * sin(vSp.z * .8 - t * .6);
          c += rip * .025;
          float shore = smoothstep(2.2, .3, d) * (.5 + .5 * sin(d * 5.0 - t * 1.6));
          c = mix(c, foam, shore * .35);
          diffuseColor.rgb = c;
          diffuseColor.a *= smoothstep(-.5, 2.5, d) * .5 + .5;
        }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, .6, glint);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (glint > .5) {   // v3.28 film look: little moving wave normals, so the sun and sky sparkle on the sea
          vec3 pn = vec3(cos(vSp.x * 1.7 + t * 1.1) * .07 + cos(vSp.x * 4.1 + vSp.z * 2.3 + t * 2.0) * .035, 1.0,
                         cos(vSp.z * 1.3 - t * .9) * .07 + sin(vSp.z * 3.7 - vSp.x * 1.9 + t * 1.7) * .035);
          normal = normalize((viewMatrix * vec4(normalize(pn), 0.0)).xyz);
        }`);
    };
    const mesh = new THREE.Mesh(geo, m);
    mesh.receiveShadow = true; mesh.renderOrder = 1;
    return mesh;
  };

  // ── houses: a little fantasy village (thatched cottages, timber halls, stone towers, a windmill, a portal…) ──
  // F.house(g, p, o) with o.body (BODIES), o.roof (ROOFS), o.extras, o.wall / o.roofC / o.accent colours, o.glass + o.lamp (night glow)
  // → { top, eave, keep, hands, spin }; the front of the house faces +z (the door tile is in front of it)
  const mats = new Map();
  const M = (c, extra) => { const k = c + (extra ? JSON.stringify(extra) : ''); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .88, flatShading: true, envMapIntensity: .3 }, extra))); return mats.get(k); };
  const add = (g, geo, m, x, y, z, cast = true) => { const o = new THREE.Mesh(geo, typeof m === 'string' ? M(m) : m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  const bx = (g, w, h, d, c, x, y, z, cast) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, cast);
  const shadeC = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const STONE = '#a39d92', BEAM = '#5b4130', PLASTER = '#efe1c2', WOOD = '#8a6142', THATCH = '#d6a243';
  function plinth(g, w, d, seed) { const geo = lumpy(new THREE.BoxGeometry(w, .3, d, 4, 1, 3), seed, .06); add(g, geo, STONE, 0, .12, 0); }
  function gable(g, w, d, h, y, c, along = 'x', oh = .18) {   // a pitched roof, ridge along x (or z)
    const W = (along === 'x' ? d : w) / 2 + oh, L = (along === 'x' ? w : d) + oh * 2;
    const sh = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(0, h)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2);
    if (along === 'x') geo.rotateY(Math.PI / 2);
    const r = add(g, lumpy(geo, 61, .03), c, 0, y, 0);
    // a darker ridge and eave trim give it a painted edge
    const ridge = along === 'x' ? new THREE.BoxGeometry(L + .02, .1, .14) : new THREE.BoxGeometry(.14, .1, L + .02);
    add(g, ridge, shadeC(c, .72), 0, y + h - .02, 0);
    return r;
  }
  function cone(g, r, h, y, c, seg = 8, x = 0, z = 0) { const geo = lumpy(new THREE.ConeGeometry(r, h, seg, 2), 71 + seg, .08); return add(g, geo, c, x, y + h / 2, z); }
  function windowAt(g, o, x, y, z, ry = 0, w = .3, h = .36) {
    const f = bx(g, w + .08, h + .08, .06, BEAM, x, y, z, false); f.rotation.y = ry;
    const gl = add(g, new THREE.BoxGeometry(w, h, .07), o.glass, x, y, z, false); gl.rotation.y = ry;
    const bar = bx(g, .03, h, .08, BEAM, x, y, z, false); bar.rotation.y = ry;
  }
  function door(g, x, z, h = .7, c = '#6b4a30') {
    bx(g, .46, h, .08, c, x, h / 2 + .26, z, false);
    const arch = add(g, new THREE.CylinderGeometry(.23, .23, .08, 10, 1, false, 0, Math.PI), c, x, h + .26, z, false); arch.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    bx(g, .54, .06, .14, STONE, x, .29, z + .04, false);
  }
  function timber(g, w, h, d, y0) {   // dark beams on a plastered box
    [[-w / 2, d / 2], [w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2]].forEach(([x, z]) => bx(g, .09, h, .09, BEAM, x, y0 + h / 2, z, false));
    [y0 + .04, y0 + h - .04, y0 + h * .55].forEach(y => { bx(g, w + .04, .07, .05, BEAM, 0, y, d / 2 + .01, false); bx(g, .05, .07, d + .04, BEAM, w / 2 + .01, y, 0, false); bx(g, .05, .07, d + .04, BEAM, -w / 2 - .01, y, 0, false); });
    const diag = bx(g, .06, h * .62, .05, BEAM, w * .32, y0 + h * .27, d / 2 + .015, false); diag.rotation.z = .6;
    const diag2 = bx(g, .06, h * .62, .05, BEAM, -w * .32, y0 + h * .27, d / 2 + .015, false); diag2.rotation.z = -.6;
  }
  function chimney(g, x, y, z) { add(g, lumpy(new THREE.BoxGeometry(.28, .8, .28, 1, 3, 1), 81, .08), STONE, x, y, z); bx(g, .34, .08, .34, shadeC(STONE, .8), x, y + .42, z); }
  const lathe = (pts, seg, seed, amt = .05) => lumpy(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), seed, amt);
  // v3.21.1 (the user: "every house needs its own roof AND its own body"): a house = one BODY + one ROOF + extras,
  // and every place gets a different pair (see HOUSE_STYLE in index.html).
  // A body builds walls/door/windows and returns its shape: { w, d, top, r? (round), front }
  const BODIES = {
    timber(g, o) { plinth(g, 2.5, 1.6, 1); bx(g, 2.2, 1.15, 1.25, o.wall || PLASTER, 0, .845, 0); timber(g, 2.2, 1.15, 1.25, .27); door(g, 0, .64); windowAt(g, o, -.68, .92, .64); windowAt(g, o, .68, .92, .64); return { w: 2.2, d: 1.25, top: 1.42 }; },
    twostorey(g, o) {
      plinth(g, 2.85, 1.8, 3);
      add(g, lumpy(new THREE.BoxGeometry(2.6, 1.0, 1.4, 4, 2, 2), 91, .03), STONE, 0, .77, 0);
      bx(g, 2.75, .95, 1.5, o.wall || PLASTER, 0, 1.75, 0); timber(g, 2.75, .95, 1.5, 1.27);
      door(g, 0, .71, .75); [-.85, .85].forEach(x => windowAt(g, o, x, .8, .71)); [-.85, 0, .85].forEach(x => windowAt(g, o, x, 1.75, .76, 0, .32, .34));
      return { w: 2.75, d: 1.5, top: 2.22 };
    },
    townhouse(g, o) {   // tall and narrow, each floor sticks out a little over the one below
      plinth(g, 2.0, 1.6, 12);
      [[1.5, 1.2, .27, .8], [1.62, 1.3, 1.07, .75], [1.74, 1.4, 1.82, .7]].forEach(([w, d, y, h], i) => { bx(g, w, h, d, i ? (o.wall || '#dfe6ee') : STONE, 0, y + h / 2, 0); if (i) timber(g, w, h, d, y); windowAt(g, o, -.4, y + h * .5, d / 2 + .01, 0, .26, .3); windowAt(g, o, .4, y + h * .5, d / 2 + .01, 0, .26, .3); });
      door(g, 0, .61, .55); return { w: 1.74, d: 1.4, top: 2.52 };
    },
    stone(g, o) {
      plinth(g, 2.7, 1.7, 13);
      add(g, lumpy(new THREE.BoxGeometry(2.4, 1.4, 1.35, 5, 3, 3), 171, .04), o.wall || '#b5ae9f', 0, .97, 0);
      [-1.05, -.35, .35, 1.05].forEach(x => add(g, new THREE.CylinderGeometry(.09, .1, 1.3, 8), '#e9e2d0', x, .95, .78));   // columns
      bx(g, 2.5, .14, .35, '#e9e2d0', 0, 1.65, .72);
      door(g, 0, .69, .75); windowAt(g, o, -.7, 1.0, .69, 0, .3, .5); windowAt(g, o, .7, 1.0, .69, 0, .3, .5);
      return { w: 2.4, d: 1.35, top: 1.67 };
    },
    brick(g, o) {
      plinth(g, 2.6, 1.7, 14);
      const c = o.wall || '#b5654a'; bx(g, 2.3, 1.25, 1.35, c, 0, .9, 0);
      for (let y = .4; y < 1.5; y += .14) { bx(g, 2.32, .02, .02, shadeC(c, 1.25), 0, y, .685, false); bx(g, .02, .02, 1.37, shadeC(c, 1.25), 1.16, y, 0, false); }
      bx(g, 2.4, .1, 1.45, '#d9cdb3', 0, 1.55, 0);
      door(g, -.55, .69); windowAt(g, o, .45, 1.0, .69, 0, .5, .4);
      return { w: 2.3, d: 1.35, top: 1.6 };
    },
    planks(g, o) {
      plinth(g, 2.8, 1.8, 6);
      const c = o.wall || '#9b4a32'; bx(g, 2.5, 1.25, 1.45, c, 0, .895, 0);
      for (let i = -5; i <= 5; i++) bx(g, .02, 1.2, .02, shadeC(c, .75), i * .23, .9, .74, false);
      return { w: 2.5, d: 1.45, top: 1.52, front: .74 };
    },
    log(g, o) {   // a log cabin: round logs stacked, the ends sticking out at the corners
      plinth(g, 2.6, 1.7, 15);
      const c = o.wall || '#8a6142';
      for (let i = 0; i < 7; i++) { const y = .37 + i * .17; add(g, new THREE.CylinderGeometry(.09, .09, 2.5, 6), shadeC(c, .9 + (i % 2) * .15), 0, y, .62).rotation.z = Math.PI / 2; add(g, new THREE.CylinderGeometry(.09, .09, 2.5, 6), shadeC(c, .9 + (i % 2) * .15), 0, y, -.62).rotation.z = Math.PI / 2; add(g, new THREE.CylinderGeometry(.09, .09, 1.45, 6), shadeC(c, .85 + (i % 2) * .15), 1.1, y + .08, 0).rotation.x = Math.PI / 2; add(g, new THREE.CylinderGeometry(.09, .09, 1.45, 6), shadeC(c, .85 + (i % 2) * .15), -1.1, y + .08, 0).rotation.x = Math.PI / 2; }
      bx(g, 2.15, 1.2, 1.15, shadeC(c, .7), 0, .85, 0);
      door(g, .5, .7); windowAt(g, o, -.5, .9, .72, 0, .36, .32);
      return { w: 2.3, d: 1.3, top: 1.48 };
    },
    round(g, o) {
      plinth(g, 2.3, 1.6, 7);
      add(g, lumpy(new THREE.CylinderGeometry(.85, .9, 1.0, 14, 1), 121, .04), o.wall || '#f2dcc8', 0, .77, -.05);
      door(g, 0, .84, .55); windowAt(g, o, -.58, .85, .6, -.65, .22, .26); windowAt(g, o, .58, .85, .6, .65, .22, .26);
      return { r: .9, top: 1.27, cz: -.05 };
    },
    stoneround(g, o) {
      plinth(g, 2.3, 1.6, 16);
      add(g, lumpy(new THREE.CylinderGeometry(.88, .95, .95, 10, 2), 181, .09), o.wall || '#9c9a8f', 0, .74, -.05);
      door(g, 0, .88, .5); windowAt(g, o, .62, .8, .62, .7, .2, .22);
      return { r: .95, top: 1.21, cz: -.05 };
    },
    octagon(g, o) {
      plinth(g, 2.5, 1.7, 17);
      add(g, lumpy(new THREE.CylinderGeometry(.98, 1.0, 1.6, 8, 2), 191, .03), o.wall || '#c9c1b2', 0, 1.07, -.05);
      bx(g, 2.1, .1, 2.1, '#e9e2d0', 0, 1.87, -.05).rotation.y = Math.PI / 8;
      door(g, 0, .9, .75); windowAt(g, o, -.66, 1.2, .64, -.78, .24, .5); windowAt(g, o, .66, 1.2, .64, .78, .24, .5);
      return { r: 1.0, top: 1.87, cz: -.05, seg: 8 };
    },
    tower(g, o) {
      plinth(g, 2.2, 1.6, 4);
      add(g, lumpy(new THREE.CylinderGeometry(.62, .72, 2.7, 10, 3), 101, .05), o.wall || STONE, 0, 1.62, -.05);
      bx(g, .9, .55, .7, PLASTER, -.85, .55, .2); bx(g, 1.0, .08, .8, BEAM, -.85, .86, .2);   // a little shed at its foot
      door(g, 0, .7); windowAt(g, o, 0, 1.9, .69); windowAt(g, o, 0, 2.6, .64, 0, .24, .3);
      return { r: .66, top: 2.97, cz: -.05 };
    },
    sqtower(g, o) {
      plinth(g, 2.4, 1.6, 9);
      add(g, lumpy(new THREE.BoxGeometry(1.1, 3.0, 1.1, 2, 4, 2), 141, .03), o.wall || STONE, 0, 1.77, 0);
      bx(g, 1.25, .12, 1.25, shadeC(STONE, .8), 0, 3.3, 0);
      door(g, 0, .58, .75); windowAt(g, o, 0, 1.8, .57, 0, .22, .34);
      return { w: 1.25, d: 1.25, top: 3.36 };
    },
    mill(g, o) {
      plinth(g, 2.4, 1.6, 5);
      add(g, lumpy(new THREE.CylinderGeometry(.55, .78, 2.3, 10, 3), 111, .05), o.wall || PLASTER, 0, 1.42, -.1);
      door(g, 0, .7); windowAt(g, o, 0, 1.6, .62, 0, .26, .3);
      return { r: .62, top: 2.57, cz: -.1 };
    },
    pillared(g, o) {   // red pillars round a cream hall, wide steps in front
      add(g, lumpy(new THREE.BoxGeometry(2.8, .4, 1.8, 4, 1, 3), 201, .03), '#c9c1b2', 0, .17, 0);
      bx(g, 2.0, 1.0, 1.1, o.wall || '#f4e6c8', 0, .87, -.05);
      [[-1.15, .7], [-.4, .7], [.4, .7], [1.15, .7], [-1.15, -.6], [1.15, -.6]].forEach(([x, z]) => add(g, new THREE.CylinderGeometry(.08, .08, 1.1, 8), '#b8402f', x, .92, z));
      bx(g, 2.5, .12, 1.55, '#b8402f', 0, 1.5, .05);
      door(g, 0, .51, .65, '#b8402f'); windowAt(g, o, -.65, .95, .51, 0, .36, .34); windowAt(g, o, .65, .95, .51, 0, .36, .34);
      return { w: 2.5, d: 1.55, top: 1.56 };
    },
    crooked(g, o) {   // a wonky stack of rooms, each turned a little
      plinth(g, 2.4, 1.6, 18);
      const c = o.wall || '#cdb8e0';
      const a = bx(g, 1.9, .95, 1.2, c, 0, .75, 0); timber(g, 1.9, .95, 1.2, .27);
      const up = new THREE.Group(); up.position.set(.12, 1.22, 0); up.rotation.set(0, .12, -.06); g.add(up);
      bx(up, 1.5, .8, 1.05, shadeC(c, 1.08), 0, .4, 0); windowAt(up, o, -.35, .42, .54, 0, .26, .28); windowAt(up, o, .35, .42, .54, 0, .26, .28);
      door(g, -.4, .61, .6); windowAt(g, o, .5, .8, .61, 0, .3, .3);
      g.userData.roofTilt = up;
      return { w: 1.5, d: 1.05, top: 2.02, tilt: up };
    },
    workshop(g, o) {   // wide: stone below, dark boards above, big double doors
      plinth(g, 2.9, 1.8, 19);
      add(g, lumpy(new THREE.BoxGeometry(2.6, .6, 1.45, 4, 1, 2), 211, .04), STONE, 0, .57, 0);
      const c = o.wall || '#5e5048'; bx(g, 2.6, .75, 1.45, c, 0, 1.25, 0);
      for (let i = -6; i <= 6; i++) bx(g, .02, .7, .02, shadeC(c, .7), i * .2, 1.25, .735, false);
      bx(g, .9, .85, .08, '#7a5638', 0, .7, .74, false); bx(g, .02, .85, .09, BEAM, 0, .7, .75, false);
      windowAt(g, o, -.85, 1.25, .74, 0, .4, .3); windowAt(g, o, .85, 1.25, .74, 0, .4, .3);
      return { w: 2.6, d: 1.45, top: 1.62 };
    },
    lshape(g, o) {   // a main house plus a lower side wing
      plinth(g, 2.7, 1.8, 20);
      const c = o.wall || PLASTER;
      bx(g, 1.5, 1.2, 1.3, c, -.5, .87, -.1); timber(g, 1.5, 1.2, 1.3, .27);
      g.children.slice(-12).forEach(m => { m.position.x += -.5; m.position.z += -.1; });
      const wing = new THREE.Group(); wing.position.set(.75, 0, .2); g.add(wing);
      bx(wing, 1.0, .8, 1.2, shadeC(c, .95), 0, .67, 0); gable(wing, 1.0, 1.2, .6, 1.07, o.roofC || THATCH, 'z', .12);
      windowAt(wing, o, 0, .7, .61, 0, .3, .3);
      door(g, -.5, .56); windowAt(g, o, -.5, 1.2, .56);
      return { w: 1.5, d: 1.3, top: 1.47, ox: -.5, oz: -.1 };
    },
    stilts(g, o) {   // a wooden house up on stilts with a ladder-stair
      [[-1, .55], [1, .55], [-1, -.55], [1, -.55]].forEach(([x, z]) => add(g, new THREE.CylinderGeometry(.07, .08, 1.0, 6), BEAM, x, .5, z));
      bx(g, 2.4, .12, 1.4, WOOD, 0, 1.0, 0);
      const c = o.wall || '#a07850'; bx(g, 2.1, .95, 1.15, c, 0, 1.53, 0);
      for (let i = -4; i <= 4; i++) bx(g, .02, .9, .02, shadeC(c, .75), i * .23, 1.53, .585, false);
      for (let i = 0; i < 5; i++) bx(g, .5, .05, .16, WOOD, .7, .18 + i * .2, .95 - i * .1);
      bx(g, 2.4, .25, .04, BEAM, 0, 1.2, .7, false);
      door(g, .45, .59, .55); g.children.slice(-3).forEach(m => m.position.y += .75); windowAt(g, o, -.5, 1.55, .59);
      return { w: 2.1, d: 1.15, top: 2.0 };
    },
    keep(g, o) {   // a chunky castle keep with arrow slits
      plinth(g, 2.6, 1.8, 21);
      add(g, lumpy(new THREE.BoxGeometry(2.0, 2.2, 1.4, 4, 4, 3), 221, .035), o.wall || '#b8b0a2', 0, 1.37, 0);
      for (const x of [-.6, .6]) for (const y of [1.2, 1.9]) bx(g, .08, .32, .04, '#3a3532', x, y, .71, false);
      door(g, 0, .71, .85, '#5b4130'); bx(g, .7, .1, .3, STONE, 0, .3, .9);
      return { w: 2.0, d: 1.4, top: 2.47 };
    },
    striped(g, o) {   // a lighthouse-like round tower with stripes and a balcony
      plinth(g, 2.2, 1.6, 22);
      for (let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(.6 - i * .03, .63 - i * .03, .52, 12), i % 2 ? (o.wall || '#3f8fa8') : '#f4efe4', 0, .53 + i * .52, -.05);
      add(g, new THREE.CylinderGeometry(.8, .8, .07, 14), WOOD, 0, 2.8, -.05);
      for (let i = 0; i < 12; i++) bx(g, .03, .25, .03, BEAM, Math.cos(i * .52) * .76, 2.95, -.05 + Math.sin(i * .52) * .76, false);
      add(g, new THREE.CylinderGeometry(.42, .42, .45, 10), o.glass, 0, 3.05, -.05, false);
      door(g, 0, .6, .55); windowAt(g, o, 0, 1.8, .57, 0, .2, .28);
      return { r: .5, top: 3.27, cz: -.05 };
    },
    barrel(g, o) {   // a giant standing barrel (the water house)
      plinth(g, 2.2, 1.6, 23);
      add(g, lathe([[.75, 0], [.92, .5], [.95, .8], [.92, 1.1], [.75, 1.6], [0, 1.6]], 14, 231, .02), o.wall || '#9c7a55', 0, .27, -.05);
      [.45, 1.43].forEach(y => add(g, new THREE.TorusGeometry(.88, .04, 5, 18), '#4a4440', 0, y, -.05, false).rotation.x = Math.PI / 2);
      add(g, new THREE.TorusGeometry(.95, .04, 5, 18), '#4a4440', 0, 1.07, -.05, false).rotation.x = Math.PI / 2;
      door(g, 0, .86, .55); windowAt(g, o, -.6, 1.2, .62, -.7, .2, .24); windowAt(g, o, .6, 1.2, .62, .7, .2, .24);
      return { r: .78, top: 1.85, cz: -.05 };
    },
    balcony(g, o) {   // two bay windows downstairs and a balcony on top
      plinth(g, 2.6, 1.7, 24);
      const c = o.wall || '#dfe6ee'; bx(g, 2.2, 1.7, 1.2, c, 0, 1.12, -.05); timber(g, 2.2, 1.7, 1.2, .27);
      g.children.slice(-12).forEach(m => { m.position.z += -.05; });
      [-.65, .65].forEach(x => { bx(g, .55, .6, .25, c, x, .75, .65); windowAt(g, o, x, .75, .78, 0, .4, .4); bx(g, .65, .07, .32, BEAM, x, 1.08, .65); });
      bx(g, 2.3, .07, .45, WOOD, 0, 1.45, .7); for (let i = 0; i < 10; i++) bx(g, .03, .3, .03, BEAM, -1.1 + i * .244, 1.62, .9, false); bx(g, 2.3, .04, .04, BEAM, 0, 1.78, .9, false);
      door(g, 0, .56, .6); windowAt(g, o, -.5, 1.75, .56, 0, .26, .32); windowAt(g, o, .5, 1.75, .56, 0, .26, .32);
      return { w: 2.2, d: 1.2, top: 1.97 };
    },
    open(g, o) {   // posts only (a market pavilion)
      plinth(g, 2.6, 1.7, 8);
      [[-1.1, .65], [1.1, .65], [-1.1, -.65], [1.1, -.65]].forEach(([x, z]) => bx(g, .09, 1.3, .09, BEAM, x, .92, z));
      bx(g, 2.0, .45, .4, WOOD, 0, .5, .35); bx(g, 2.05, .05, .45, shadeC(WOOD, 1.2), 0, .75, .35);
      for (let i = 0; i < 5; i++) add(g, new THREE.SphereGeometry(.09, 8, 6), ['#e8553e', '#efb049', '#7cb84e', '#e39a3b', '#c9433a'][i], -.7 + i * .35, .85, .35);
      return { w: 2.2, d: 1.3, top: 1.57, open: true };
    },
    checker(g, o) {   // a cottage whose front is a board of light and dark tiles (like a coding grid) — coding
      plinth(g, 2.5, 1.6, 18);
      const c = o.wall || PLASTER; bx(g, 2.2, 1.15, 1.3, c, 0, .845, 0);
      for (let r = 0; r < 4; r++) for (let k = 0; k < 7; k++) {
        const x = -.9 + k * .3, y = .42 + r * .28;
        if ((r + k) % 2 || (Math.abs(x) < .35 && y < 1.15)) continue;
        bx(g, .28, .26, .03, '#3f8f8a', x, y, .665, false);
      }
      door(g, 0, .66); return { w: 2.2, d: 1.3, top: 1.42 };
    },
    quiz(g, o) {   // v3.37 Riddle House: a round-cornered cottage with a giant red "?" on its front and two curious round windows
      plinth(g, 2.5, 1.6, 23);
      const c = o.wall || PLASTER; add(g, lumpy(new THREE.BoxGeometry(2.2, 1.2, 1.3, 4, 2, 2), 97, .025), c, 0, .87, 0);
      const q = new THREE.Group(); q.position.set(-.55, .98, .68); g.add(q);
      const hook = add(q, new THREE.TorusGeometry(.2, .065, 8, 16, Math.PI * 1.5), '#d9412f', 0, .12, 0, false); hook.rotation.z = -Math.PI * .5;
      bx(q, .13, .2, .1, '#d9412f', 0, -.14, 0, false);
      add(q, new THREE.SphereGeometry(.075, 10, 8), '#d9412f', 0, -.38, 0, false);
      [.55, .95].forEach(x => { add(g, new THREE.CylinderGeometry(.15, .15, .06, 14), BEAM, x, 1.12, .66, false).rotation.x = Math.PI / 2; add(g, new THREE.CylinderGeometry(.11, .11, .07, 14), o.glass, x, 1.12, .665, false).rotation.x = Math.PI / 2; });
      door(g, .75, .66, .55); return { w: 2.2, d: 1.3, top: 1.47 };
    },
    openround(g, o) {
      add(g, lumpy(new THREE.CylinderGeometry(1.1, 1.18, .3, 12, 1), 131, .03), STONE, 0, .12, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; bx(g, .09, 1.3, .09, '#f2ead8', Math.cos(a) * .9, .92, Math.sin(a) * .85); }
      bx(g, .8, .5, .5, WOOD, 0, .52, -.2);
      return { r: 1.0, top: 1.57, open: true };
    },
  };
  // A roof sits on top of the body's shape and returns its own top
  const ROOFS = {
    jester(g, b, c) {   // v3.37: a floppy jester-hat roof: three bent points with bobbles, every other one yellow
      bx(g, b.w + .2, .16, b.d + .2, shadeC(c, .8), 0, b.top + .08, 0);
      [-1, 0, 1].forEach((k, i) => {
        const col = i === 1 ? '#efb049' : c, h = i === 1 ? 1.25 : 1.0;
        const geo = lathe([[.42, 0], [.32, h * .4], [.17, h * .75], [.03, h]], 9, 88 + i, .03), pos = geo.attributes.position;
        for (let v = 0; v < pos.count; v++) { const y = pos.getY(v); pos.setX(v, pos.getX(v) + Math.pow(y / h, 2) * .38 * (k || .001)); }
        geo.computeVertexNormals();
        add(g, geo, col, k * .62, b.top + .14, 0);
        add(g, new THREE.SphereGeometry(.1, 10, 8), i === 1 ? c : '#efb049', k * .62 + .38 * k, b.top + .14 + h, 0);
      });
      return b.top + 1.5;
    },
    stepped(g, b, c) {   // a steep roof with stair-step gable walls at the front and back (one step at a time!)
      gable(g, b.w, b.d, 1.05, b.top, c, 'z', .1);
      [1, -1].forEach(sd => { for (let i = 0; i < 5; i++) bx(g, (b.w + .1) * (1 - i * .19), .23, .14, '#e9e2d0', 0, b.top + .115 + i * .23, sd * (b.d / 2 + .1)); });
      return b.top + 1.15;
    },
    gable(g, b, c) { gable(g, b.w, b.d, b.steep || 1.0, b.top, c, 'x', .22); return b.top + (b.steep || 1.0); },
    steep(g, b, c) { gable(g, b.w, b.d, 1.4, b.top, c, 'z', .16); return b.top + 1.4; },
    saltbox(g, b, c) {   // one long slope at the back, a short one at the front
      const W = b.d / 2 + .2, L = b.w + .4, h = .95;
      const sh = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W * .35, h)]);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2); geo.rotateY(Math.PI / 2);
      add(g, lumpy(geo, 63, .03), c, 0, b.top, 0); return b.top + h;
    },
    gambrel(g, b, c) {
      const W = b.d / 2 + .2, L = b.w + .4;
      const sh = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W * .72, .55), new THREE.Vector2(0, 1.0), new THREE.Vector2(-W * .72, .55)]);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2); geo.rotateY(Math.PI / 2);
      add(g, lumpy(geo, 64, .03), c, 0, b.top, 0); add(g, new THREE.BoxGeometry(L + .02, .08, .12), shadeC(c, .7), 0, b.top + .98, 0); return b.top + 1.0;
    },
    hip(g, b, c) { const r = add(g, lumpy(new THREE.ConeGeometry(.72, .9, 4, 1), 65, .04), c, 0, b.top + .45, 0); r.rotation.y = Math.PI / 4; r.scale.set((b.w + .35) / 1.02, 1, (b.d + .35) / 1.02); return b.top + .9; },
    mansard(g, b, c) {
      const low = add(g, new THREE.CylinderGeometry(.56, .72, .55, 4, 1), c, 0, b.top + .27, 0); low.rotation.y = Math.PI / 4; low.scale.set((b.w + .25) / 1.02, 1, (b.d + .25) / 1.02);
      const top = add(g, new THREE.CylinderGeometry(.2, .56, .3, 4, 1), shadeC(c, .85), 0, b.top + .7, 0); top.rotation.y = Math.PI / 4; top.scale.copy(low.scale);
      [-.6, .6].forEach(x => { bx(g, .3, .3, .2, PLASTER, x, b.top + .32, b.d / 2 + .02); cone(g, .25, .2, b.top + .47, c, 4, x, b.d / 2 + .02).rotation.y = Math.PI / 4; });   // dormers
      return b.top + .85;
    },
    crenel(g, b, c) {   // castle top: battlements + a turret with a pointed cap on each front corner
      bx(g, b.w + .1, .12, b.d + .1, shadeC(STONE, .85), 0, b.top + .06, 0);
      for (let i = 0; i < 6; i++) { bx(g, .2, .22, .14, STONE, -b.w / 2 + .15 + i * (b.w - .3) / 5, b.top + .23, b.d / 2); bx(g, .2, .22, .14, STONE, -b.w / 2 + .15 + i * (b.w - .3) / 5, b.top + .23, -b.d / 2); }
      [-1, 1].forEach(sd => { add(g, lumpy(new THREE.CylinderGeometry(.3, .32, 1.0, 8), 66, .05), STONE, sd * (b.w / 2), b.top - .1, b.d / 2); cone(g, .4, .7, b.top + .4, c, 8, sd * (b.w / 2), b.d / 2); });
      add(g, new THREE.CylinderGeometry(.02, .02, .7, 4), BEAM, 0, b.top + .5, 0); bx(g, .35, .22, .02, c, .18, b.top + .75, 0);   // flag
      return b.top + 1.1;
    },
    tiered(g, b, c) {   // two curved tiers with upturned corners
      [[1, b.top, .6], [.62, b.top + .62, .55]].forEach(([s, y, h]) => {
        const geo = lathe([[1.2 * s, 0], [1.0 * s, .06], [.7 * s, .25], [.3 * s, h], [0, h]], 4, 67, .02);
        const r = add(g, geo, c, 0, y, 0); r.rotation.y = Math.PI / 4; r.scale.set((b.w + .5) / 1.7 / s * s, 1, (b.d + .5) / 1.7 / s * s);
        if (s === 1) bx(g, b.w * .7, .4, b.d * .6, '#f4e6c8', 0, y + .5, 0);
      });
      add(g, new THREE.CylinderGeometry(.03, .06, .45, 6), '#d6a243', 0, b.top + 1.35, 0);
      return b.top + 1.55;
    },
    sawtooth(g, b, c) {   // factory roof: three saw teeth with skylights
      for (let i = 0; i < 3; i++) {
        const W = (b.w + .2) / 3, x = -b.w / 2 - .1 + W * (i + .5);
        const sh = new THREE.Shape([new THREE.Vector2(-W / 2, 0), new THREE.Vector2(W / 2, 0), new THREE.Vector2(W / 2, .6)]);
        const geo = new THREE.ExtrudeGeometry(sh, { depth: b.d + .2, bevelEnabled: false }); geo.translate(0, 0, -(b.d + .2) / 2);
        add(g, geo, c, x, b.top, 0);
      }
      chimney(g, -.8, b.top + .9, -.35); chimney(g, -.45, b.top + .7, -.35);
      return b.top + 1.3;
    },
    turf(g, b, c) {   // a grass roof with flowers growing on it
      gable(g, b.w, b.d, .8, b.top, '#6f5a44', 'x', .22);
      const W = b.d / 2 + .25, L = b.w + .45;
      const sh = new THREE.Shape([new THREE.Vector2(-W, .02), new THREE.Vector2(W, .02), new THREE.Vector2(0, .86)]);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); geo.translate(0, 0, -L / 2); geo.rotateY(Math.PI / 2);
      add(g, lumpy(geo, 68, .08), c, 0, b.top + .06, 0);
      for (let i = 0; i < 12; i++) add(g, new THREE.IcosahedronGeometry(.05, 0), ['#f4f1e6', '#efb049', '#c8b4f0'][i % 3], -b.w / 2 + .2 + (i % 6) * (b.w - .4) / 5, b.top + .55, i < 6 ? .25 : -.25, false);
      return b.top + .9;
    },
    jerkin(g, b, c) {   // half-hipped: a gable with its tips clipped back
      gable(g, b.w - .5, b.d, 1.0, b.top, c, 'x', .22);
      [-1, 1].forEach(sd => { const h = add(g, new THREE.ConeGeometry(.75, 1.0, 4, 1, false, Math.PI / 4 + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), Math.PI / 2), c, sd * (b.w / 2 - .25 + .02), b.top + .5, 0); h.scale.set(.55, 1, (b.d + .44) / 1.06); });
      return b.top + 1.0;
    },
    vault(g, b, c) {   // a rounded barrel roof with rib lines
      const v = add(g, new THREE.CylinderGeometry(b.d / 2 + .2, b.d / 2 + .2, b.w + .4, 14, 1, false, -Math.PI / 2, Math.PI), c, 0, b.top - .05, 0); v.rotation.z = Math.PI / 2; v.scale.set(1, 1, .8);
      for (let i = 0; i < 5; i++) { const r = add(g, new THREE.TorusGeometry(b.d / 2 + .21, .025, 4, 14, Math.PI), shadeC(c, .7), -b.w / 2 + i * b.w / 4, b.top - .05, 0, false); r.rotation.y = Math.PI / 2; r.scale.set(.8, 1, 1); }
      return b.top + (b.d / 2 + .2) * .8;
    },
    witch(g, b, c) {   // a tall bent wizard-hat roof
      const pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([(b.w || 1.6) * .55 * (1 - t) + .02, t * 1.7]); }
      const geo = lathe(pts, 9, 74, .04), pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); pos.setX(i, pos.getX(i) + Math.pow(y / 1.7, 2.2) * .55); }
      geo.computeVertexNormals();
      add(g, new THREE.CylinderGeometry((b.w || 1.6) * .62, (b.w || 1.6) * .62, .06, 12), shadeC(c, .8), 0, b.top + .03, 0);
      add(g, geo, c, 0, b.top, 0); add(g, new THREE.OctahedronGeometry(.1), '#efb049', .55, b.top + 1.72, 0);
      return b.top + 1.8;
    },
    twin(g, b, c) {   // two small gables side by side, facing the front
      [-1, 1].forEach(sd => { const t = new THREE.Group(); t.position.x = sd * b.w / 4; g.add(t); gable(t, b.w / 2, b.d, 1.0, b.top, c, 'z', .1); });
      return b.top + 1.0;
    },
    garden(g, b, c) {   // a flat roof with a parapet and a little rooftop garden
      bx(g, b.w + .1, .12, b.d + .1, shadeC(STONE, .9), 0, b.top + .06, 0);
      [[0, b.d / 2], [0, -b.d / 2]].forEach(([x, z]) => bx(g, b.w + .1, .18, .08, STONE, x, b.top + .2, z));
      [-1, 1].forEach(sd => bx(g, .08, .18, b.d + .1, STONE, sd * b.w / 2, b.top + .2, 0));
      for (let i = 0; i < 4; i++) add(g, bush, F.trees.leafMat, -b.w / 2 + .35 + i * (b.w - .7) / 3, b.top + .1, -.1 + (i % 2) * .2).scale.setScalar(.7);
      add(g, new THREE.CylinderGeometry(.55, .55, .04, 10, 1, false, 0, Math.PI), c, .3, b.top + .9, .2).rotation.x = Math.PI / 2;   // a sun shade
      add(g, new THREE.CylinderGeometry(.02, .02, .8, 4), BEAM, .3, b.top + .5, .2);
      return b.top + 1.0;
    },
    canopy(g, b, c) {
      for (let i = 0; i < 8; i++) { const col = i % 2 ? '#f4ead2' : c; [1, -1].forEach(sd => { const s = bx(g, .3, .04, .85, col, -1.05 + i * .3, b.top + .21, sd * .38); s.rotation.x = sd * .55; }); }
      return b.top + .7;
    },
    cone(g, b, c) { cone(g, b.r + .28, 1.3, b.top - .02, c, b.seg || 10, 0, b.cz || 0); return b.top + 1.3; },
    spire(g, b, c) { cone(g, b.r + .18, 1.8, b.top - .02, c, 8, 0, b.cz || 0); add(g, new THREE.OctahedronGeometry(.14), '#efb049', 0, b.top + 1.95, b.cz || 0); return b.top + 2.1; },
    dome(g, b, c) { const d = add(g, new THREE.SphereGeometry(b.r + .05, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, 0, b.top, b.cz || 0); d.scale.y = .9; add(g, new THREE.CylinderGeometry(.06, .1, .35, 6), '#d6a243', 0, b.top + b.r + .1, b.cz || 0); return b.top + b.r + .3; },
    onion(g, b, c) { add(g, lathe([[b.r + .05, 0], [b.r + .2, .3], [b.r, .65], [.3, 1.0], [.05, 1.35], [0, 1.4]], 12, 69, .02), c, 0, b.top, b.cz || 0); return b.top + 1.4; },
    bell(g, b, c) { add(g, lathe([[b.r + .25, 0], [b.r + .1, .1], [b.r * .8, .4], [b.r * .45, .75], [.08, .95], [0, 1.0]], 14, 70, .02), c, 0, b.top, b.cz || 0); add(g, new THREE.SphereGeometry(.1, 8, 6), '#efb049', 0, b.top + 1.05, b.cz || 0); return b.top + 1.15; },
    mushroom(g, b, c) {   // a big spotty mushroom cap
      const cap = add(g, lumpy(new THREE.SphereGeometry(b.r + .45, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 72, .06), c, 0, b.top - .05, b.cz || 0); cap.scale.y = .75;
      for (let i = 0; i < 9; i++) { const a = i * 2.4, t = .35 + (i % 3) * .2, R = (b.r + .45) * Math.sin(t * 1.3); add(g, new THREE.SphereGeometry(.1, 6, 4), '#fbf5e8', Math.cos(a) * R, b.top - .05 + Math.cos(t * 1.3) * (b.r + .45) * .75, (b.cz || 0) + Math.sin(a) * R, false).scale.y = .4; }
      return b.top + (b.r + .45) * .75;
    },
    thatchround(g, b, c) { const t = add(g, lathe([[b.r + .35, 0], [b.r + .2, .25], [b.r * .75, .7], [.35, 1.05], [0, 1.2]], 12, 73, .1), c, 0, b.top - .05, b.cz || 0); return b.top + 1.15; },
    leafcone(g, b, c) {   // green leafy shingles in rings, a sprout on top
      [[b.r + .35, 0], [b.r + .05, .38], [b.r * .6, .72]].forEach(([r, y], i) => cone(g, r, .6, b.top + y - .05, shadeC(c, 1 + i * .08), 12, 0, b.cz || 0));
      const sp = add(g, new THREE.SphereGeometry(.14, 6, 4), '#7cb84e', .08, b.top + 1.4, (b.cz || 0)); sp.scale.set(1.4, .5, .7);
      return b.top + 1.45;
    },
  };
  // Extras that make a house its own (a chimney, a cupola, sails…)
  const EXTRAS = {
    chimney(g, b) { chimney(g, (b.w || 1.4) * .3, b.top + .55, -.15); },
    cupola(g, b, c, o, out) { bx(g, .45, .45, .45, PLASTER, 0, out + .1, 0); cone(g, .38, .5, out + .32, c, 4).rotation.y = Math.PI / 4; return out + .8; },
    awning(g, b, c, o) { for (let i = 0; i < 6; i++) { const s = bx(g, .27, .04, .55, i % 2 ? '#f4ead2' : (o.accent || '#c9433a'), .55 + (i - 2.5) * .27, 1.05, .9, true); s.rotation.x = .35; } bx(g, 1.5, .4, .3, WOOD, .55, .47, 1.0); },
    hay(g) { for (let i = 0; i < 3; i++) add(g, new THREE.CylinderGeometry(.2, .2, .4, 10), '#e0b45a', -1.1 + i * .05, .47 + i * .02, .95 - i * .08).rotation.z = Math.PI / 2; },
    barndoor(g, b) { const z = (b.front || b.d / 2) + .01; bx(g, .8, .9, .06, '#f2e8d2', 0, .72, z, false); [.73, -.73].forEach(a => { const x = bx(g, .06, 1.15, .07, '#f2e8d2', 0, .72, z + .01, false); x.rotation.z = a; }); },
    sails(g, b, c, o, out, spin) {
      const hub = new THREE.Group(); hub.position.set(0, b.top - .1, .62); g.add(hub);
      add(hub, new THREE.CylinderGeometry(.09, .09, .2, 8), BEAM, 0, 0, 0).rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm); bx(arm, .06, 1.35, .04, BEAM, 0, .7, 0); bx(arm, .34, 1.05, .02, '#f2e8d2', .2, .8, .02); }
      spin.push({ o: hub, axis: 'z', speed: .9 });
    },
    wheel(g, b, c, o, out, spin) {   // a big wooden water wheel on the side, turning
      const w = new THREE.Group(); w.position.set(b.w / 2 + .12, .75, .1); g.add(w);
      add(w, new THREE.TorusGeometry(.6, .05, 5, 14), BEAM, 0, 0, 0).rotation.y = Math.PI / 2;
      for (let i = 0; i < 8; i++) { const sp = bx(w, .05, 1.2, .05, WOOD, 0, 0, 0, false); sp.rotation.x = i * Math.PI / 8; const pd = bx(w, .25, .14, .04, WOOD, 0, Math.cos(i * Math.PI / 4) * .6, Math.sin(i * Math.PI / 4) * .6, false); pd.rotation.x = -i * Math.PI / 4; }
      spin.push({ o: w, axis: 'x', speed: .7 });
    },
    well(g, b, c, o) { add(g, new THREE.CylinderGeometry(.22, .24, .35, 10, 1, true), STONE, 1.05, .45, .45); bx(g, .04, .55, .04, BEAM, .86, .7, .45); bx(g, .04, .55, .04, BEAM, 1.24, .7, .45); cone(g, .3, .22, .98, o.accent || '#3f6b5a', 4, 1.05, .45); },
    vane(g, b, c, o, out, spin) { const v = new THREE.Group(); v.position.set(0, out, b.cz || 0); g.add(v); add(v, new THREE.CylinderGeometry(.015, .015, .5, 4), '#2c2a2a', 0, .25, 0); for (let i = 0; i < 3; i++) { const arm = bx(v, .3, .015, .015, '#2c2a2a', 0, .48, 0, false); arm.rotation.y = i * 2.09; arm.position.set(Math.cos(i * 2.09) * .15, .48, -Math.sin(i * 2.09) * .15); add(v, new THREE.SphereGeometry(.05, 6, 4, 0, Math.PI), '#efb049', Math.cos(i * 2.09) * .3, .48, -Math.sin(i * 2.09) * .3, false); } spin.push({ o: v, axis: 'y', speed: 2.5 }); return out + .6; },
    clock(g, b, c, o, out, spin, res) {
      const y = b.top - .7, z = b.d / 2 + .01;
      add(g, new THREE.CylinderGeometry(.42, .42, .06, 24), '#f6efdc', 0, y, z).rotation.x = Math.PI / 2;
      add(g, new THREE.TorusGeometry(.42, .04, 6, 24), '#c9932a', 0, y, z + .02);
      const hand = (len, w) => { const h = new THREE.Group(); h.position.set(0, y, z + .05); g.add(h); bx(h, w, len, .02, '#2c2a2a', 0, len / 2 - .04, 0, false); return h; };
      res.hands = { hour: hand(.24, .05), minute: hand(.34, .035) };
    },
    bigwindow(g, b, c, o) { add(g, new THREE.TorusGeometry(.3, .05, 6, 18), BEAM, -.55, 1.0, b.d / 2 + .03, false); add(g, new THREE.CircleGeometry(.28, 18), o.glass, -.55, 1.0, b.d / 2 + .02, false); bx(g, .6, .5, .5, '#e8c9a0', .85, .55, .85).rotation.y = .3; },   // + an easel-ish crate
    telescope(g, b, c, o, out) { const t = add(g, new THREE.CylinderGeometry(.08, .12, .8, 8), '#c9932a', .35, out - .15, b.cz || 0); t.rotation.z = -.8; return out; },
    star(g, b, c, o, out, spin) { const s = new THREE.Group(); s.position.y = out + .3; g.add(s); add(s, new THREE.OctahedronGeometry(.18), new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffcf4a', emissiveIntensity: .8, flatShading: true }), 0, 0, 0, false); spin.push({ o: s, axis: 'y', speed: 1.5 }); return out + .55; },
    books(g) { [['#c9433a', 0], ['#3f6fae', .12], ['#d6a243', .24], ['#5f9a74', .36]].forEach(([c, y]) => bx(g, .5 - y * .3, .1, .35, c, 1.15, .32 + y, .6).rotation.y = y * 2); },
    gears(g, b, c, o, out, spin) { const gr = new THREE.Group(); gr.position.set(0, b.top * .55, (b.d || 1.3) / 2 + .06); g.add(gr); add(gr, new THREE.CylinderGeometry(.32, .32, .06, 12), '#c9932a', 0, 0, 0).rotation.x = Math.PI / 2; for (let i = 0; i < 8; i++) bx(gr, .1, .1, .06, '#c9932a', Math.cos(i * .785) * .36, Math.sin(i * .785) * .36, 0, false); spin.push({ o: gr, axis: 'z', speed: 1 }); },
    sprouts(g) { for (let i = 0; i < 5; i++) { add(g, new THREE.CylinderGeometry(.02, .02, .3, 4), '#5f8a58', -1.05 + i * .08, .42, .7 - i * .12); add(g, new THREE.SphereGeometry(.07, 6, 4), '#7cb84e', -1.05 + i * .08, .6, .7 - i * .12).scale.y = .5; } },
    flowers(g) { for (let i = 0; i < 8; i++) add(g, new THREE.IcosahedronGeometry(.07, 0), ['#f0b9c9', '#f4f1e6', '#c8b4f0', '#efb049'][i % 4], -1.0 + (i % 4) * .14, .35, .72 - Math.floor(i / 4) * .14); },
    arrowpost(g) {   // a signpost with arrow boards pointing every way
      bx(g, .08, 1.3, .08, BEAM, 1.3, .65, .75);
      const sh = new THREE.Shape([[-.22, -.06], [.08, -.06], [.08, -.12], [.24, 0], [.08, .12], [.08, .06], [-.22, .06]].map(([x, y]) => new THREE.Vector2(x, y)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: .04, bevelEnabled: false });
      [['#d9533f', 0, 1.15], ['#3f6fae', Math.PI, .98], ['#e0b45a', Math.PI / 2, .81]].forEach(([col, ry, y]) => { const a = add(g, geo, col, 1.3, y, .75); a.rotation.y = ry; a.translateX(.18); });
    },
    bubbles(g) {   // v3.37: a post holding two speech bubbles, one "?" and one "!"
      bx(g, .08, 1.2, .08, BEAM, 1.32, .6, .75);
      [['#f4f1e6', 1.25, 1.22], ['#efb049', 1.45, .9]].forEach(([col, x, y], i) => {
        const d = add(g, new THREE.CylinderGeometry(.24, .24, .06, 16), col, x, y, .8); d.rotation.x = Math.PI / 2;
        const tail = add(g, new THREE.ConeGeometry(.07, .16, 4), col, x - .14, y - .22, .8); tail.rotation.z = -.6;
        if (i) { bx(g, .06, .2, .04, '#d9412f', x, y + .04, .84, false); bx(g, .06, .06, .04, '#d9412f', x, y - .12, .84, false); }
        else { const h = add(g, new THREE.TorusGeometry(.07, .025, 6, 12, Math.PI * 1.5), '#d9412f', x, y + .06, .84, false); h.rotation.z = -Math.PI * .5; bx(g, .05, .06, .04, '#d9412f', x, y - .04, .84, false); bx(g, .05, .05, .04, '#d9412f', x, y - .14, .84, false); }
      });
    },
    lanterns(g, b) { [-1, 1].forEach(sd => { add(g, new THREE.SphereGeometry(.13, 8, 6), '#d9412f', sd * 1.15, 1.3, .72).scale.y = 1.2; }); },
  };
  F.house = function (g, p, o = {}) {
    const spin = [], res = {};
    if (o.body === 'portal') return portal(g, spin);
    const b = (BODIES[o.body] || BODIES.timber)(g, o);
    const roofG = b.tilt || g, bb = b.tilt ? Object.assign({}, b, { top: .8 }) : b;
    let out = (ROOFS[o.roof] || ROOFS.gable)(roofG, bb, o.roofC || THATCH);
    if (b.tilt) out = b.tilt.position.y + out;
    (o.extras || []).forEach(k => { const r = EXTRAS[k] && EXTRAS[k](g, b, o.roofC || THATCH, o, out, spin, res); if (typeof r === 'number') out = r; });
    g.userData.spin = spin;
    return { top: out, eave: b.top, keep: [...spin.map(s => s.o), ...(res.hands ? [res.hands.hour, res.hands.minute] : [])], hands: res.hands || null };
  };
  function portal(g, spin) {   // the way up to the Arcade: a ring of standing stones round a glowing magic circle
    add(g, lumpy(new THREE.CylinderGeometry(1.2, 1.3, .3, 16, 1), 151, .03), STONE, 0, .12, 0);
    const glow = new THREE.MeshStandardMaterial({ color: '#e9dcff', emissive: '#b48cff', emissiveIntensity: 1.2, roughness: .4 });
    add(g, new THREE.TorusGeometry(.85, .05, 6, 40), glow, 0, .3, 0, false).rotation.x = Math.PI / 2;
    add(g, new THREE.CircleGeometry(.8, 32), new THREE.MeshStandardMaterial({ color: '#cbb6ff', emissive: '#8f6bff', emissiveIntensity: .6, transparent: true, opacity: .6 }), 0, .29, 0, false).rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + .3; const st = add(g, lumpy(new THREE.BoxGeometry(.28, 1.1, .2, 1, 2, 1), 160 + i, .12), '#8e8b84', Math.cos(a) * 1.05, .8, Math.sin(a) * 1.05); st.rotation.y = -a; add(g, new THREE.OctahedronGeometry(.07), glow, Math.cos(a) * 1.05, 1.45, Math.sin(a) * 1.05, false); }
    const crystal = new THREE.Group(); crystal.position.y = 1.5; g.add(crystal);
    add(crystal, new THREE.OctahedronGeometry(.32), new THREE.MeshStandardMaterial({ color: '#d9c8ff', emissive: '#9a6bff', emissiveIntensity: .9, flatShading: true, roughness: .2 })).scale.y = 1.6;
    spin.push({ o: crystal, axis: 'y', speed: 1.1 });
    g.userData.spin = spin;
    return { top: 2.4, eave: .9, keep: [crystal], hands: null };
  }
  F.BODIES = Object.keys(BODIES); F.ROOFS = Object.keys(ROOFS);

  // ── village props (each fills one tile, faces +z toward the path) ──
  F.PROPS = ['barrels', 'bench', 'crates', 'flowers', 'haycart', 'signpost'];
  F.prop = function (kind, seed = 1) {
    const g = new THREE.Group(), r = rng(seed * 13 + 5);
    if (kind === 'barrels') for (let i = 0; i < 3; i++) {
      const b = add(g, lumpy(new THREE.CylinderGeometry(.17, .15, .42, 9), 200 + i, .05), WOOD, (i - 1) * .3, .21, (r() - .5) * .15);
      [.08, .34].forEach(y => add(g, new THREE.TorusGeometry(.165, .015, 4, 12), '#3e3a36', b.position.x, y, b.position.z, false).rotation.x = Math.PI / 2);
    }
    else if (kind === 'crates') { bx(g, .45, .4, .45, '#a97c4f', -.15, .2, 0); bx(g, .38, .34, .38, '#b98b5a', .22, .17, .1); bx(g, .34, .3, .34, '#a97c4f', -.1, .55, .02).rotation.y = .4; add(g, new THREE.SphereGeometry(.08, 6, 5), '#e8553e', .2, .4, .1); }
    else if (kind === 'bench') { bx(g, 1.0, .06, .32, WOOD, 0, .38, 0); bx(g, 1.0, .25, .05, WOOD, 0, .6, -.15); [-.42, .42].forEach(x => bx(g, .07, .38, .3, BEAM, x, .19, 0)); }
    else if (kind === 'flowers') { add(g, lumpy(new THREE.CylinderGeometry(.3, .24, .3, 8), 210, .06), STONE, 0, .15, 0); for (let i = 0; i < 7; i++) add(g, new THREE.IcosahedronGeometry(.08, 0), ['#f4f1e6', '#c8b4f0', '#efb049', '#e8553e'][i % 4], Math.cos(i) * .17, .36 + r() * .08, Math.sin(i) * .17); add(g, bush, F.trees.leafMat, 0, .25, 0).scale.setScalar(.5); }
    else if (kind === 'haycart') {
      bx(g, .9, .2, .6, WOOD, 0, .42, 0); [-1, 1].forEach(sd => bx(g, .9, .2, .04, shadeC(WOOD, .85), 0, .6, sd * .3));
      add(g, lumpy(new THREE.SphereGeometry(.38, 8, 5), 220, .15), '#e0b45a', 0, .62, 0).scale.set(1.1, .6, .75);
      [-1, 1].forEach(sd => add(g, new THREE.CylinderGeometry(.24, .24, .05, 10), BEAM, .15, .26, sd * .34).rotation.x = Math.PI / 2);
      bx(g, .7, .04, .04, BEAM, -.75, .4, .12); bx(g, .7, .04, .04, BEAM, -.75, .4, -.12);
    }
    else { bx(g, .08, 1.2, .08, BEAM, 0, .6, 0); [[.95, .2, '#e8d8b0'], [.75, -.25, '#d9c79a']].forEach(([y, a, c]) => { const b = bx(g, .6, .14, .04, c, .2, y, 0); b.rotation.y = a; }); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return g;
  };
  // a little pony cart for the dirt road round the island (was the tuk-tuk)
  F.cart = function () {
    const g = new THREE.Group();
    bx(g, .75, .25, 1.0, '#b98b5a', 0, .48, -.35); [-1, 1].forEach(sd => bx(g, .05, .25, 1.0, WOOD, sd * .38, .66, -.35));
    bx(g, .7, .3, .25, WOOD, 0, .7, -.75);
    const wheels = [];
    [-1, 1].forEach(sd => { const w = add(g, new THREE.CylinderGeometry(.3, .3, .06, 10), BEAM, sd * .44, .3, -.35); w.rotation.z = Math.PI / 2; wheels.push(w); });
    [-1, 1].forEach(sd => bx(g, .04, .04, .9, BEAM, sd * .22, .5, .4));
    const pony = new THREE.Group(); pony.position.z = .75; g.add(pony);
    bx(pony, .32, .34, .7, '#c98a52', 0, .62, 0);
    bx(pony, .2, .38, .22, '#c98a52', 0, .9, .32).rotation.x = -.5; bx(pony, .2, .2, .32, '#c98a52', 0, 1.05, .5);
    bx(pony, .06, .28, .3, '#5b4130', 0, .95, .26);   // mane
    [[-.1, .25], [.1, .25], [-.1, -.25], [.1, -.25]].forEach(([x, z]) => bx(pony, .08, .45, .08, '#a8703f', x, .22, z));
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.userData.wheels = wheels;
    return g;
  };
  // a wooden lantern post (street lamps): returns the lantern position so the caller can hang a glow mesh/light
  F.lanternPost = function (g, x, y0, z, lampMat) {
    add(g, new THREE.CylinderGeometry(.06, .08, 2.1, 6), BEAM, x, y0 + 1.05, z);
    bx(g, .45, .06, .06, BEAM, x + .18, y0 + 2.0, z, false);
    bx(g, .02, .14, .02, '#2c2a2a', x + .36, y0 + 1.9, z, false);
    add(g, new THREE.CylinderGeometry(.1, .1, .22, 6), lampMat, x + .36, y0 + 1.72, z, false);
    add(g, new THREE.ConeGeometry(.14, .1, 6), '#2c2a2a', x + .36, y0 + 1.86, z, false);
    return new THREE.Vector3(x + .36, y0 + 1.72, z);
  };
  F.setGlint = v => { seaU.glint.value = v; };   // v3.28 film look
  F.update = dt => { seaU.t.value += dt; };
  return F;
};
