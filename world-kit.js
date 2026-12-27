/* =========================================================
   world-kit.js — shared 3D building blocks for Summer's World
   Used by index.html (the island) and every 3D activity page,
   so Summer, the colours, sounds and lighting look the same everywhere.

   How to use in a page:
     <script src="world-kit.js"></script>            (classic script — works from file:// too)
     <script type="module">
       import * as THREE from 'three';
       import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
       const kit = WorldKit(THREE, OrbitControls);
       const stage = kit.createStage({ canvas: document.getElementById('world') });
       ...
     </script>
   ========================================================= */
(function () {
  const SAVE_KEY = 'summerWorld.v1';

  // ── No accidental zoom. iPhone Safari ignores user-scalable=no, so a pinch or a double-tap on a
  //    button used to zoom the page in and leave it stuck there. Block pinch; if a zoom happens anyway
  //    (e.g. focusing an input), snap back to 1×. Double-tap zoom: touch-action: manipulation on everything (page rules like touch-action: none still win).
  (function noZoom() {
    const css = document.createElement('style');
    css.textContent = '* { touch-action: pan-x pan-y; }';   // pan only: no pinch zoom, no double-tap zoom
    (document.head || document.documentElement).prepend(css);
    const stop = e => e.preventDefault();
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, stop, { passive: false }));
    document.addEventListener('touchstart', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });
    const vv = window.visualViewport;
    if (!vv) return;
    let t = 0;
    const unzoom = () => {
      const meta = document.querySelector('meta[name=viewport]');
      if (!meta || vv.scale <= 1.02) return;
      // the new content must differ from the old one, or Safari ignores it (pages that already said maximum-scale=1 stayed zoomed)
      const keep = meta.content, flip = /minimum-scale/.test(keep) ? 'width=device-width, initial-scale=1, maximum-scale=1' : 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1';
      meta.content = flip;
      setTimeout(() => { meta.content = keep; if (vv.scale > 1.02) meta.content = flip; }, 400);
      scrollTo(0, 0);
    };
    vv.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(unzoom, 350); });
    document.addEventListener('touchend', e => { if (!e.touches.length && vv.scale > 1.02) { clearTimeout(t); t = setTimeout(unzoom, 150); } });
  })();

  window.WorldKit = function (THREE, OrbitControls) {
    const kit = { THREE };

    // ── Shared save data (same key as the island) ──
    kit.loadSave = function () {
      try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; }
    };
    kit.writeSave = function (patch) {
      const s = Object.assign(kit.loadSave(), patch);
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {}
      return s;
    };
    kit.soundOn = () => kit.loadSave().sound !== false;

    // Wire a 🔊/🔇 button to the shared sound setting
    kit.bindSoundButton = function (btn) {
      const show = () => { btn.textContent = kit.soundOn() ? '🔊' : '🔇'; };
      btn.addEventListener('click', () => { kit.writeSave({ sound: !kit.soundOn() }); show(); });
      show();
    };

    // ── Sound: Thai speech + small synth tones ──
    // kit.speak(th, en): Thai speech is switched off (the user asked, v3.7.2), so only the English line is spoken
    kit.speak = function (text, en) {
      if (!en || !kit.soundOn() || !('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(en);
      (window.SummerVoice ? SummerVoice.tune(u, 'en') : (u.lang = 'en-US', u.rate = 1));
      speechSynthesis.speak(u);
    };
    let audioCtx = null;
    kit.tones = function (freqs, gap = .09, type = 'triangle', vol = .22) {
      if (!kit.soundOn()) return;
      try {
        audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();   // v3.35 phones start the sound engine paused: wake it on the tap
        freqs.forEach((f, i) => {
          const o = audioCtx.createOscillator(), g = audioCtx.createGain();
          o.type = type; o.frequency.value = f;
          const t = audioCtx.currentTime + i * gap;
          g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02);
          g.gain.exponentialRampToValueAtTime(.0001, t + .3);
          o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + .35);
        });
      } catch (e) {}
    };
    kit.cheer = () => kit.tones([523, 659, 784, 1047]);
    // v3.35 the same clear "blip" for every choice on every select / dress-up screen (some were nearly silent)
    kit.pickSound = () => kit.tones([784, 1175], .05, 'triangle', .2);

    // ── v3.35 Show what changed: run fn (which rebuilds a model), then blink every mesh that is new or different ──
    // Works without knowing the model: before/after "fingerprints" of the meshes (shape, colour, place, size) are compared.
    const sig = m => {
      const g = m.geometry, mats = Array.isArray(m.material) ? m.material : [m.material];
      m.getWorldPosition(_v); m.getWorldScale(_s);
      return [g ? g.type + (g.parameters ? JSON.stringify(g.parameters) : '') + (g.attributes && g.attributes.position ? g.attributes.position.count : '') : '',
        mats.map(q => q && q.color ? q.color.getHexString() : '').join(','), _v.x.toFixed(2), _v.y.toFixed(2), _v.z.toFixed(2), _s.x.toFixed(2), _s.y.toFixed(2), _s.z.toFixed(2)].join('|');
    };
    const _v = new THREE.Vector3(), _s = new THREE.Vector3();
    const meshesOf = root => { const out = []; root.updateMatrixWorld(true); root.traverse(o => { if ((o.isMesh || o.isInstancedMesh) && o.visible && o.material) out.push(o); }); return out; };
    kit.flashChanges = function (fn, root) {
      root = root || kit.stageScene;
      if (!root) return fn();
      const before = new Map();
      meshesOf(root).forEach(m => { const k = sig(m); before.set(k, (before.get(k) || 0) + 1); });
      const r = fn();
      const changed = meshesOf(root).filter(m => { const k = sig(m), n = before.get(k) || 0; if (n) { before.set(k, n - 1); return false; } return true; });
      if (changed.length) kit.flash(changed);
      return r;
    };
    // blink meshes 3 times with a warm glow (their own materials are put back afterwards)
    kit.flash = function (meshes, ms = 1000) {
      window.__lastFlash = meshes.length;   // (test hook)
      const items = meshes.map(m => {
        const orig = m.material, list = (Array.isArray(orig) ? orig : [orig]).map(q => q.clone());
        m.material = Array.isArray(orig) ? list : list[0];
        return { m, orig, list, base: list.map(q => ({ e: q.emissive ? q.emissive.clone() : null, c: q.color ? q.color.clone() : null })) };
      });
      const t0 = performance.now(), glow = new THREE.Color('#fff1a8');
      const step = () => {
        const t = (performance.now() - t0) / ms;
        if (t >= 1) { items.forEach(it => { if (it.m.material === it.list[0] || it.m.material === it.list) it.m.material = it.orig; it.list.forEach(q => q.dispose()); }); return; }
        const k = Math.max(0, Math.sin(t * Math.PI * 6)) * (1 - t * .4);   // 3 blinks, fading a little
        items.forEach(it => it.list.forEach((q, i) => {
          const b = it.base[i];
          if (b.e) q.emissive.copy(b.e).lerp(glow, k * .85);
          else if (b.c) q.color.copy(b.c).lerp(glow, k * .7);
        }));
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    // blink a picture / element (the select screen's big preview) when it changes
    kit.blinkEl = function (el) {
      if (!el) return;
      if (!document.getElementById('kitBlinkCss')) { const st = document.createElement('style'); st.id = 'kitBlinkCss'; st.textContent = '@keyframes kitBlink { 0%,100% { filter: none; transform: scale(1); } 20%,60% { filter: brightness(1.6) drop-shadow(0 0 14px #ffe36a); transform: scale(1.06); } 40%,80% { filter: none; transform: scale(1); } } .kit-blink { animation: kitBlink .8s ease-out; }'; document.head.appendChild(st); }
      el.classList.remove('kit-blink'); void el.offsetWidth; el.classList.add('kit-blink');
    };

    // ── Voxel helpers: one shared cube geometry + cached materials ──
    const UNIT = new THREE.BoxGeometry(1, 1, 1);
    const matCache = {};
    kit.UNIT = UNIT;
    // Soft "painted plastic" look: lit by the sun + a sky reflection (scene.environment, set by createStage)
    kit.mat = color => matCache[color] || (matCache[color] = new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: 0, envMapIntensity: .55 }));
    // Glossy paint (cars, ships) and polished metal (chrome pipes, rims)
    kit.shiny = color => matCache['s' + color] || (matCache['s' + color] = new THREE.MeshStandardMaterial({ color, roughness: .32, metalness: .1, envMapIntensity: 1 }));
    kit.chrome = color => matCache['c' + color] || (matCache['c' + color] = new THREE.MeshStandardMaterial({ color, roughness: .22, metalness: .9, envMapIntensity: 1.3 }));
    // Soft-edged unit box for a box that will be scaled to w×h×d: the corners get a real round bevel of
    // radius r (in scaled units), so nothing looks like sharp toy blocks. Cached per size.
    const roundCache = {};
    kit.roundGeo = function (w, h, d, r) {
      const q = v => Math.max(.01, Math.round(Math.abs(v) * 50) / 50);
      w = q(w); h = q(h); d = q(d);
      if (r === undefined) r = Math.min(.07, Math.min(w, h, d) * .25);
      r = Math.min(r, Math.min(w, h, d) * .45);
      if (r < .004) return UNIT;
      const key = w + ',' + h + ',' + d + ',' + r.toFixed(3);
      if (roundCache[key]) return roundCache[key];
      const seg = Math.min(w, h, d) < .3 ? 1 : 2, N = seg * 2 + 1, dims = [w, h, d];   // small parts: one bevel step is plenty
      const g = new THREE.BoxGeometry(1, 1, 1, N, N, N), pos = g.attributes.position, nor = g.attributes.normal;
      const s = [0, 0, 0], o = [0, 0, 0];
      for (let i = 0; i < pos.count; i++) {
        let len = 0;
        for (let a = 0; a < 3; a++) {
          const H = dims[a] / 2, k = Math.round((pos.getComponent(i, a) + .5) * N);
          const v = k <= seg ? -H + r * k / seg : H - r * (N - k) / seg;
          const e = H - r, c = Math.max(-e, Math.min(e, v));
          o[a] = v - c; s[a] = c; len += o[a] * o[a];
        }
        len = Math.sqrt(len) || 1;
        for (let a = 0; a < 3; a++) { s[a] += o[a] / len * r; o[a] /= len; }
        pos.setXYZ(i, s[0] / w, s[1] / h, s[2] / d);
        // normals are stored for the unit box: the mesh scale's normal matrix turns them back into the true ones
        const nx = o[0] * w, ny = o[1] * h, nz = o[2] * d, nl = Math.hypot(nx, ny, nz) || 1;
        nor.setXYZ(i, nx / nl, ny / nl, nz / nl);
      }
      return (roundCache[key] = g);
    };
    // Sharp cube (for pages that want hard edges)
    kit.cube = function (parent, w, h, d, color, x, y, z, shadows = true) {
      const m = new THREE.Mesh(UNIT, typeof color === 'string' ? kit.mat(color) : color);
      m.scale.set(w, h, d); m.position.set(x, y, z);
      m.castShadow = shadows; m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // ── Surfaces drawn in code (no image files): light grey-ish pictures that get tinted by the material colour ──
    function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
    function mottle(g, W, H, r, n, lo, hi, size) {   // soft blotches for a hand-painted, worn look
      for (let i = 0; i < n; i++) {
        const x = r() * W, y = r() * H, rad = size * (.4 + r());
        const gr = g.createRadialGradient(x, y, 0, x, y, rad), v = lo + r() * (hi - lo);
        gr.addColorStop(0, grey(v, .22)); gr.addColorStop(1, grey(v, 0));
        g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
    function speckle(g, W, H, r, n, lo, hi, s = 1.5) {
      for (let i = 0; i < n; i++) { g.fillStyle = grey(lo + r() * (hi - lo), .35); g.fillRect(r() * W, r() * H, s, s); }
    }
    const PAINT = {
      plaster(g, W, H, r) { g.fillStyle = grey(236); g.fillRect(0, 0, W, H); mottle(g, W, H, r, 90, 200, 255, 40); speckle(g, W, H, r, 1600, 190, 255); },
      brick(g, W, H, r) {
        g.fillStyle = grey(210); g.fillRect(0, 0, W, H);
        const rows = 8, bh = H / rows, bw = W / 4;
        for (let j = 0; j < rows; j++) for (let i = -1; i < 5; i++) {
          const x = i * bw + (j % 2 ? bw / 2 : 0), v = 175 + r() * 70;
          g.fillStyle = grey(v); g.fillRect(x + 3, j * bh + 3, bw - 6, bh - 6);
          g.fillStyle = grey(255, .12); g.fillRect(x + 3, j * bh + 3, bw - 6, 4);
        }
        mottle(g, W, H, r, 40, 150, 255, 30); speckle(g, W, H, r, 1500, 120, 255);
      },
      wood(g, W, H, r) {   // vertical planks with grain
        const n = 4, pw = W / n;
        for (let i = 0; i < n; i++) {
          const v = 190 + r() * 50; g.fillStyle = grey(v); g.fillRect(i * pw, 0, pw, H);
          for (let k = 0; k < 14; k++) {
            g.strokeStyle = grey(v - 30 - r() * 40, .45); g.lineWidth = .8 + r() * 1.6; g.beginPath();
            const x0 = i * pw + r() * pw; g.moveTo(x0, 0);
            for (let y = 0; y <= H; y += 16) g.lineTo(x0 + Math.sin(y * .03 + k) * 3 + (r() - .5) * 2, y);
            g.stroke();
          }
          g.fillStyle = grey(70, .7); g.fillRect(i * pw, 0, 3, H);
          g.fillStyle = grey(255, .18); g.fillRect(i * pw + 3, 0, 3, H);
        }
      },
      floor(g, W, H, r) {  // floorboards (horizontal, staggered)
        const rows = 6, bh = H / rows;
        for (let j = 0; j < rows; j++) {
          let x = -r() * W / 2;
          while (x < W) {
            const len = W * (.35 + r() * .4), v = 185 + r() * 55;
            g.fillStyle = grey(v); g.fillRect(x, j * bh, len, bh);
            for (let k = 0; k < 6; k++) { g.strokeStyle = grey(v - 35, .35); g.lineWidth = 1; g.beginPath(); const y0 = j * bh + r() * bh; g.moveTo(x, y0); g.bezierCurveTo(x + len * .3, y0 + 3, x + len * .6, y0 - 3, x + len, y0 + 1); g.stroke(); }
            g.fillStyle = grey(60, .7); g.fillRect(x, j * bh, 2, bh);
            x += len;
          }
          g.fillStyle = grey(60, .75); g.fillRect(0, j * bh, W, 2);
        }
      },
      roof(g, W, H, r) {   // overlapping clay tiles, rows run across
        g.fillStyle = grey(150); g.fillRect(0, 0, W, H);
        const rows = 8, rh = H / rows, n = 8, tw = W / n;
        for (let j = 0; j < rows; j++) for (let i = -1; i <= n; i++) {
          const x = i * tw + (j % 2 ? tw / 2 : 0), y = j * rh, v = 185 + r() * 60;
          const gr = g.createLinearGradient(x, 0, x + tw, 0);
          gr.addColorStop(0, grey(v * .78)); gr.addColorStop(.45, grey(Math.min(255, v * 1.08))); gr.addColorStop(1, grey(v * .72));
          g.fillStyle = gr; g.beginPath(); g.moveTo(x + 1, y); g.lineTo(x + tw - 1, y); g.lineTo(x + tw - 1, y + rh * .8);
          g.quadraticCurveTo(x + tw / 2, y + rh * 1.15, x + 1, y + rh * .8); g.closePath(); g.fill();
          g.fillStyle = grey(40, .35); g.fillRect(x + 1, y + rh * .92, tw - 2, rh * .1);
        }
        speckle(g, W, H, r, 900, 100, 255);
      },
      shingle(g, W, H, r) {
        g.fillStyle = grey(120); g.fillRect(0, 0, W, H);
        const rows = 10, rh = H / rows;
        for (let j = 0; j < rows; j++) { let x = -r() * 30; while (x < W) { const w = 22 + r() * 26, v = 170 + r() * 70; g.fillStyle = grey(v); g.fillRect(x + 1, j * rh + 1, w - 2, rh - 2); g.fillStyle = grey(30, .3); g.fillRect(x + 1, j * rh + rh - 4, w - 2, 3); x += w; } }
        speckle(g, W, H, r, 1200, 90, 255);
      },
      stone(g, W, H, r) {  // square paving stones
        g.fillStyle = grey(150); g.fillRect(0, 0, W, H);
        const n = 4, s = W / n;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const v = 200 + r() * 50, x = i * s, y = j * s;
          g.fillStyle = grey(v); g.beginPath(); g.roundRect ? g.roundRect(x + 3, y + 3, s - 6, s - 6, 6) : g.rect(x + 3, y + 3, s - 6, s - 6); g.fill();
          g.fillStyle = grey(255, .15); g.fillRect(x + 5, y + 4, s - 10, 3);
        }
        mottle(g, W, H, r, 50, 150, 255, 26); speckle(g, W, H, r, 2000, 120, 255);
      },
      rock(g, W, H, r) {   // cliff face: rough layered rock
        g.fillStyle = grey(190); g.fillRect(0, 0, W, H);
        for (let j = 0; j < 7; j++) { const y = j * H / 7 + r() * 10; g.fillStyle = grey(150 + r() * 90, .55); g.fillRect(0, y, W, H / 7 * (.5 + r() * .6)); }
        for (let i = 0; i < 40; i++) {
          const x = r() * W, y = r() * H, w = 20 + r() * 60, h = 10 + r() * 26, v = 130 + r() * 110;
          g.fillStyle = grey(v, .5); g.beginPath(); g.ellipse(x, y, w / 2, h / 2, (r() - .5) * .4, 0, 7); g.fill();
          g.strokeStyle = grey(70, .35); g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y + 1, w / 2, h / 2, 0, .2, 2.9); g.stroke();
        }
        speckle(g, W, H, r, 2500, 80, 255, 2);
      },
      bark(g, W, H, r) {
        g.fillStyle = grey(160); g.fillRect(0, 0, W, H);
        for (let i = 0; i < 40; i++) { g.strokeStyle = grey(80 + r() * 140, .6); g.lineWidth = 2 + r() * 5; g.beginPath(); const x = r() * W; g.moveTo(x, 0); g.bezierCurveTo(x + 8, H / 3, x - 8, H * .66, x + (r() - .5) * 10, H); g.stroke(); }
      },
      metal(g, W, H, r) {
        g.fillStyle = grey(225); g.fillRect(0, 0, W, H);
        for (let i = 0; i < 160; i++) { g.fillStyle = grey(190 + r() * 65, .25); g.fillRect(0, r() * H, W, 1); }
      },
      fabric(g, W, H, r) {
        g.fillStyle = grey(238); g.fillRect(0, 0, W, H);
        for (let i = 0; i < W; i += 3) { g.fillStyle = grey(200 + r() * 40, .35); g.fillRect(i, 0, 1, H); g.fillRect(0, i, W, 1); }
      },
      grass(g, W, H, r) {
        g.fillStyle = grey(225); g.fillRect(0, 0, W, H); mottle(g, W, H, r, 70, 150, 255, 34);
        for (let i = 0; i < 2600; i++) { g.fillStyle = grey(r() > .5 ? 255 : 120 + r() * 60, .45); g.fillRect(r() * W, r() * H, 1.5, 3 + r() * 3); }
      },
      soil(g, W, H, r) { g.fillStyle = grey(205); g.fillRect(0, 0, W, H); mottle(g, W, H, r, 80, 140, 255, 26); speckle(g, W, H, r, 3000, 90, 255, 2.5); },
      noise(g, W, H, r) { g.fillStyle = grey(128); g.fillRect(0, 0, W, H); mottle(g, W, H, r, 120, 40, 230, 14); speckle(g, W, H, r, 5000, 0, 255, 2); },
    };
    const texCache = {};
    // kit.tex('wood', [2, 1]) → a tiling texture (shared picture, own repeat)
    kit.tex = function (kind, repeat = [1, 1]) {
      let base = texCache[kind];
      if (!base) {
        const c = document.createElement('canvas'); c.width = c.height = 256;
        PAINT[kind](c.getContext('2d'), 256, 256, rng(kind.length * 977 + kind.charCodeAt(0)));
        base = texCache[kind] = new THREE.CanvasTexture(c);
        base.colorSpace = THREE.SRGBColorSpace; base.wrapS = base.wrapT = THREE.RepeatWrapping; base.anisotropy = 4;
      }
      if (repeat[0] === 1 && repeat[1] === 1) return base;
      const t = base.clone(); t.repeat.set(repeat[0], repeat[1]); t.needsUpdate = true;
      return t;
    };
    // kit.surface('plaster', '#ffc58f', [2, 1]) → a tinted, slightly bumpy material (cached)
    kit.surface = function (kind, color = '#ffffff', repeat = [1, 1], o = {}) {
      const key = ['f', kind, color, repeat.join('x'), o.rough, o.metal, o.bump].join('|');
      if (matCache[key]) return matCache[key];
      const map = kit.tex(kind, repeat);
      return (matCache[key] = new THREE.MeshStandardMaterial({ color, map, bumpMap: map, bumpScale: o.bump ?? 1.2,
        roughness: o.rough ?? .82, metalness: o.metal ?? 0, envMapIntensity: .6 }));
    };
    // ── Detail without UVs: the picture is laid on from the sides and from above in world space (triplanar),
    //    so a big floor and a small box get the same grain size. mix = how strong (0 = plain colour).
    kit.detail = function (m, kind, scale = 1.2, mix = 1) {
      m.map = kit.tex(kind); m.userData.tri = { kind, scale, mix };
      m.onBeforeCompile = sh => {
        sh.uniforms.triScale = { value: 1 / scale }; sh.uniforms.triMix = { value: mix };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriPos;\nvarying vec3 vTriNrm;')
          .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
          mat4 triM = modelMatrix;
          #ifdef USE_INSTANCING
            triM = modelMatrix * instanceMatrix;
          #endif
          vTriPos = (triM * vec4(transformed, 1.0)).xyz; vTriNrm = mat3(triM) * objectNormal;`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float triScale;\nuniform float triMix;\nvarying vec3 vTriPos;\nvarying vec3 vTriNrm;')
          .replace('#include <map_fragment>', `#ifdef USE_MAP
            vec3 tw = pow(abs(normalize(vTriNrm)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
            vec4 triC = texture2D(map, vTriPos.zy * triScale) * tw.x + texture2D(map, vTriPos.xz * triScale) * tw.y + texture2D(map, vTriPos.xy * triScale) * tw.z;
            diffuseColor *= mix(vec4(1.0), triC, triMix);
          #endif`);
      };
      m.customProgramCacheKey = () => 'tri';
      m.needsUpdate = true;
      return m;
    };
    // ── Dress a scene: grass, soil and wood get real grain, everything else a soft painted grain.
    //    Small things are changed in place (so pages that recolour a material keep working); big ground
    //    slabs get their own copy with a ground picture. Safe to call again for things added later.
    const dressed = new WeakSet(), bigCopies = {}, hsl = {}, bb = new THREE.Box3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
    function kindOf(m, big) {
      if (m.metalness > .5) return ['metal', .7, .5];
      m.color.getHSL(hsl);
      const H = hsl.h * 360, S = hsl.s, L = hsl.l;
      if (H >= 65 && H <= 165 && S > .2 && L < .8) return big ? ['grass', 2.4, .9] : ['plaster', 1.3, .55];
      if (H >= 10 && H <= 40 && S > .25 && L < .5) return big ? ['soil', 2.6, .85] : ['wood', .9, .8];
      if (big && L > .55 && S < .5) return ['stone', 1.6, .55];
      return ['plaster', 1.4, .5];
    }
    kit.dress = function (scene) {
      scene.traverse(o => {
        if (!o.isMesh || dressed.has(o)) return;
        dressed.add(o);
        if (o.userData.isSummer) return;                        // Summer keeps his clean racing suit
        const m = o.material;
        if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.map || m.transparent || m.vertexColors || m.userData.noDress) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        bb.copy(o.geometry.boundingBox).getSize(v1).multiply(o.getWorldScale(v2));
        const big = Math.max(Math.abs(v1.x), Math.abs(v1.z)) > 4.5 && Math.abs(v1.y) < Math.max(Math.abs(v1.x), Math.abs(v1.z)) * .6;
        const [kind, scale, mix] = kindOf(m, big);
        if (big) {
          const key = m.uuid + kind;
          o.material = bigCopies[key] || (bigCopies[key] = kit.detail(m.clone(), kind, scale, mix));
        } else if (!m.userData.tri) kit.detail(m, kind, scale, mix);
      });
    };
    // ── Floating rock under a floor: squarish on top (w × d), rough and round underneath ──
    const wob = (x, y, z, f = 3) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.1 + 2.1) * Math.sin(z * f * .9 + .7)
      + .5 * Math.sin(x * f * 2.3 + 4) * Math.sin(y * f * 2.1 + 1) * Math.sin(z * f * 2.7 + 3);
    kit.rock = function (parent, w, d, x = 0, y = 0, z = 0, depth = Math.min(w, d) * .55, seed = 3) {
      const R = 9, M = 64, pos = [], col = [], uv = [], idx = [];
      const top = new THREE.Color('#8a6a45'), mid = new THREE.Color('#8b7d6c'), low = new THREE.Color('#5f5a55'), c = new THREE.Color();
      for (let k = 0; k <= R; k++) {
        const t = k / R, yy0 = -Math.pow(t, 1.15) * depth;
        const n = k === 0 ? 60 : Math.max(2.2, 7 - t * 6), shrink = k === 0 ? 1 : (1 - Math.pow(t, 1.5) * .93) * .98;
        for (let i = 0; i < M; i++) {
          const a = i / M * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          const j = k === 0 ? 1 : 1 + .09 * wob(ca * 2, t * 4 + seed, sa * 2, 2.4) * Math.min(1, t * 3);
          const px = (w / 2) * shrink * Math.sign(ca) * Math.pow(Math.abs(ca), 2 / n) * j, pz = (d / 2) * shrink * Math.sign(sa) * Math.pow(Math.abs(sa), 2 / n) * j;
          const py = yy0 + (k === 0 ? 0 : .5 * wob(ca * 3, t * 2, sa * 3, 3) * t);
          pos.push(px, py, pz);
          if (t < .12) c.copy(top); else c.copy(mid).lerp(low, Math.min(1, (t - .12) * 1.3));
          const v = .9 + .2 * wob(ca * 6, t * 9, sa * 6, 3);
          col.push(c.r * v, c.g * v, c.b * v);
          uv.push(i / M * (w + d) / 2.2, py / 2.2);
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
      m.position.set(x, y, z); m.receiveShadow = true;
      if (parent) parent.add(m);
      return m;
    };
    // ── A round leafy tree (kind 'round' | 'pine' | 'bush'); size 1 ≈ 3 units tall ──
    const leafGeo = [];
    function blobGeo(seed) {
      if (leafGeo[seed]) return leafGeo[seed];
      const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), k = 1 + .14 * wob(nx + seed, ny * 1.3, nz - seed, 2.6);
        p.setXYZ(i, nx * k, ny * k * .92, nz * k);
      }
      return (leafGeo[seed] = g);
    }
    kit.tree = function (parent, x, y, z, size = 1, color = '#5f9e3f', kind = 'round') {
      const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(size); parent.add(g);
      const leaf = new THREE.MeshStandardMaterial({ color, roughness: .9, envMapIntensity: .35 }); leaf.userData.noDress = true;
      const darker = new THREE.MeshStandardMaterial({ color: kit.shade(color, .78), roughness: .9, envMapIntensity: .3 }); darker.userData.noDress = true;
      const add = (geo, m, px, py, pz, sx, sy = sx, sz = sx) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.scale.set(sx, sy, sz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      if (kind !== 'bush') {
        const tr = new THREE.CylinderGeometry(.07, .13, 1, 8); tr.translate(0, .5, 0);
        add(tr, kit.surface('bark', '#7a5638', [1, 2], { bump: 1.5 }), 0, 0, 0, 1, kind === 'pine' ? .9 : 1.25, 1);
      }
      if (kind === 'pine') {
        [[.66, .95, .95], [.52, .85, 1.42], [.38, .75, 1.85], [.22, .55, 2.25]].forEach(([r, h, yy], i) => add(new THREE.ConeGeometry(r, h, 12), i % 2 ? leaf : darker, 0, yy, 0, 1));
      } else {
        const b0 = kind === 'bush' ? .45 : 1.45;
        [[0, b0, 0, .62, darker, 1], [-.33, b0 - .14, .14, .44, leaf, 2], [.34, b0 - .08, -.1, .46, leaf, 3], [.04, b0 + .42, .04, .42, leaf, 4]]
          .forEach(([px, py, pz, r, m, sd]) => add(blobGeo(sd), m, px, py, pz, r));
      }
      return g;
    };
    // A blurred sky picture that shiny things reflect (top colour, horizon colour, ground colour)
    kit.skyEnv = function (renderer, scene, top = '#8cc8ff', horizon = '#fff2dc', ground = '#7d6a55') {
      try {
        const sky = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 12), col = [], c = new THREE.Color(), pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i) / 10;
          if (y > 0) c.set(horizon).lerp(new THREE.Color(top), Math.min(1, y * 1.6)); else c.set(horizon).lerp(new THREE.Color(ground), Math.min(1, -y * 3));
          col.push(c.r, c.g, c.b);
        }
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        sky.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
        const sunBlob = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); sunBlob.position.set(5, 7, 4); sky.add(sunBlob);
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromScene(sky, .03).texture; pmrem.dispose();
      } catch (e) {}
    };
    kit.box = function (parent, w, h, d, color, x, y, z, shadows = true) {
      const m = new THREE.Mesh(kit.roundGeo(w, h, d), typeof color === 'string' ? kit.mat(color) : color);   // a colour or a material
      m.scale.set(w, h, d); m.position.set(x, y, z);
      m.castShadow = shadows; m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    kit.shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();

    // ── Canvas sprites (always face the camera) ──
    function roundRectPath(g, x, y, w, h, r) {
      g.beginPath();
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    }
    function spriteFromCanvas(c, height) {
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      s.scale.set(height * c.width / c.height, height, 1);
      s.renderOrder = 10;
      return s;
    }
    kit.labelSprite = function (text, height = .62, colors = {}) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      const font = '700 56px "Noto Sans Thai","Fredoka",sans-serif';
      g.font = font;
      const w = Math.ceil(g.measureText(text).width) + 56;
      c.width = w + 8; c.height = 96;
      g.font = font;
      g.fillStyle = 'rgba(0,0,0,.12)'; roundRectPath(g, 4, 12, w, 80, 40); g.fill();
      g.fillStyle = colors.bg || '#fff'; roundRectPath(g, 0, 4, w, 80, 40); g.fill();
      g.fillStyle = colors.fg || '#3b2a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, 46);
      return spriteFromCanvas(c, height);
    };
    kit.emojiSprite = function (emoji, ring, height = 1) {
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 128;
      if (ring) {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill();
        g.lineWidth = 8; g.strokeStyle = ring; g.stroke();
      }
      g.font = `${ring ? 64 : 100}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(emoji, 64, 70);
      return spriteFromCanvas(c, height);
    };

    // ── Summer: voxel boy in a yellow racing suit and helmet ──
    kit.makeSummer = function () {
      const box = kit.box;
      const Y = '#ffd23f', Ysh = '#e8b417', K = '#2b2118', S = '#ffd9bf';
      const g = new THREE.Group(), body = new THREE.Group();
      g.add(body);
      const limb = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); return p; };
      const legL = limb(-.1, .42), legR = limb(.1, .42);
      const soft = (m, r) => { const s = m.scale; m.geometry = kit.roundGeo(s.x, s.y, s.z, r); return m; };   // rounder than plain boxes
      [legL, legR].forEach(l => { soft(box(l, .15, .36, .17, Ysh, 0, -.18, 0), .06); soft(box(l, .18, .1, .25, K, 0, -.37, .03), .045); });
      soft(box(body, .44, .44, .3, Y, 0, .64, 0), .1);                 // racing suit
      box(body, .45, .07, .31, Ysh, 0, .45, 0);                        // belt
      box(body, .045, .44, .31, K, -.2, .64, 0, false);                // side stripes
      box(body, .045, .44, .31, K, .2, .64, 0, false);
      const num = document.createElement('canvas'); num.width = num.height = 64;
      const n = num.getContext('2d');
      n.fillStyle = '#fff'; n.beginPath(); n.arc(32, 32, 30, 0, 7); n.fill();
      n.fillStyle = '#e63946'; n.font = '900 46px Fredoka, sans-serif'; n.textAlign = 'center'; n.textBaseline = 'middle'; n.fillText('1', 32, 35);
      const numTex = new THREE.CanvasTexture(num); numTex.colorSpace = THREE.SRGBColorSpace;
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshLambertMaterial({ map: numTex, transparent: true }));
      badge.position.set(0, .68, .156); body.add(badge);
      const armL = limb(-.28, .8), armR = limb(.28, .8);
      [armL, armR].forEach(a => { soft(box(a, .13, .34, .15, Y, 0, -.15, 0), .055); soft(box(a, .15, .13, .17, K, 0, -.34, 0), .06); });
      // helmet with open face and flipped-up visor
      const head = new THREE.Group(); head.position.y = 1.12; body.add(head);
      soft(box(head, .6, .54, .56, Y, 0, 0, 0), .17);
      box(head, .62, .07, .58, Ysh, 0, -.25, 0);
      box(head, .13, .05, .58, K, 0, .28, 0, false);
      box(head, .13, .5, .05, K, 0, 0, -.29, false);
      soft(box(head, .42, .27, .04, S, 0, -.05, .29, false), .02);    // face
      const eyes = [-.09, .09].map(ex => box(head, .055, .07, .02, K, ex, -.02, .31, false));
      [-.16, .16].forEach(ex => box(head, .06, .035, .02, '#ff9aa8', ex, -.1, .31, false));
      box(head, .09, .025, .02, K, 0, -.13, .31, false);
      box(head, .54, .12, .09, '#34495e', 0, .15, .29, false);         // visor
      box(head, .15, .025, .02, '#ffffff', -.12, .17, .34, false);
      g.scale.setScalar(1.15);
      const own = new Map();   // his own copies of the colours, so dressing other things never changes his suit
      g.traverse(o => {
        o.userData.isSummer = true;
        if (o.isMesh && o.material.isMeshStandardMaterial) {
          if (!own.has(o.material)) { const c = o.material.clone(); c.userData.noDress = true; own.set(o.material, c); }
          o.material = own.get(o.material);
        }
      });
      return { g, body, head, legL, legR, armL, armR, eyes };
    };
    // Walk / idle / cheer animation — call every frame
    kit.poseSummer = function (s, time, mode = 'idle') {
      const walking = mode === 'walk';
      const swing = walking ? Math.sin(time * 12) * .7 : 0;
      s.body.position.y = walking ? Math.abs(Math.sin(time * 12)) * .06 : Math.sin(time * 2) * .015;
      s.legL.rotation.x = swing; s.legR.rotation.x = -swing;
      if (mode === 'cheer') {
        s.armL.rotation.z = -2.6 + Math.sin(time * 10) * .3; s.armR.rotation.z = 2.6 - Math.sin(time * 10) * .3;
        s.armL.rotation.x = s.armR.rotation.x = 0;
      } else {
        s.armL.rotation.z = s.armR.rotation.z = 0;
        s.armL.rotation.x = -swing * .8; s.armR.rotation.x = swing * .8;
      }
      const blink = time % 4 < .12 ? .15 : 1;
      s.eyes.forEach(e => { e.scale.y = .07 * blink; });
    };

    // ── Stage: renderer + camera + orbit controls + warm sunlight ──
    kit.createStage = function ({ canvas, fog = null, shadowSize = 26, dress = false }) {
      if (dress) document.body.classList.add('w-real');   // blue sky background (world-theme.css)
      const small = Math.min(innerWidth, innerHeight) < 700;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      // Film-like colour: bright parts roll off softly instead of clipping to flat white
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18;
      const scene = new THREE.Scene();
      kit.stageScene = scene;   // v3.35 for kit.flashChanges
      // A small blurred sky (blue top, warm horizon, ground below) that shiny things reflect
      kit.skyEnv(renderer, scene);
      if (fog) scene.fog = new THREE.Fog(fog, 55, 110);
      const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, .1, 500);
      const controls = new OrbitControls(camera, canvas);
      controls.enablePan = false;
      controls.enableDamping = true; controls.dampingFactor = .08;
      controls.rotateSpeed = .6;
      controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
      const hemi = new THREE.HemisphereLight(0xfff4d6, 0xc9a46a, 1.25);
      scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xffffff, 1.7);
      sun.position.set(18, 32, 14);
      sun.castShadow = true;
      sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
      Object.assign(sun.shadow.camera, { left: -shadowSize, right: shadowSize, top: shadowSize, bottom: -shadowSize, near: 1, far: 120 });
      sun.shadow.bias = -.0005; sun.shadow.normalBias = .03; sun.shadow.radius = 3;
      scene.add(sun, sun.target);
      function resize() {
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight;
        camera.fov = innerWidth < innerHeight ? 45 : 35;   // portrait phones see a bit wider
        camera.updateProjectionMatrix();
      }
      addEventListener('resize', resize);
      resize();
      const clock = new THREE.Clock();
      const stage = {
        renderer, scene, camera, controls, sun, hemi, small,
        // a page can swap this (e.g. for a glow / bloom pass)
        render: () => renderer.render(scene, camera),
        // fn(dt, time) runs every frame before rendering
        start(fn) {
          let frame = 0;
          renderer.setAnimationLoop(() => {
            const dt = Math.min(.05, clock.getDelta());
            fn(dt, clock.elapsedTime);
            if (dress && frame++ % 45 === 0) kit.dress(scene);   // also catches things added later
            controls.update();
            stage.render();
          });
        },
      };
      return stage;
    };

    // Smoothly move the camera + orbit target (e.g. when switching modes)
    kit.flyTo = function (stage, pos, target, ms = 900) {
      const p0 = stage.camera.position.clone(), t0 = stage.controls.target.clone(), start = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - start) / ms), e = k * k * (3 - 2 * k);
        stage.camera.position.lerpVectors(p0, pos, e);
        stage.controls.target.lerpVectors(t0, target, e);
        if (k < 1) requestAnimationFrame(step);
      };
      step();
    };

    // Project a 3D point to screen pixels
    const v3 = new THREE.Vector3();
    kit.toScreen = function (camera, x, y, z) {
      v3.set(x, y, z).project(camera);
      return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight };
    };

    // ── Effects ──
    // Confetti cubes: const fx = kit.createConfetti(scene); fx.burst(x,y,z); fx.update(dt) every frame
    kit.createConfetti = function (scene) {
      const bits = [];
      return {
        burst(x, y, z, colors = ['#ffd23f', '#ff8fbf', '#9fe8da', '#ffffff'], count = 18) {
          for (let i = 0; i < count; i++) {
            const m = kit.box(scene, .14, .14, .14, colors[i % colors.length], x, y, z, false);
            const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 2;
            bits.push({ m, vx: Math.cos(a) * sp, vy: 4 + Math.random() * 3, vz: Math.sin(a) * sp, life: 1.4 });
          }
        },
        update(dt) {
          for (let i = bits.length - 1; i >= 0; i--) {
            const b = bits[i];
            b.vy -= 12 * dt;
            b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
            b.m.rotation.x += dt * 6; b.life -= dt;
            if (b.life <= 0) { scene.remove(b.m); bits.splice(i, 1); }
          }
        },
      };
    };
    // Soft clouds and little floating rocks around the scene (the island's sky look)
    kit.createFloaters = function (scene, { count = 30, radius = 18, spread = 16, y0 = -4 } = {}) {
      const ball = new THREE.IcosahedronGeometry(1, 2), list = [];
      const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: .3 });
      const rockMat = new THREE.MeshStandardMaterial({ color: '#8b7b68', roughness: .95, flatShading: true });
      const grassMat = new THREE.MeshStandardMaterial({ color: '#79b552', roughness: .9 }), leafMat = new THREE.MeshStandardMaterial({ color: '#5f9e3f', roughness: .9 });
      [cloudMat, rockMat, grassMat, leafMat].forEach(m => { m.userData.noDress = true; });
      const n = Math.max(6, Math.round(count / 3));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, dist = radius + Math.random() * spread, m = new THREE.Group();
        if (i % 3) {
          for (let k = 0; k < 5; k++) {
            const b = new THREE.Mesh(ball, cloudMat), t = k / 4 - .5;
            b.position.set(t * 2.6, (1 - Math.abs(t) * 1.7) * .5, (Math.random() - .5) * .6); b.scale.set(.75 + (1 - Math.abs(t)) * .5, .6 + (1 - Math.abs(t)) * .4, .75); m.add(b);
          }
          m.scale.setScalar(.7 + Math.random() * .6);
        } else {
          const rock = new THREE.Mesh(new THREE.ConeGeometry(.9, 1.6, 7, 2), rockMat); rock.rotation.x = Math.PI; rock.position.y = -.8; m.add(rock);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .14, 14), grassMat); m.add(cap);
          const bush = new THREE.Mesh(ball, leafMat); bush.scale.set(.42, .5, .42); bush.position.set(.15, .5, 0); m.add(bush);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .4, 6), rockMat); trunk.position.set(.15, .2, 0); m.add(trunk);
          m.scale.setScalar(.5 + Math.random() * .4);
        }
        const far = i % 3 ? dist + 12 : dist;                     // clouds stay well behind the scene, rocks drift lower
        m.position.set(Math.cos(a) * far, i % 3 ? y0 + 10 + Math.random() * 12 : y0 + Math.random() * 9, Math.sin(a) * far);
        scene.add(m);
        list.push({ m, base: m.position.y, ph: Math.random() * 6, spin: .02 + Math.random() * .05 });
      }
      const group = { list, update(dt, time) {
        list.forEach(f => {
          f.m.position.y = f.base + Math.sin(time * .5 + f.ph) * .5;
          f.m.rotation.y += dt * f.spin;
        });
      }, setVisible(v) { list.forEach(f => { f.m.visible = v; }); } };
      return group;
    };
    // Star field (for space / moon scenes)
    kit.createStars = function (scene, count = 600, radius = 150) {
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const v = new THREE.Vector3().randomDirection().multiplyScalar(radius * (.6 + Math.random() * .4));
        pos.set([v.x, Math.abs(v.y) * .9 + 5, v.z], i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, transparent: true, opacity: 1, fog: false }));
      scene.add(pts);
      return pts;
    };

    // ── Page transitions ──
    // Fade to the island colour, then go (used by "กลับเกาะ" and building doors)
    kit.fadeTo = function (href, ms = 450) {
      let f = document.querySelector('.w-fade-out');
      if (!f) { f = document.createElement('div'); f.className = 'w-fade-out'; document.body.appendChild(f); }
      requestAnimationFrame(() => f.classList.add('on'));
      setTimeout(() => { location.href = href; }, ms);
    };
    // Make every link marked data-fade use the fade
    kit.bindFadeLinks = function () {
      document.querySelectorAll('a[data-fade]').forEach(a => a.addEventListener('click', e => {
        e.preventDefault(); kit.fadeTo(a.getAttribute('href'));
      }));
    };

    // ── Thai baht coins (used by thai_money.html + pay_money.html) ──
    // Colours follow the real coins: 1฿ silver (small), 2฿ gold, 5฿ silver (big), 10฿ gold centre + silver ring.
    kit.COINS = {
      1:  { th: 'เหรียญหนึ่งบาท', thai: '๑',  r: .55, face: '#d9dde3', rim: '#b7bec8', ink: '#5b6472', color: 'สีเงิน', size: 'เล็กที่สุด' },
      2:  { th: 'เหรียญสองบาท',  thai: '๒',  r: .6,  face: '#f2cf63', rim: '#d4a73a', ink: '#7a5a12', color: 'สีทอง',  size: 'เล็ก' },
      5:  { th: 'เหรียญห้าบาท',  thai: '๕',  r: .68, face: '#d9dde3', rim: '#a9b0bb', ink: '#5b6472', color: 'สีเงิน', size: 'ใหญ่' },
      10: { th: 'เหรียญสิบบาท',  thai: '๑๐', r: .75, face: '#f2cf63', rim: '#d9dde3', ink: '#7a5a12', color: 'สองสี ทองกับเงิน', size: 'ใหญ่ที่สุด' },
    };
    const coinTextures = {};
    function coinFace(value) {
      if (coinTextures[value]) return coinTextures[value];
      const C = kit.COINS[value], c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = C.rim; g.fillRect(0, 0, 256, 256);
      g.fillStyle = C.face; g.beginPath(); g.arc(128, 128, value === 10 ? 92 : 112, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.globalAlpha = .35; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.translate(128, 128); g.rotate(-Math.PI / 2); g.translate(-128, -128);   // the cylinder cap maps the canvas turned 90°
      g.font = `900 ${value === 10 ? 92 : 112}px "Noto Sans Thai", sans-serif`; g.fillText(C.thai, 128, 112);
      g.font = '700 40px Fredoka, sans-serif'; g.fillText(value + ' บาท', 128, 196);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
      return (coinTextures[value] = tex);
    }
    // Returns a coin lying flat (face up). Rotate .x by π/2 to stand it up facing +z.
    kit.makeCoin = function (value, scale = 1) {
      const C = kit.COINS[value], r = C.r * scale;
      const face = new THREE.MeshBasicMaterial({ map: coinFace(value) });   // unlit: the face stays shiny and readable
      const edge = new THREE.MeshLambertMaterial({ color: C.rim });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .12 * scale, 40), [edge, face, face]);
      m.castShadow = true;
      m.userData.coin = value;
      return m;
    };

    return kit;
  };
})();
