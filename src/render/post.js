// Post-processing: ground-truth AO, bloom on fire/lamps, filmic grade + vignette.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { THEME } from '../theme.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    tBloom1: { value: null },
    tBloom2: { value: null },
    uBloom: { value: 0 },
    uNight: { value: 0 },
    uInterior: { value: 0 },
    uTime: { value: 0 },
    uSat: { value: 1 },
    uCon: { value: 1 },
    uVig: { value: 0.35 },
    uWarm: { value: 1 },
    uTeal: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uSharp: { value: 0 },
  },
  vertexShader:
    'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse, tBloom1, tBloom2; uniform float uBloom, uNight, uInterior, uTime, uSat, uCon, uVig, uWarm, uTeal, uSharp; uniform vec2 uTexel; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (uSharp > 0.0) { // light unsharp mask: brings back detail the AO/bloom/AA passes soften. Clamped to the range of
        // the pixel and its four neighbours (14 Nov 2026): unclamped, a dark object against bright snow got a darker-than-
        // either rim, which the SMAA pass after this turned into a dotted dark fringe round every silhouette
        vec3 a = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb, b = texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb, d = texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb, e = texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
        vec3 lo = min(c, min(min(a, b), min(d, e))), hi = max(c, max(max(a, b), max(d, e)));
        c = clamp(c + (c - (a + b + d + e) * 0.25) * uSharp, lo, hi);
      }
      c += (texture2D(tBloom1, vUv).rgb + texture2D(tBloom2, vUv).rgb * 1.3) * uBloom;   // glow from BloomLite
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      // split-tone: warm highlights, cool (day) / blue (night) shadows
      vec3 shadowTint = mix(vec3(0.96,0.98,1.04) + vec3(-uTeal, uTeal*0.3, uTeal), vec3(0.85,0.92,1.2), uNight);
      vec3 highTint = mix(vec3(1.05,1.0,0.92) * vec3(uWarm, 1.0, 2.0 - uWarm), vec3(1.0,0.95,0.9), uNight);
      c *= mix(shadowTint, highTint, smoothstep(0.05, 0.6, l));
      c = mix(vec3(l), c, uSat * mix(1.0, 0.86, uNight));      // saturation
      c = max(vec3(0.0), (c - 0.18) * uCon * mix(1.0, 0.88, uNight) + 0.18);   // contrast around mid-grey (linear); softer at night, so the darks aren't crushed
      c += vec3(0.006, 0.009, 0.016) * uNight * (1.0 - uInterior);   // a faint blue lift in the deepest shadows: moonlit, not black
      vec2 d = vUv - 0.5; float v = smoothstep(0.85, 0.25, length(d * vec2(1.25, 1.0)));
      c *= mix(1.0, v, max(uVig, mix(uVig, 0.6, max(uNight * 0.4, uInterior))));   // night only deepens the vignette a little (it hid the screen's edges)
      c += (hash(vUv * 1000.0 + uTime) - 0.5) * 0.012;         // film grain, kills banding
      gl_FragColor = vec4(c, 1.0);
    }`,
};

// A light bloom: bright parts picked out at quarter resolution, blurred there and at eighth resolution, and added
// inside the grade pass. (three's UnrealBloomPass ran ~12 render passes plus a full-screen blend every frame and was
// the single most expensive thing in the frame on Apple GPUs.)
const QUAD_VS =
  'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';

class BloomLite extends Pass {
  constructor(strength, radius, threshold) {
    super();
    this.needsSwap = false;
    this.strength = strength;
    this.radius = radius;
    this.threshold = threshold;
    const rt = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.q1 = rt();
    this.q1b = rt();
    this.e1 = rt();
    this.e1b = rt();
    this.bright = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() }, uTh: { value: threshold } },
      vertexShader: QUAD_VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uTh; varying vec2 vUv;
        vec3 pick(vec2 o){ vec3 c = texture2D(tDiffuse, vUv + o * uTexel).rgb; float l = dot(c, vec3(0.2126,0.7152,0.0722)); return c * smoothstep(uTh, uTh + 0.35, l); }
        void main(){ gl_FragColor = vec4((pick(vec2(-1.0,-1.0)) + pick(vec2(1.0,-1.0)) + pick(vec2(-1.0,1.0)) + pick(vec2(1.0,1.0))) * 0.25, 1.0); }`,
    });
    this.down = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2() } },
      vertexShader: QUAD_VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uTexel; varying vec2 vUv;
        void main(){ gl_FragColor = vec4((texture2D(tDiffuse, vUv + vec2(-1.0,-1.0) * uTexel).rgb + texture2D(tDiffuse, vUv + vec2(1.0,-1.0) * uTexel).rgb + texture2D(tDiffuse, vUv + vec2(-1.0,1.0) * uTexel).rgb + texture2D(tDiffuse, vUv + vec2(1.0,1.0) * uTexel).rgb) * 0.25, 1.0); }`,
    });
    // 9-tap gaussian in 5 linear fetches
    this.blur = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2() } },
      vertexShader: QUAD_VS,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
        void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
          c += (texture2D(tDiffuse, vUv + uDir * 1.3846153).rgb + texture2D(tDiffuse, vUv - uDir * 1.3846153).rgb) * 0.3162162;
          c += (texture2D(tDiffuse, vUv + uDir * 3.2307692).rgb + texture2D(tDiffuse, vUv - uDir * 3.2307692).rgb) * 0.0702703;
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.quad = new FullScreenQuad();
  }

  setSize(w, h) {
    const q = d => [Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d))];
    this.q1.setSize(...q(4));
    this.q1b.setSize(...q(4));
    this.e1.setSize(...q(8));
    this.e1b.setSize(...q(8));
  }

  pass(renderer, mat, src, dst) {
    mat.uniforms.tDiffuse.value = src;
    this.quad.material = mat;
    renderer.setRenderTarget(dst);
    this.quad.render(renderer);
  }

  blurInto(renderer, rt, tmp) {
    const s = 1 + this.radius * 1.5;
    this.blur.uniforms.uDir.value.set(s / rt.width, 0);
    this.pass(renderer, this.blur, rt.texture, tmp);
    this.blur.uniforms.uDir.value.set(0, s / rt.height);
    this.pass(renderer, this.blur, tmp.texture, rt);
  }

  render(renderer, writeBuffer, readBuffer) {
    if (!this.q1.width || this.q1.width < 2) this.setSize(readBuffer.width, readBuffer.height);
    this.bright.uniforms.uTh.value = this.threshold;
    this.bright.uniforms.uTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height);
    this.pass(renderer, this.bright, readBuffer.texture, this.q1);
    this.blurInto(renderer, this.q1, this.q1b);
    this.down.uniforms.uTexel.value.set(0.5 / this.q1.width, 0.5 / this.q1.height);
    this.pass(renderer, this.down, this.q1.texture, this.e1);
    this.blurInto(renderer, this.e1, this.e1b);
  }
}

export function makePost(renderer, scene, camera) {
  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const gTAOPass = new GTAOPass(scene, camera, size.x, size.y);
  let aoReady = false; // whether there is shading from an earlier frame to lay on again (see halfRate)
  // ambient occlusion at half resolution: soft anyway, and the extra normal/depth render of the scene costs a quarter
  // as much
  {
    const set = gTAOPass.setSize.bind(gTAOPass);
    gTAOPass.setSize = (w, h) => {
      set(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
      aoReady = false; // a new size empties the kept shading, and laying that on draws a black picture
    };
  }
  gTAOPass.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 2.0, scale: 1.0, samples: 12 });
  gTAOPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  gTAOPass.blendIntensity = THEME.ao;
  // particles (THREE.Points) must not enter the AO normal/depth pass: the override material sets no
  // point size, so drivers rasterise them at arbitrary sizes and the AO smears into screen-wide lines
  const aoRender = gTAOPass.render.bind(gTAOPass);
  // every other frame (the Balanced graphics setting): the shading from the last frame is laid on again, without the
  // second draw of the scene (normals and depth) or the AO itself. It changes slowly, so a frame's lag doesn't show.
  let aoN = 0;
  gTAOPass.halfRate = false;
  gTAOPass.render = (renderer, writeBuffer, readBuffer, ...rest) => {
    if (gTAOPass.halfRate && aoReady && aoN++ & 1) {
      const out = gTAOPass.renderToScreen ? null : writeBuffer;
      gTAOPass.copyMaterial.uniforms.tDiffuse.value = readBuffer.texture;
      gTAOPass.copyMaterial.blending = THREE.NoBlending;
      gTAOPass.renderPass(renderer, gTAOPass.copyMaterial, out);
      gTAOPass.blendMaterial.uniforms.intensity.value = gTAOPass.blendIntensity;
      gTAOPass.blendMaterial.uniforms.tDiffuse.value = gTAOPass.pdRenderTarget.texture;
      gTAOPass.renderPass(renderer, gTAOPass.blendMaterial, out);
      return;
    }
    const hide = (scene.userData.noAO || []).filter(o => o.visible);
    hide.forEach(o => (o.visible = false));
    aoRender(renderer, writeBuffer, readBuffer, ...rest);
    hide.forEach(o => (o.visible = true));
    aoReady = true;
  };
  // three's GTAOPass also hides points and lines itself, by walking the whole scene twice a frame and remembering every
  // object's visibility in a Map (~8,600 objects in the wilds: about 0.4 ms a frame). The list above already covers the
  // particles; anything else of that sort is found by a walk every 60 frames instead
  {
    let list = [];
    let hid = [];
    let n = 0;
    gTAOPass.overrideVisibility = () => {
      if (n-- <= 0) {
        n = 60;
        list = [];
        scene.traverse(part => {
          if (part.isPoints || part.isLine) list.push(part);
        });
      }
      hid = list.filter(o => o.visible && o.parent);
      for (const o of hid) {
        o.visible = false;
      }
    };
    gTAOPass.restoreVisibility = () => {
      for (const o of hid) {
        o.visible = true;
      }
      hid = [];
    };
  }
  composer.addPass(gTAOPass);
  const bloom = new BloomLite(...THEME.bloom); // [strength, radius, threshold]
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  grade.uniforms.tBloom1.value = bloom.q1.texture;
  grade.uniforms.tBloom2.value = bloom.e1.texture;
  const gradeRender = grade.render.bind(grade);
  grade.render = (...a) => {
    grade.uniforms.uBloom.value = bloom.enabled ? bloom.strength : 0;
    return gradeRender(...a);
  };
  const g = THEME.grade;
  Object.assign(grade.uniforms, {});
  grade.uniforms.uSat.value = g.sat;
  grade.uniforms.uCon.value = g.contrast;
  grade.uniforms.uVig.value = g.vignette;
  grade.uniforms.uWarm.value = g.warm;
  grade.uniforms.uTeal.value = g.teal;
  grade.uniforms.uSharp.value = THEME.sharpen || 0;
  const pixelRatio = renderer.getPixelRatio();
  grade.uniforms.uTexel.value.set(1 / (size.x * pixelRatio), 1 / (size.y * pixelRatio));
  // edge anti-aliasing (the renderer's own MSAA is off because everything goes through the composer). After the output
  // pass, on the final tone-mapped sRGB picture SMAA is made for: before it, on linear high-range colour, it misjudged
  // dark edges against bright snow and left a dotted, jagged dark fringe round them
  composer.addPass(new OutputPass());
  let smaa = null;
  if (THEME.aa) {
    smaa = new SMAAPass(size.x * pixelRatio, size.y * pixelRatio);
    composer.addPass(smaa);
  }
  // Balanced's lighter edge smoothing: FXAA, one pass where SMAA takes three; a touch softer on fine lines
  let fxaa = null;
  if (THEME.aa) {
    fxaa = new ShaderPass(FXAAShader);
    fxaa.enabled = false;
    fxaa.uniforms.resolution.value.set(1 / (size.x * pixelRatio), 1 / (size.y * pixelRatio));
    composer.addPass(fxaa);
  }
  let aoLite = null;
  return {
    composer,
    ao: gTAOPass,
    bloom,
    grade,
    // the graphics setting (src/game/picture/levels.js): ambient occlusion every frame (1), every other (0.5) or off (0), and with
    // fewer samples (`aoLite`, 8 and 8 instead of 12 and 16); edge smoothing SMAA (true), FXAA ('fx') or off
    setQuality(q) {
      gTAOPass.enabled = q.ao > 0;
      gTAOPass.halfRate = q.ao > 0 && q.ao < 1;
      if (smaa) smaa.enabled = q.aa === true;
      if (fxaa) fxaa.enabled = q.aa === 'fx';
      const lite = !!q.aoLite;
      if (lite !== aoLite) {
        aoLite = lite;
        gTAOPass.updateGtaoMaterial({ samples: lite ? 8 : 12 });
        gTAOPass.updatePdMaterial({ samples: lite ? 8 : 16 });
      }
    },
    // the composer keeps its own pixel ratio, taken from the renderer once when it was made: without passing the new
    // one on, a window made bigger after loading (maximised, full screen on a big monitor) kept a canvas capped by the
    // preset but drew every pass at the old ratio of the new size (4200×2362 buffers for a 1977×1112 canvas on a 6K
    // screen, 16 ms a frame instead of 5.6), and a preset changed in play didn't change the passes' resolution
    setSize(w, h) {
      const pixelRatio = renderer.getPixelRatio();
      if (composer._pixelRatio !== pixelRatio) composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      grade.uniforms.uTexel.value.set(1 / (w * pixelRatio), 1 / (h * pixelRatio));
      fxaa?.uniforms.resolution.value.set(1 / (w * pixelRatio), 1 / (h * pixelRatio));
    },
    render() {
      composer.render();
    },
  };
}
