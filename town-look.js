/* =========================================================
   town-look.js — the realistic look for the island (floor 1)
   ES module:  import { TownLook } from './town-look.js?v=2.9';
               const look = TownLook(THREE, kit);
   Everything is drawn in code (no image files):
     look.roof(g, o)            real pitched / hipped roof with clay tiles, gable walls and a fascia board
     look.window(g, x, y, z, o)  framed glass window with a sill (o.glass = the material that glows at night)
     look.door(g, x, y, z, o)    panelled wooden door with a frame, step and knob
     look.trees                  geometries for round trees (3 shapes), pines, trunks; leaves have soft shading baked in
     look.tuft                   a little clump of grass blades (instance it)
     look.flower                 stem + round head (instance it)
     look.cloud()                a soft puffy cloud
     look.rock(w, d, depth)      the floating rock under the island (rounded, rough, earthy top → grey bottom)
     look.islet()                a little floating rock with grass and a bush
     look.water(color)           shiny water with moving ripples · look.update(dt) moves them
     look.fallMat()              streaky water for the waterfall
   ========================================================= */
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function TownLook(THREE, kit) {
  const look = {};
  const animated = [];

  // smooth, repeatable bumpiness from a position (same input → same output, so shared vertices stay joined)
  const wobble = (x, y, z, f = 3) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.1 + 2.1) * Math.sin(z * f * .9 + .7)
    + .5 * Math.sin(x * f * 2.3 + 4) * Math.sin(y * f * 2.1 + 1) * Math.sin(z * f * 2.7 + 3);
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  look.rng = rng;

  // Build a BufferGeometry from quads/triangles: faces = [[p0, p1, p2(, p3)], uvs]
  function geoFrom(faces) {
    const pos = [], uv = [];
    faces.forEach(([pts, uvs]) => {
      const tri = (a, b, c) => { [a, b, c].forEach(i => { pos.push(...pts[i]); uv.push(...uvs[i]); }); };
      tri(0, 1, 2); if (pts.length === 4) tri(0, 2, 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  const mesh = (parent, geo, m, cast = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };

  // ── Roof ──
  // o: { color, wall (gable colour), y (eave height), w, d (size with overhang), h (height), ridge: 'x' | 'z' | 'both', wallW, wallD }
  const TILE_U = 1.1, TILE_V = .9;
  look.roofMat = color => kit.surface('roof', color, [1, 1], { rough: .7, bump: 2 });
  look.roof = function (g, o) {
    const { y, h } = o, swap = o.ridge === 'z';
    const W = swap ? o.d : o.w, D = swap ? o.w : o.d;            // work as if the ridge runs along x, then turn
    const wallW = (swap ? o.wallD : o.wallW) ?? W - .3, wallD = (swap ? o.wallW : o.wallD) ?? D - .3;
    const hw = W / 2, hd = D / 2, slope = Math.hypot(hd, h);
    const holder = new THREE.Group(); holder.position.y = y; if (swap) holder.rotation.y = Math.PI / 2; g.add(holder);
    const faces = [];
    if (o.ridge === 'both') {                                    // hipped roof (pyramid when square)
      const r = o.peak ? 0 : Math.max(0, hw - hd);
      const sl = Math.hypot(hd, h);
      faces.push([[[-hw, 0, hd], [hw, 0, hd], [r, h, 0], [-r, h, 0]], [[-hw / TILE_U, 0], [hw / TILE_U, 0], [r / TILE_U, sl / TILE_V], [-r / TILE_U, sl / TILE_V]]]);
      faces.push([[[hw, 0, -hd], [-hw, 0, -hd], [-r, h, 0], [r, h, 0]], [[-hw / TILE_U, 0], [hw / TILE_U, 0], [r / TILE_U, sl / TILE_V], [-r / TILE_U, sl / TILE_V]]]);
      const sl2 = Math.hypot(hw - r, h);
      faces.push([[[hw, 0, hd], [hw, 0, -hd], [r, h, 0]], [[-hd / TILE_U, 0], [hd / TILE_U, 0], [0, sl2 / TILE_V]]]);
      faces.push([[[-hw, 0, -hd], [-hw, 0, hd], [-r, h, 0]], [[-hd / TILE_U, 0], [hd / TILE_U, 0], [0, sl2 / TILE_V]]]);
    } else {
      faces.push([[[-hw, 0, hd], [hw, 0, hd], [hw, h, 0], [-hw, h, 0]], [[0, 0], [W / TILE_U, 0], [W / TILE_U, slope / TILE_V], [0, slope / TILE_V]]]);
      faces.push([[[hw, 0, -hd], [-hw, 0, -hd], [-hw, h, 0], [hw, h, 0]], [[0, 0], [W / TILE_U, 0], [W / TILE_U, slope / TILE_V], [0, slope / TILE_V]]]);
      // gable walls (under the roof, in the wall colour)
      const gw = kit.surface('plaster', o.wall || '#f3ead8', [1, 1]);
      [-1, 1].forEach(s => {
        const x = s * wallW / 2;
        const tri = geoFrom([[[[x, 0, wallD / 2], [x, 0, -wallD / 2], [x, h * .97, 0]], [[0, 0], [1, 0], [.5, .6]]]]);
        mesh(holder, tri, gw).material.side = THREE.DoubleSide;
      });
      // ridge cap
      const cap = kit.box(holder, W + .04, .09, .14, kit.surface('roof', kit.shade(o.color, .8), [1, 1]), 0, h + .02, 0);
      cap.rotation.x = Math.PI / 4; cap.scale.set(W + .04, .12, .12);
    }
    const roof = mesh(holder, geoFrom(faces), o.mat || look.roofMat(o.color));
    roof.material.side = THREE.DoubleSide;
    if (o.trim === false) return y + h;
    // fascia boards along the eaves (they also give the roof some thickness)
    const trim = kit.surface('wood', o.trim || kit.shade(o.color, .7), [1, 1]);
    [-1, 1].forEach(s => kit.box(holder, W + .02, .1, .06, trim, 0, -.03, s * hd));
    if (o.ridge !== 'both') [-1, 1].forEach(s => {           // barge boards up the gable ends
      [-1, 1].forEach(t => { const b = kit.box(holder, .06, .1, slope, trim, s * hw, h / 2 - .03, t * hd / 2); b.rotation.x = t * Math.atan2(h, hd); });
    });
    return y + h;
  };

  // ── Barn roof (gambrel): two slopes on each side, gable ends in the wall material ──
  // o: { y, L (length along x), hw (half depth incl. overhang), h, color, wallMat, wallL, wallHW }
  look.gambrel = function (g, o) {
    const { y, L, hw, h } = o;
    const pts = [[-hw, 0], [-hw * .86, h * .47], [-hw * .45, h * .87], [0, h], [hw * .45, h * .87], [hw * .86, h * .47], [hw, 0]];
    const holder = new THREE.Group(); holder.position.y = y; if (o.turn) holder.rotation.y = Math.PI / 2; g.add(holder);
    const faces = [];
    const side = seq => {
      let acc = 0;
      for (let i = 0; i < seq.length - 1; i++) {
        const [z1, y1] = seq[i], [z2, y2] = seq[i + 1], len = Math.hypot(z2 - z1, y2 - y1);
        faces.push([[[-L / 2, y1, z1], [L / 2, y1, z1], [L / 2, y2, z2], [-L / 2, y2, z2]],
          [[0, acc / TILE_V], [L / TILE_U, acc / TILE_V], [L / TILE_U, (acc + len) / TILE_V], [0, (acc + len) / TILE_V]]]);
        acc += len;
      }
    };
    side(pts.slice(0, 4)); side(pts.slice(3).reverse());
    mesh(holder, geoFrom(faces), look.roofMat(o.color)).material.side = THREE.DoubleSide;
    const wl = o.wallL ?? L - .3, k = (o.wallHW ?? hw - .15) / hw;
    const shape = new THREE.Shape(pts.map(([z, yy]) => new THREE.Vector2(z * k, yy * (yy > 0 ? .98 : 1))));
    const sg = new THREE.ShapeGeometry(shape);
    [-1, 1].forEach(s => { const m = mesh(holder, sg, o.wallMat); m.material.side = THREE.DoubleSide; m.rotation.y = Math.PI / 2; m.position.x = s * wl / 2; });
    const trim = kit.surface('wood', o.trim || '#f4efe6', [1, 1]);
    [-1, 1].forEach(s => kit.box(holder, L + .02, .09, .06, trim, 0, -.02, s * hw));
    return y + h;
  };

  // ── Window: frame + glass + cross bars + sill ──
  look.window = function (g, x, y, z, o = {}) {
    const w = o.w ?? .5, h = o.h ?? .48, f = o.frame || '#fffaf0', ry = o.ry || 0;
    const grp = new THREE.Group(); grp.position.set(x, y, z); grp.rotation.y = ry; g.add(grp);
    const fm = kit.surface('wood', f, [1, 1], { rough: .6, bump: .4 });
    kit.box(grp, w + .1, h + .1, .05, kit.shade(f, .55), 0, 0, -.005, false);              // dark reveal behind
    const glass = new THREE.Mesh(kit.roundGeo(w, h, .03, .01), o.glass || look.glassMat()); glass.scale.set(w, h, .03); glass.position.z = .01; grp.add(glass);
    [[0, h / 2 + .03, w + .14, .07], [0, -h / 2 - .03, w + .14, .07]].forEach(([yy, , ww, hh]) => kit.box(grp, ww, hh, .08, fm, 0, yy, .03, false));
    [-1, 1].forEach(s => kit.box(grp, .07, h + .1, .08, fm, s * (w / 2 + .03), 0, .03, false));
    if (o.bars !== false) { kit.box(grp, .035, h, .05, fm, 0, 0, .035, false); kit.box(grp, w, .035, .05, fm, 0, o.cross ?? .04, .035, false); }
    kit.box(grp, w + .22, .06, .14, kit.surface('stone', '#e8e2d6', [1, 1]), 0, -h / 2 - .09, .06);   // sill
    if (o.shutters) [-1, 1].forEach(s => kit.box(grp, w * .42, h + .08, .04, kit.surface('wood', o.shutters, [1, 1]), s * (w / 2 + .05 + w * .21), 0, .03, false));
    return grp;
  };
  let glass;
  look.glassMat = () => glass || (glass = new THREE.MeshStandardMaterial({ color: '#3d5566', roughness: .06, metalness: .3, envMapIntensity: 1.6 }));

  // ── Door: frame, panels, knob, step ──
  look.door = function (g, x, y, z, o = {}) {
    const w = o.w ?? .6, h = o.h ?? .9, c = o.color || '#8b5a3c';
    const grp = new THREE.Group(); grp.position.set(x, y, z); g.add(grp);
    const wood = kit.surface('wood', c, [1, 1], { rough: .6 });
    kit.box(grp, w + .16, h + .1, .06, kit.surface('wood', o.frame || '#f6efe3', [1, 1]), 0, h / 2 + .02, -.01);
    kit.box(grp, w, h, .06, wood, 0, h / 2, .02);
    [[-.13, .6], [.13, .6], [-.13, .25], [.13, .25]].forEach(([px, py]) => kit.box(grp, w * .36, h * .28, .03, kit.surface('wood', kit.shade(c, .85), [1, 1]), px * w / .6, py * h / .9 * .9 + .05, .055, false));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(.035, 10, 8), kit.chrome('#e8c35a')); knob.position.set(w * .33, h * .5, .09); grp.add(knob);
    kit.box(grp, w + .3, .07, .28, kit.surface('stone', '#ddd6c8', [1, 1]), 0, -.02, .14);   // step
    if (o.lamp) { const l = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), o.lamp); l.position.set(w / 2 + .2, h * .85, .08); grp.add(l); }
    return grp;
  };

  // ── Trees ──
  function leafBlobs(blobs, seed, detail = 1) {
    const r = rng(seed), parts = blobs.map(([x, y, z, rad]) => {
      const g = new THREE.IcosahedronGeometry(rad, detail), p = g.attributes.position, n = g.attributes.normal, col = [];
      for (let i = 0; i < p.count; i++) {
        const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
        const k = 1 + .16 * wobble(nx + x * 3, ny + y * 3, nz + seed, 2.6);
        p.setXYZ(i, nx * rad * k + x, ny * rad * k * .92 + y, nz * rad * k + z);
        // soft shading: darker underneath and inside the crown, brighter on top
        const s = .52 + .48 * Math.min(1, Math.max(0, ny * .55 + .5)) + .06 * wobble(nx * 5, ny * 5, nz * 5, 4);
        col.push(s, s, s);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.deleteAttribute('normal'); g.deleteAttribute('uv');
      const w = mergeVertices(g); w.computeVertexNormals();   // weld the seams → smooth round shading
      return w;
    });
    void r;
    return mergeGeometries(parts);
  }
  function pineGeo() {
    const layers = [[.66, .95, .95], [.54, .85, 1.42], [.4, .75, 1.85], [.24, .55, 2.25]];
    const parts = layers.map(([rad, h, y], i) => {
      const g = new THREE.ConeGeometry(rad, h, 11, 2, false), p = g.attributes.position, col = [];
      for (let k = 0; k < p.count; k++) {
        const px = p.getX(k), py = p.getY(k), pz = p.getZ(k), edge = py < -h / 2 + .01;
        const a = Math.atan2(pz, px), j = edge ? 1 + .12 * Math.sin(a * 5 + i) : 1;
        p.setXYZ(k, px * j, py + y + (edge ? -.06 * Math.sin(a * 5 + i) : 0), pz * j);
        const s = edge ? .55 : .6 + .4 * ((py + h / 2) / h);
        col.push(s, s, s);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g.toNonIndexed();
    });
    const m = mergeGeometries(parts); m.computeVertexNormals();
    return m;
  }
  const trunk = new THREE.CylinderGeometry(.075, .13, 1, 7); trunk.translate(0, .5, 0);
  look.trees = {
    round: [
      leafBlobs([[0, 1.5, 0, .62], [-.34, 1.32, .14, .44], [.34, 1.38, -.1, .46], [.04, 1.92, .04, .42]], 11),
      leafBlobs([[0, 1.45, 0, .55], [.3, 1.62, .2, .42], [-.28, 1.62, -.18, .42], [0, 1.98, 0, .34], [.05, 1.25, -.3, .36]], 23),
      leafBlobs([[0, 1.7, 0, .5], [0, 1.25, 0, .5], [0, 2.1, 0, .32]], 37),
    ],
    pine: pineGeo(),
    trunk,
    leafMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, envMapIntensity: .35 }),
    barkMat: kit.surface('bark', '#7a5638', [1, 2], { bump: 1.5 }),
  };

  // ── Grass tuft: 6 thin blades (instance it, tint with instance colour) ──
  look.tuft = (() => {
    const r = rng(5), pos = [], col = [];
    for (let i = 0; i < 6; i++) {
      const a = r() * Math.PI * 2, d = r() * .09, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = .12 + r() * .14, w = .025 + r() * .015, lean = (r() - .5) * .12, lz = (r() - .5) * .12, ry = r() * Math.PI;
      const cx = Math.cos(ry) * w, cz = Math.sin(ry) * w;
      pos.push(x - cx, 0, z - cz, x + cx, 0, z + cz, x + lean, h, z + lz);
      col.push(.55, .55, .55, .55, .55, .55, 1.1, 1.1, 1.1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    // blades point mostly up: use an upward normal so they catch light like the ground
    const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .3, .95, n.getZ(i) * .3);
    return g;
  })();
  look.tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 });
  look.flower = (() => {
    const stem = new THREE.CylinderGeometry(.008, .01, .16, 4); stem.translate(0, .08, 0);
    const head = new THREE.IcosahedronGeometry(.045, 1); head.translate(0, .17, 0);
    const paint = (g, r, gr, b) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [r, gr, b][i % 3]), 3)); return g; };
    return mergeGeometries([paint(stem.toNonIndexed(), .25, .5, .2), paint(head.toNonIndexed(), 1, 1, 1)]);
  })();

  // ── Cloud: overlapping soft balls with a flatter bottom ──
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: .25 });
  look.cloudMat = cloudMat;
  look.cloud = function (seed = 1) {
    const r = rng(seed), blobs = [];
    const n = 5 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - .5;
      blobs.push([t * 4.2 + (r() - .5) * .6, (1 - Math.abs(t) * 1.6) * .9 + r() * .3, (r() - .5) * 1.2, .9 + (1 - Math.abs(t)) * .9 + r() * .3]);
    }
    const g = leafBlobs(blobs, seed * 7, 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * .35);   // flat-ish bottom
    const m = new THREE.Mesh(g, cloudMat);
    return m;
  };

  // ── Floating rock under the island ──
  look.rock = function (w, d, depth, seed = 3) {
    const R = 9, M = 72, pos = [], col = [], uv = [], idx = [];
    const top = new THREE.Color('#8a6a45'), mid = new THREE.Color('#8b7d6c'), low = new THREE.Color('#5f5a55'), c = new THREE.Color();
    for (let k = 0; k <= R; k++) {
      const t = k / R, y = -Math.pow(t, 1.15) * depth;
      const n = k === 0 ? 60 : Math.max(2.2, 7 - t * 6);          // squarish top → round bottom
      const shrink = k === 0 ? 1 : (1 - Math.pow(t, 1.5) * .93) * .98;
      for (let i = 0; i < M; i++) {
        const a = i / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        let x = (w / 2) * shrink * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n);
        let z = (d / 2) * shrink * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n);
        const j = k === 0 ? 1 : 1 + .09 * wobble(ca * 2, t * 4 + seed, sa * 2, 2.4) * Math.min(1, t * 3);
        x *= j; z *= j;
        const yy = y + (k === 0 ? 0 : .5 * wobble(ca * 3, t * 2, sa * 3, 3) * t);
        pos.push(x, yy, z);
        if (t < .12) c.copy(top); else c.copy(mid).lerp(low, Math.min(1, (t - .12) * 1.3));
        const v = .9 + .2 * wobble(ca * 6, t * 9, sa * 6, 3);
        col.push(c.r * v, c.g * v, c.b * v);
        uv.push(i / M * (w + d) / 2.2, yy / 2.2);
      }
    }
    pos.push(0, -depth * 1.08, 0); col.push(low.r * .8, low.g * .8, low.b * .8); uv.push(0, -depth / 2.2);
    for (let k = 0; k < R; k++) for (let i = 0; i < M; i++) {
      const a = k * M + i, b = k * M + (i + 1) % M, c2 = (k + 1) * M + i, d2 = (k + 1) * M + (i + 1) % M;
      idx.push(a, c2, b, b, c2, d2);
    }
    const tip = (R + 1) * M;
    for (let i = 0; i < M; i++) idx.push(R * M + i, tip, R * M + (i + 1) % M);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const tex = kit.tex('rock');
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, bumpMap: tex, bumpScale: 3, roughness: .95, envMapIntensity: .3 }));
    m.receiveShadow = true;
    return m;
  };
  look.islet = function (seed) {
    const r = rng(seed), g = new THREE.Group(), s = .8 + r() * .9;
    const rock = look.rock(2.2 * s, 1.8 * s, 2.2 * s, seed); g.add(rock);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .14, 20), kit.surface('noise', '#79b552', [2, 2], { bump: .6 }));
    cap.scale.set(1.1 * s, 1, .9 * s); cap.position.y = .02; g.add(cap);
    const tree = new THREE.Mesh(look.trees.round[Math.floor(r() * 3)], look.trees.leafMat); tree.scale.setScalar(.6 * s); tree.position.y = .05;
    const t2 = new THREE.Mesh(trunk, look.trees.barkMat); t2.scale.set(.6 * s, .9 * s, .6 * s); t2.position.y = .05;
    g.add(tree, t2);
    tree.material = look.trees.leafMat.clone(); tree.material.color.set(r() > .5 ? '#6aab45' : '#7cb84e');
    return g;
  };

  // ── Water: shiny, slightly see-through, ripples drift ──
  function rippleNormal() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), img = g.createImageData(S, S), hgt = new Float32Array(S * S), r = rng(9);
    const waves = Array.from({ length: 9 }, () => [Math.floor(1 + r() * 4), Math.floor(1 + r() * 4) * (r() > .5 ? 1 : -1), r() * 6]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let h = 0; waves.forEach(([a, b, p]) => { h += Math.sin((x * a + y * b) / S * Math.PI * 2 + p); });
      hgt[y * S + x] = h;
    }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = hgt[y * S + (x + 1) % S] - hgt[y * S + (x - 1 + S) % S], dy = hgt[((y + 1) % S) * S + x] - hgt[((y - 1 + S) % S) * S + x];
      const nx = -dx * 2, ny = -dy * 2, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * S + x) * 4;
      img.data[i] = (nx / l * .5 + .5) * 255; img.data[i + 1] = (ny / l * .5 + .5) * 255; img.data[i + 2] = (nz / l * .5 + .5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  let ripple;
  look.water = function (color = '#3f97bf', repeat = [3, 3], opacity = .88) {
    ripple = ripple || rippleNormal();
    const n = ripple.clone(); n.repeat.set(repeat[0], repeat[1]); n.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color, roughness: .05, metalness: .15, transparent: true, opacity, normalMap: n, normalScale: new THREE.Vector2(.35, .35), envMapIntensity: 1.4, depthWrite: false });
    animated.push(dt => { n.offset.x += dt * .02; n.offset.y += dt * .013; });
    return m;
  };
  look.fallMat = function () {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d'), r = rng(4);
    g.fillStyle = '#8fd6f5'; g.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${.25 + r() * .5})`; g.fillRect(r() * 64, r() * 128, 1 + r() * 3, 10 + r() * 40); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2);
    animated.push(dt => { t.offset.y += dt * 1.4; });
    return new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: .9, roughness: .15, emissive: '#5fb7e0', emissiveIntensity: .25 });
  };

  // ── Bake: merge the still parts of a group into one mesh per material (far fewer draw calls on phones) ──
  // keep = objects (and everything under them) that move or get swapped; direct = only the group's own children
  look.bake = function (root, keep = new Set(), direct = false) {
    root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), rel = new THREE.Matrix4();
    const groups = new Map(), victims = new Set();
    const consider = o => {
      if (!o.isMesh || o.isInstancedMesh || o === root) return;
      for (let a = o; a && a !== root; a = a.parent) if (keep.has(a)) return;
      const m = o.material;
      if (Array.isArray(m) || m.transparent || m.vertexColors || o.geometry.morphAttributes.position) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.clearGroups();
      g.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld));
      const e = groups.get(m) || { geos: [], cast: false };
      e.geos.push(g); e.cast = e.cast || o.castShadow; groups.set(m, e);
      victims.add(o);
    };
    if (direct) root.children.slice().forEach(consider); else root.traverse(consider);
    victims.forEach(o => {
      o.children.slice().forEach(c => { if (!victims.has(c)) root.attach(c); });   // keep anything that rides on a baked part
      o.parent.remove(o);
    });
    groups.forEach((e, m) => {
      const mesh = new THREE.Mesh(mergeGeometries(e.geos), m);
      mesh.castShadow = e.cast; mesh.receiveShadow = true; root.add(mesh);
    });
    return groups.size;
  };

  look.update = dt => animated.forEach(f => f(dt));
  return look;
}
