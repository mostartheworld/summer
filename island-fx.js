// island-fx.js — v3.28 "film look" for the island (only on the top GFX level, i.e. a fast iPad / computer):
//   1. GTAO ambient occlusion: soft contact shadows in corners, under eaves, round tree trunks and stair steps
//   2. Bloom: neon signs, lamps, windows and the sun's glint on the sea glow softly
//   3. Grade: a touch more colour + contrast and a soft vignette, like a film frame
// The sky is a CSS gradient behind a see-through canvas; post-processing needs an opaque frame, so while FX is on the
// same gradient is painted into a small texture and used as scene.background.
// islandFX(...) → { on, setOn(b), render(), setSize(w, h, pr), sky(top, bottom), night(k) }
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export function islandFX(THREE, { renderer, scene, camera, neon }) {
  const W = () => innerWidth, H = () => innerHeight;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });   // MSAA so edges stay smooth
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.output = GTAOPass.OUTPUT.Default;
  ao.blendIntensity = 1;
  ao.updateGtaoMaterial({ radius: .8, distanceExponent: 1.4, thickness: 1.2, scale: 1, samples: 12, distanceFallOff: 1 });
  ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), neon ? .45 : .25, .45, 1.1);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());   // ACES tone mapping + sRGB (the renderer's own settings)

  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, sat: { value: neon ? 1.1 : 1.08 }, con: { value: 1.05 }, vig: { value: .2 }, warm: { value: neon ? 0 : .02 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, con, vig, warm; varying vec2 vUv;
      void main() {
        vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
        float l = dot(c, vec3(.2126, .7152, .0722));
        c = mix(vec3(l), c, sat);
        c = (c - .5) * con + .5;
        c += vec3(warm, warm * .4, -warm);
        vec2 d = vUv - .5; c *= 1.0 - vig * smoothstep(.25, .75, length(d * vec2(1.25, 1.0)));
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
      }`,
  });
  composer.addPass(grade);

  // the CSS sky, painted into a texture for the opaque frame
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const cx = cv.getContext('2d');
  const skyTex = new THREE.CanvasTexture(cv); skyTex.colorSpace = THREE.SRGBColorSpace;
  let lastSky = '', frames = 0, sprites = [];
  const fx = {
    on: false,
    setOn(b) { fx.on = b; scene.background = b ? skyTex : null; },
    sky(top, bottom) {   // THREE.Color pair (same as the CSS radial gradient)
      const k = top.getHexString() + bottom.getHexString(); if (k === lastSky) return; lastSky = k;
      const g = cx.createRadialGradient(64, 45, 0, 64, 45, 100);
      g.addColorStop(0, '#' + top.getHexString()); g.addColorStop(1, '#' + bottom.getHexString());
      cx.fillStyle = g; cx.fillRect(0, 0, 128, 128); skyTex.needsUpdate = true;
    },
    night(k) { bloom.strength = (neon ? .45 : .25) + k * (neon ? .2 : .25); },
    setSize(pr) { composer.setPixelRatio(pr); composer.setSize(W(), H()); },
    // the name labels (sprites) skip the film passes — bloom would blur them into white blobs — and are drawn on top after
    render() {
      if (++frames % 90 === 1) { sprites = []; scene.traverse(o => { if (o.isSprite) { o.layers.enable(2); sprites.push(o); } }); }
      const shown = sprites.filter(o => o.visible); shown.forEach(o => { o.visible = false; });
      composer.render();
      shown.forEach(o => { o.visible = true; });
      if (!shown.length) return;
      const keepBg = scene.background, keepClear = renderer.autoClear, keepMask = camera.layers.mask;
      scene.background = null; renderer.autoClear = false; renderer.shadowMap.needsUpdate = false; camera.layers.set(2);
      renderer.setRenderTarget(null); renderer.render(scene, camera);
      camera.layers.mask = keepMask; renderer.autoClear = keepClear; scene.background = keepBg;
    },
    passes: { ao, bloom, grade },
  };
  return fx;
}
