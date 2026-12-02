/* =========================================================
   space-look.js — a more realistic look for the flying games (Blaster, Space, Sky Ace)
   import { SpaceLook } from './space-look.js?v=…';  const look = SpaceLook(THREE, stage);
   · glow (bloom): anything made with look.glow(colour, power) shines; lasers, engines, fire
   · look.hull(colour) — painted metal with panel lines, rivets and vents (cached per colour)
   · look.metal(colour) — darker bare metal for engines and guns
   · look.backdrop({ colors, dist }) — a nebula sky with stars far behind; .setColors(), .scroll(dx)
   · look.asteroid(radius, colour) — a lumpy rock; look.rockMat(colour) for terrain
   · look.planet(radius, colour, kind) — banded / cratered / rocky planet with a soft halo
   · look.flame(colour) — additive jet flame material; look.glowSprite(colour, size)
   · look.boom(x, y, z, size, palette) — fireball, flash, sparks, debris and a shock ring
   · look.update(dt) — every frame (explosions); look.quality — 'high' | 'low' (low: no bloom)
   Options: { bloom, strength, threshold, env } — daylight pages (Sky Ace): env: false keeps the sky reflections, a higher threshold stops sunlit ground from glowing
   Everything is made in code (canvas textures), so nothing extra to download.
   ========================================================= */
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function SpaceLook(THREE, stage, { bloom = true, strength = .85, threshold = 1, env = true, envWarm = '#fff1e2', envCool = '#6fa8ff' } = {}) {
  const { renderer, scene, camera } = stage;
  const look = { quality: 'high' };
  const rand = (a, b) => a + Math.random() * (b - a);
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

  // ── Glow: bloom only picks up colours brighter than 1 (look.glow), so normal paint never smears ──
  let composer = null, bloomPass = null;
  if (bloom) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const s = stage.small ? .35 : .5;
      bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth * s, innerHeight * s), strength, .55, threshold);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      const size = () => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); bloomPass.resolution.set(innerWidth * s, innerHeight * s); };
      size(); addEventListener('resize', size);
      stage.render = () => composer.render();
    } catch (e) { composer = null; look.quality = 'low'; }
  } else look.quality = 'low';
  // if the phone is struggling (under ~35 fps for a while), drop the glow pass
  let slow = 0, frames = 0, acc = 0;
  look.watch = dt => {
    if (!composer) return; frames++; acc += dt;
    if (acc > 2) { const fps = frames / acc; slow = fps < 35 ? slow + 1 : 0; frames = 0; acc = 0; if (slow >= 3) { stage.render = () => renderer.render(scene, camera); composer = null; look.quality = 'low'; } }
  };
  look.glow = (color, power = 3) => { const m = new THREE.MeshBasicMaterial({ color }); m.color.multiplyScalar(power); return m; };

  // ── Space reflections: dark, with a warm sun on one side and cool light on the other (env: false keeps the page's own) ──
  if (env) try {
    const env = new THREE.Scene(); env.background = new THREE.Color('#05060c');
    const panel = (c, k, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 16, 12), new THREE.MeshBasicMaterial({ color: c })); m.material.color.multiplyScalar(k); m.position.set(x, y, z); env.add(m); };
    panel(envWarm, 6, 6, 5, 6, 2.2); panel(envCool, 3, -7, 2, -4, 3); panel('#ffffff', 2, 0, 9, 0, 1.5); panel('#ff7a3d', 1.4, 3, -6, -6, 3);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, .04).texture; pm.dispose();
  } catch (e) {}

  // ── Painted metal with panel lines ──
  const panelTex = (() => {
    const [c, x] = canvas(512);
    x.fillStyle = '#ececec'; x.fillRect(0, 0, 512, 512);
    // panels of slightly different brightness
    for (let i = 0; i < 40; i++) { const w = rand(60, 220), h = rand(50, 180), px = rand(0, 512), py = rand(0, 512), v = 228 + rand(-10, 10) | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(px, py, w, h); }
    x.strokeStyle = 'rgba(60,60,60,.3)'; x.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { const px = rand(0, 512) | 0, py = rand(0, 512) | 0, w = rand(60, 220) | 0, h = rand(40, 200) | 0; x.strokeRect(px + .5, py + .5, w, h); }
    // rivets
    x.fillStyle = 'rgba(90,90,90,.7)';
    for (let i = 0; i < 90; i++) { x.beginPath(); x.arc(rand(0, 512), rand(0, 512), 1.6, 0, 7); x.fill(); }
    // vents and dark strips
    for (let i = 0; i < 3; i++) { const px = rand(20, 440), py = rand(20, 440); x.fillStyle = '#6a6a6a'; x.fillRect(px, py, 60, 26); x.fillStyle = '#2a2a2a'; for (let k = 0; k < 5; k++) x.fillRect(px + 4, py + 3 + k * 5, 52, 2); }
    // wear
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${rand(.015, .045)})`; x.fillRect(rand(0, 512), rand(0, 512), rand(1, 6), rand(1, 3)); }
    const map = tex(c); map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const bump = tex(c, false); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    return { map, bump };
  })();
  const hulls = {};
  look.hull = (color, { metal = .3, rough = .38 } = {}) => hulls[color + metal + rough] || (hulls[color + metal + rough] = new THREE.MeshStandardMaterial({ color, map: panelTex.map, bumpMap: panelTex.bump, bumpScale: .8, metalness: metal, roughness: rough, envMapIntensity: 1 }));
  look.metal = (color = '#4a5060') => look.hull(color, { metal: .85, rough: .35 });

  // ── Soft round glow sprite and the jet flame ──
  const [gc, gx] = canvas(128);
  const g = gx.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.65)'); g.addColorStop(.6, 'rgba(255,255,255,.15)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  gx.fillStyle = g; gx.fillRect(0, 0, 128, 128);
  const glowTex = tex(gc);
  look.glowTex = glowTex;
  look.glowSprite = (color, size = 1, power = 2.5) => { const m = new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); m.color.multiplyScalar(power); const s = new THREE.Sprite(m); s.scale.setScalar(size); return s; };
  // flame: white-hot at the nozzle (uv.y = 1 at the cone base), fading to the colour, then nothing
  const [fc, fx2] = canvas(16, 128);
  const fg = fx2.createLinearGradient(0, 0, 0, 128); fg.addColorStop(0, 'rgba(255,255,255,0)'); fg.addColorStop(.45, 'rgba(255,255,255,.55)'); fg.addColorStop(1, 'rgba(255,255,255,1)');
  fx2.fillStyle = fg; fx2.fillRect(0, 0, 16, 128);
  const flameTex = tex(fc);
  look.flame = (color, power = 3) => { const m = new THREE.MeshBasicMaterial({ color, map: flameTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); m.color.multiplyScalar(power); return m; };

  // ── Rocks ──
  const rockTex = (() => {
    const [c, x] = canvas(256);
    x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) { const v = rand(60, 200) | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(rand(0, 256), rand(0, 256), rand(1, 4), rand(1, 4)); }
    for (let i = 0; i < 26; i++) { const px = rand(0, 256), py = rand(0, 256), r = rand(4, 22); const cg = x.createRadialGradient(px, py, 0, px, py, r); cg.addColorStop(0, 'rgba(30,30,30,.7)'); cg.addColorStop(.75, 'rgba(60,60,60,.3)'); cg.addColorStop(.9, 'rgba(220,220,220,.35)'); cg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = cg; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
    const map = tex(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; const bump = tex(c, false); bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    return { map, bump };
  })();
  const rocks = {};
  look.rockMat = (color = '#8d7f74') => rocks[color] || (rocks[color] = new THREE.MeshStandardMaterial({ color, map: rockTex.map, bumpMap: rockTex.bump, bumpScale: 2.5, roughness: .95, metalness: .05, flatShading: true }));
  const rockGeos = [];
  for (let k = 0; k < 5; k++) {
    const geo = new THREE.IcosahedronGeometry(1, 2), p = geo.attributes.position, v = new THREE.Vector3();
    const bumps = Array.from({ length: 6 }, () => [new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(-.28, .22)]);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); let r = 1 + rand(-.06, .06); bumps.forEach(([d, a]) => { r += a * Math.max(0, n.dot(d)) ** 3; }); v.copy(n.multiplyScalar(r)); p.setXYZ(i, v.x, v.y * .85, v.z); }
    geo.computeVertexNormals(); rockGeos.push(geo);
  }
  look.asteroid = (radius = 1, color) => { const m = new THREE.Mesh(rockGeos[(Math.random() * rockGeos.length) | 0], look.rockMat(color)); m.scale.setScalar(radius); m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6)); m.castShadow = true; return m; };

  // ── Planets: canvas surface + a soft halo ──
  look.planet = (radius, color, kind = 'bands') => {
    const [c, x] = canvas(512, 256), base = new THREE.Color(color);
    x.fillStyle = color; x.fillRect(0, 0, 512, 256);
    const tint = (k, a) => { const t = base.clone().multiplyScalar(k); return `rgba(${t.r * 255 | 0},${t.g * 255 | 0},${t.b * 255 | 0},${a})`; };
    if (kind === 'bands') for (let i = 0; i < 40; i++) { x.fillStyle = tint(rand(.6, 1.3), rand(.2, .6)); x.fillRect(0, rand(0, 256), 512, rand(3, 22)); }
    else for (let i = 0; i < 120; i++) { const px = rand(0, 512), py = rand(0, 256), r = rand(3, kind === 'craters' ? 26 : 50); x.fillStyle = tint(rand(.55, 1.25), rand(.15, .45)); x.beginPath(); x.ellipse(px, py, r * 1.6, r, 0, 0, 7); x.fill(); }
    if (kind === 'craters') for (let i = 0; i < 50; i++) { const px = rand(0, 512), py = rand(0, 256), r = rand(3, 14); x.strokeStyle = tint(1.35, .5); x.lineWidth = 2; x.beginPath(); x.arc(px, py, r, 0, 7); x.stroke(); }
    const grp = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), new THREE.MeshStandardMaterial({ map: tex(c), roughness: .9, metalness: 0 }));
    grp.add(ball);
    const halo = look.glowSprite(base.clone().lerp(new THREE.Color('#9fd0ff'), .5), radius * 2.9, .55); halo.renderOrder = -1; grp.add(halo);
    grp.userData.ball = ball;
    return grp;
  };

  // ── Nebula backdrop: a big wall of coloured gas and stars, far behind everything ──
  function nebulaCanvas(colors) {
    const W = 1024, H = 512, [c, x] = canvas(W, H);
    const bg = x.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#03040a'); bg.addColorStop(.5, '#070818'); bg.addColorStop(1, '#03040a');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    // clouds: many soft blobs, drawn twice so the picture wraps left ↔ right
    for (let i = 0; i < 130; i++) {
      const col = new THREE.Color(colors[i % colors.length]), px = rand(0, W), py = H * (.5 + (Math.random() + Math.random() - 1) * .42), r = rand(50, 220), a = rand(.07, .2);
      [px - W, px, px + W].forEach(cx => { const cg = x.createRadialGradient(cx, py, 0, cx, py, r); cg.addColorStop(0, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${a})`); cg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = cg; x.fillRect(cx - r, py - r, r * 2, r * 2); });
    }
    // dark dust lanes
    x.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 18; i++) { const px = rand(0, W), py = rand(H * .2, H * .8), r = rand(30, 90); [px - W, px, px + W].forEach(cx => { const cg = x.createRadialGradient(cx, py, 0, cx, py, r); cg.addColorStop(0, 'rgba(0,0,0,.35)'); cg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = cg; x.fillRect(cx - r, py - r, r * 2, r * 2); }); }
    // stars, a few with a glow
    for (let i = 0; i < 1400; i++) { const b = Math.random() ** 3; x.fillStyle = `rgba(255,255,255,${.25 + b * .75})`; x.fillRect(rand(0, W), rand(0, H), b > .6 ? 2 : 1, b > .6 ? 2 : 1); }
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { const px = rand(0, W), py = rand(0, H), r = rand(5, 14), cg = x.createRadialGradient(px, py, 0, px, py, r); cg.addColorStop(0, 'rgba(255,255,255,.95)'); cg.addColorStop(.2, 'rgba(200,220,255,.4)'); cg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = cg; x.fillRect(px - r, py - r, r * 2, r * 2); x.fillRect(px - r * 1.8, py - .5, r * 3.6, 1); x.fillRect(px - .5, py - r * 1.8, 1, r * 3.6); }
    x.globalCompositeOperation = 'source-over';
    return c;
  }
  look.backdrop = ({ colors = ['#6b2fd1', '#d13f8a', '#2f6bd1', '#ff8a3d'], dist = 90, height } = {}) => {
    const t = tex(nebulaCanvas(colors)); t.wrapS = THREE.RepeatWrapping;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, depthWrite: false, fog: false, toneMapped: false }));
    m.renderOrder = -10; scene.add(m);
    const fit = () => {
      const h = height || 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (dist + 20) * 1.15;
      m.scale.set(h * 2, h, 1);
    };
    fit();
    return {
      mesh: m,
      fit,
      // keep it centred on the camera, far behind (side view looks down −z)
      follow(cam = camera) { m.position.set(cam.position.x, cam.position.y, cam.position.z - dist - 20); },
      scroll(dx) { t.offset.x = (t.offset.x + dx) % 1; },
      setColors(cols) { const nt = tex(nebulaCanvas(cols)); nt.wrapS = THREE.RepeatWrapping; nt.offset.x = t.offset.x; m.material.map.dispose(); m.material.map = nt; m.material.needsUpdate = true; },
    };
  };

  // ── Explosions ──
  const live = [];
  const flash = new THREE.PointLight('#ffb070', 0, 14, 1.6); scene.add(flash);
  let flashT = 0;
  const debrisGeo = new THREE.IcosahedronGeometry(1, 0), ringGeo = new THREE.RingGeometry(.93, 1, 64);
  look.boom = (x, y, z = 0, size = 1, palette = ['#ffb347', '#ff6a2e', '#ff3b2e'], { debris = '#6a5a50', ring = true } = {}) => {
    const add = (obj, life, upd) => { scene.add(obj); live.push({ obj, life, t: 0, upd }); };
    // white-hot flash
    const f = look.glowSprite('#fff2d0', size * 3.2, 4); f.position.set(x, y, z + .2);
    add(f, .25, (o, k) => { o.material.opacity = 1 - k; o.scale.setScalar(size * (3.2 + k * 2)); });
    // fireballs
    for (let i = 0; i < 7; i++) {
      const s = look.glowSprite(palette[i % palette.length], size * rand(.9, 1.7), 2.4), v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-.3, .3)).multiplyScalar(size * rand(.6, 1.8));
      s.position.set(x, y, z + .1); const s0 = s.scale.x;
      add(s, rand(.45, .8), (o, k, dt) => { o.position.addScaledVector(v, dt); v.multiplyScalar(.93); o.scale.setScalar(s0 * (1 + k * 1.4)); o.material.opacity = (1 - k) ** 1.5; o.material.color.lerp(new THREE.Color('#401008'), dt * 2.5); });
    }
    // sparks
    for (let i = 0; i < 16; i++) {
      const s = look.glowSprite(Math.random() < .5 ? '#ffe9a0' : palette[0], size * .22, 4), a = rand(0, Math.PI * 2), sp = size * rand(4, 9), v = new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp, rand(-1, 1));
      s.position.set(x, y, z + .2);
      add(s, rand(.35, .7), (o, k, dt) => { o.position.addScaledVector(v, dt); v.multiplyScalar(.9); o.material.opacity = 1 - k; });
    }
    // debris chunks
    if (debris) for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(debrisGeo, look.rockMat(debris)); m.scale.setScalar(size * rand(.08, .2)); m.position.set(x, y, z);
      const v = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-.5, .5)).normalize().multiplyScalar(size * rand(2, 5)), r = new THREE.Vector3(rand(-8, 8), rand(-8, 8), 0), s0 = m.scale.x;
      add(m, rand(.7, 1.1), (o, k, dt) => { o.position.addScaledVector(v, dt); o.rotation.x += r.x * dt; o.rotation.y += r.y * dt; o.scale.setScalar(s0 * (1 - k)); });
    }
    // shock ring
    if (ring) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff9a4a').multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y, z); add(m, .45, (o, k) => { o.scale.setScalar(size * (.3 + k * 2.6)); o.material.opacity = (1 - k) * .55; }); }
    flash.position.set(x, y, z + 1.5); flash.intensity = 25 * size; flashT = .2;
  };
  look.update = dt => {
    for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; const k = Math.min(1, e.t / e.life); e.upd(e.obj, k, dt); if (k >= 1) { scene.remove(e.obj); if (e.obj.isSprite) e.obj.material.dispose(); else if (e.obj.material && e.obj.material.transparent && !e.obj.material.map) e.obj.material.dispose(); live.splice(i, 1); } }
    if (flashT > 0) { flashT -= dt; flash.intensity = Math.max(0, flash.intensity * (flashT > 0 ? .8 : 0)); }
    look.watch(dt);
  };
  return look;
}
