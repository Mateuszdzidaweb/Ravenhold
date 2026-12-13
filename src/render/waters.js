// The lakes, ponds and bogs outside the town (9 Dec 2026, the user: a lake, a pond, more interesting places on the map).
// Each is a town.json prop of type 'water' (kind lake / pond / bog): an ellipse with a wavering shore (waterRim, shared/world.js,
// which the walk grid uses too). The ground stays flat: the water is a sheet just above it, shallow and see-through at the shore,
// dark and opaque further in, over a band of wet mud (Poly Haven brown_mud_02) that fades into the grass. Reeds along the shores,
// lily pads on the lake and the pond, scum on the bog (in the water's shader).
// Cost: five draws for all of it (one mesh each: water, mud, reeds, lily pads, flowers), no new textures but the mud's,
// no lights, no shadows cast; the reeds' sway is in their vertex shader.
import * as THREE from 'three';
import { waterRim, inWater, streamPath } from '../../shared/world.js';

const PI = Math.PI;
// per kind: the colour at the shore and in the deep, the opacity there, how far in (m) it takes to get deep, the mud band's width (m)
const KIND = {
  lake: { edge: 0x4a4632, deep: 0x0c1f22, a0: 0.5, a1: 0.95, depth: 4.5, mud: 2.4, reeds: 1.0, lilies: 1.0 },
  pond: { edge: 0x4a4630, deep: 0x15251a, a0: 0.5, a1: 0.93, depth: 2.2, mud: 1.6, reeds: 1.3, lilies: 1.4 },
  bog: { edge: 0x34301a, deep: 0x080b06, a0: 0.65, a1: 0.97, depth: 2.0, mud: 2.2, reeds: 1.2, lilies: 0 },
  stream: { edge: 0x4a4632, deep: 0x16261f, a0: 0.45, a1: 0.86, mud: 1.3, reeds: 0.35 },   // (a ribbon along its course, its ripples flowing downstream)
};
// a stream's banks: [x, z, side normal x, z, half width, distance along] every half metre (shared/world.js streamPath)
function banks(p) { const S = streamPath(p); return S.map((a, i) => { const b = S[Math.min(S.length - 1, i + 1)], c = S[Math.max(0, i - 1)], dx = b[0] - c[0], dz = b[1] - c[1], l = Math.hypot(dx, dz) || 1;
  return [a[0], a[1], -dz / l, dx / l, a[3], a[2], dx / l, dz / l]; }); }

export function buildWaters({ props, T, uTime, onReedsAt = () => true }) {
  const W = props.filter(p => p.type === 'water'), WL = W.filter(p => !p.pts), WS = W.filter(p => p.pts);
  const group = new THREE.Group(); group.name = 'waters';
  if (!W.length) return { group, W };
  let s = 5813; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, rr = (a, b) => a + rnd() * (b - a);
  const rimPt = (p, a, f, out = 0) => { const r = waterRim(p, a) * f, ex = Math.cos(a) * p.w / 2, ez = Math.sin(a) * p.d / 2, L = Math.hypot(ex, ez);
    return [p.x + ex * r * (1 + out / L), p.z + ez * r * (1 + out / L)]; };
  const c0 = new THREE.Color(), c1 = new THREE.Color();

  // ---- the water: concentric rings from the shore in to the middle; colour and opacity per vertex (shallow to deep)
  { const N = 80, RINGS = [1, 0.97, 0.93, 0.87, 0.78, 0.66, 0.5, 0.3, 0];
    const pos = [], col = [], uv = [], bog = [], flow = [], idx = [];
    for (const p of WL) { const K = KIND[p.kind] || KIND.lake, base = pos.length / 3, half = Math.min(p.w, p.d) / 2; c0.set(K.edge); c1.set(K.deep);
      for (const f of RINGS) for (let i = 0; i < (f ? N : 1); i++) { const [x, z] = f ? rimPt(p, i / N * PI * 2, f) : [p.x, p.z];
        const d = Math.min(1, (1 - f) * half / K.depth), t = d * d * (3 - 2 * d), c = c0.clone().lerp(c1, t);
        pos.push(x, 0.05, z); uv.push(x, -z); bog.push(p.kind === 'bog' ? 1 : 0); flow.push(0, 0);
        col.push(c.r, c.g, c.b, f === 1 ? 0.0 : K.a0 + (K.a1 - K.a0) * Math.min(1, t * 1.6)); }
      for (let r = 0; r < RINGS.length - 1; r++) { const a = base + r * N, b = base + (r + 1) * N, last = r === RINGS.length - 2;
        for (let i = 0; i < N; i++) { const j = (i + 1) % N;
          if (last) idx.push(a + i, b, a + j); else idx.push(a + i, b + i, a + j, a + j, b + i, b + j); } } }
    // the streams: five strips across (clear at the banks, darkest in the middle), the flow's direction per vertex for the shader
    for (const p of WS) { const K = KIND.stream, B = banks(p), base = pos.length / 3, X = [-1, -0.72, 0, 0.72, 1]; c0.set(K.edge); c1.set(K.deep);
      for (const [x, z, nx, nz, h, , fx, fz] of B) for (const f of X) { const c = c0.clone().lerp(c1, 1 - Math.abs(f) * 0.8);
        const px = x + nx * h * f, pz = z + nz * h * f; pos.push(px, 0.05, pz); uv.push(px, -pz); bog.push(0); flow.push(fx, -fz);
        col.push(c.r, c.g, c.b, Math.abs(f) === 1 ? 0 : Math.abs(f) > 0.5 ? K.a0 : K.a1); }
      for (let i = 0; i < B.length - 1; i++) for (let k = 0; k < X.length - 1; k++) { const a = base + i * X.length + k, b = a + X.length; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aBog', new THREE.Float32BufferAttribute(bog, 1)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); g.setIndex(idx);
    const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.07, metalness: 0.1, normalMap: T.waterNormal ? Object.assign(T.waterNormal.clone(), { repeat: new THREE.Vector2(1, 1) }) : null,   // (a clone: the harbour's water sets the shared one's repeat; the picture on the graphics card is shared)
      normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: 0.5 });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = uTime;
      sh.vertexShader = 'attribute float aBog; attribute vec2 aFlow; varying float vBog; varying vec2 vFlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBog = aBog; vFlow = aFlow;');
      sh.fragmentShader = 'uniform float uTime; varying float vBog; varying vec2 vFlow; float vScum = 0.0;\n' + sh.fragmentShader
        // two layers of ripples drifting across each other (the harbour's normal map), in metres of the world (uv = x, -z)
        .replace('#include <normal_fragment_maps>', `
          vec2 wu = vNormalMapUv - vFlow * uTime * 0.55;   // (a stream: carried downstream)
          vec3 n1 = texture2D(normalMap, wu * 0.16 + vec2(uTime * 0.011, uTime * 0.007)).xyz * 2.0 - 1.0;
          vec3 n2 = texture2D(normalMap, wu * 0.093 - vec2(uTime * 0.008, -uTime * 0.01)).xyz * 2.0 - 1.0;
          vec3 mapN = vec3((n1.xy + n2.xy) * mix(1.0, 0.35, vBog), 1.0); mapN.xy *= normalScale;
          normal = normalize(tbn * mapN);`)
        // the bog: a slow, oily sheen in patches
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vBog > 0.5) { float sh = texture2D(normalMap, vNormalMapUv * 0.045 + uTime * 0.0015).r; diffuseColor.rgb += vec3(0.035, 0.05, 0.0) * smoothstep(0.5, 0.75, sh) * diffuseColor.a;
            // scum: still, ragged-edged patches of green-brown film (two scales of the ripple map as noise), thicker towards the banks
            float sc = texture2D(normalMap, vNormalMapUv * 0.07 + 0.31).r * 0.6 + texture2D(normalMap, vNormalMapUv * 0.23 + 0.7).g * 0.4;
            float cover = smoothstep(0.56, 0.62, sc + (1.0 - diffuseColor.a) * 0.25); vScum = cover;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.047, 0.018) * (0.8 + sc * 0.5), cover * 0.85); diffuseColor.a = mix(diffuseColor.a, 1.0, cover * 0.7); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.85, vScum);')
        ;
    };
    m.customProgramCacheKey = () => 'waters';
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 2; mesh.receiveShadow = true; group.add(mesh); }

  // ---- the mud: a band from under the water's edge out past the shore, wet and dark at the water, fading into the grass
  { const N = 80, pos = [], col = [], uv = [], idx = [];
    for (const p of WS) { const K = KIND.stream, B = banks(p), base = pos.length / 3, X = [[-1 - K.mud, 0, 1], [-1 - K.mud * 0.45, 0.8, 0.85], [-0.9, 1, 0.55], [0, 1, 0.5], [0.9, 1, 0.55], [1 + K.mud * 0.45, 0.8, 0.85], [1 + K.mud, 0, 1]];
      for (const [x, z, nx, nz, h, L] of B) for (const [f, a, br] of X) { const w = Math.abs(f) > 1 ? h + (Math.abs(f) - 1) * (0.75 + 0.4 * Math.sin(L * 0.7 + f)) : h * Math.abs(f), s = Math.sign(f);
        const px = x + nx * w * s, pz = z + nz * w * s; pos.push(px, 0.02, pz); uv.push(px / 2.6, -pz / 2.6); col.push(br, br, br, a); }
      for (let i = 0; i < B.length - 1; i++) for (let k = 0; k < X.length - 1; k++) { const a = base + i * X.length + k, b = a + X.length; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    for (const p of WL) { const K = KIND[p.kind] || KIND.lake, base = pos.length / 3;
      const BANDS = [[0.9, 0, 1, 0.5], [1, 0, 1, 0.55], [1, K.mud * 0.35, 1, 0.75], [1, K.mud * 0.7, 0.75, 0.92], [1, K.mud, 0, 1]];   // [rim share, metres out, alpha, brightness]
      for (const [f, out, a, br] of BANDS) for (let i = 0; i < N; i++) { const an = i / N * PI * 2, wob = out ? out * (0.75 + 0.45 * Math.sin(an * 7 + p.z) * Math.sin(an * 3 + p.x)) : 0, [x, z] = rimPt(p, an, f, wob);
        pos.push(x, 0.02, z); uv.push(x / 2.6, -z / 2.6); col.push(br, br, br, a); }
      for (let r = 0; r < BANDS.length - 1; r++) for (let i = 0; i < N; i++) { const a = base + r * N, b = a + N, j = (i + 1) % N; idx.push(a + i, a + j, b + i, a + j, b + j, b + i); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const n = new Float32Array(pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    const M = T.mudP;
    const m = new THREE.MeshStandardMaterial(M ? { map: M.map, normalMap: M.normal, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: M.arm, roughness: 0.8, aoMap: M.arm, aoMapIntensity: 0.6, color: 0xb8aa98 }
      : { color: 0x3e3226, roughness: 0.8 });
    Object.assign(m, { vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 1; mesh.receiveShadow = true; group.add(mesh); }

  // ---- reeds: clumps of blades, a few with bulrush heads, along the shores (in the shallows and just up the bank); swaying
  { const blade = (pos, col, x, z, h, lean, a, w) => { const b = pos.length / 3, cx = Math.cos(a), cz = Math.sin(a), tx = x + Math.cos(a + PI / 2) * lean, tz = z + Math.sin(a + PI / 2) * lean;
      pos.push(x - cx * w, 0, z - cz * w, x + cx * w, 0, z + cz * w, tx + cx * w * 0.15, h * 0.55, tz + cz * w * 0.15, tx - cx * w * 0.15, h * 0.55, tz - cz * w * 0.15, tx * 1.6 - x * 0.6, h, tz * 1.6 - z * 0.6);
      col.push(0.16, 0.15, 0.08, 0.16, 0.15, 0.08, 0.34, 0.36, 0.17, 0.34, 0.36, 0.17, 0.62, 0.56, 0.32);
      return [b, b + 1, b + 2, b, b + 2, b + 3, b + 3, b + 2, b + 4]; };
    const pos = [], col = [], idx = []; let q = 91; const qr = () => ((q = (q * 16807) % 2147483647) - 1) / 2147483646;
    for (let k = 0; k < 11; k++) { const a = qr() * PI * 2, d = qr() * 0.22; idx.push(...blade(pos, col, Math.cos(a) * d, Math.sin(a) * d, 0.75 + qr() * 0.75, (qr() - 0.3) * 0.28, qr() * PI, 0.022)); }
    const head = new THREE.CylinderGeometry(0.028, 0.028, 0.16, 6); head.translate(0, 0, 0);
    for (let k = 0; k < 3; k++) { const a = qr() * PI * 2, d = qr() * 0.12, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1.15 + qr() * 0.35;
      idx.push(...blade(pos, col, x, z, h, 0.02, qr() * PI, 0.008)); const b = pos.length / 3, P = head.attributes.position;
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + h * 0.82, P.getZ(i) + z); col.push(0.22, 0.13, 0.07); } for (const i of head.index.array) idx.push(b + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    { const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * 0.3, 0.9, nn.getZ(i) * 0.3); }   // (lit mostly from above, like the grass, so the blades don't flash dark as they turn)
    const spots = [];
    for (const p of WS) for (const [x, z, nx, nz, h, L] of banks(p)) { if (Math.sin(L * 0.31 + p.pts[0][1]) < 0.15 || rnd() > 0.55 * KIND.stream.reeds * 2) continue;
      const sd = rnd() < 0.5 ? -1 : 1, o = h + rr(-0.25, 0.6), X = x + nx * o * sd + rr(-0.2, 0.2), Z = z + nz * o * sd + rr(-0.2, 0.2); if (onReedsAt(X, Z)) spots.push([X, Z, rr(0.6, 1.0), false]); }
    for (const p of WL) { const K = KIND[p.kind] || KIND.lake, per = PI * (p.w + p.d) / 2, n = Math.round(per / 1.15 * K.reeds);
      for (let i = 0; i < n; i++) { const a = rnd() * PI * 2; if (Math.sin(a * 2.3 + p.x) < -0.55) continue;   // (gaps along the shore)
        const cl = 1 + Math.floor(rnd() * 3); for (let c = 0; c < cl; c++) { const [x, z] = rimPt(p, a + rr(-0.05, 0.05), rr(0.9, 1.03), rr(-0.3, 0.5));
          if (onReedsAt(x, z)) spots.push([x, z, rr(0.7, 1.15), p.kind === 'bog']); } } }
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
    m.onBeforeCompile = sh => { sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec2 o = instanceMatrix[3].xz; float k = position.y * position.y, w = sin(uTime * 1.3 + o.x * 0.35 + o.y * 0.22) + 0.35 * sin(uTime * 2.9 + o.x * 1.7);
          transformed.x += w * 0.05 * k; transformed.z += w * 0.03 * k; }`); };
    m.customProgramCacheKey = () => 'reeds';
    const mesh = new THREE.InstancedMesh(g, m, spots.length), o = new THREE.Object3D(), tint = new THREE.Color();
    spots.forEach(([x, z, sc, dry], i) => { o.position.set(x, 0, z); o.rotation.set(0, rnd() * PI * 2, 0); o.scale.set(sc, sc * rr(0.85, 1.15), sc); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, dry ? tint.setRGB(rr(0.85, 1.05), rr(0.72, 0.85), rr(0.5, 0.65)) : tint.setRGB(rr(0.85, 1.1), rr(0.9, 1.1), rr(0.85, 1.0))); });
    mesh.receiveShadow = true; group.add(mesh); }

  // ---- lily pads (a notch cut out of each), a few with a pale flower (the bog's scum is in the water's shader)
  { const PAD = new THREE.CircleGeometry(1, 11, 0.4, PI * 2 - 0.55); PAD.rotateX(-PI / 2);
    const pads = [], flowers = [];
    for (const p of WL) { const K = KIND[p.kind] || KIND.lake;
      if (K.lilies) for (let c = 0, nc = Math.round(p.w * p.d / 22 * K.lilies); c < nc; c++) { const a = rnd() * PI * 2, f = rr(0.35, 0.85), n = 3 + Math.floor(rnd() * 6);
        for (let i = 0; i < n; i++) { const [x0, z0] = rimPt(p, a, f), x = x0 + rr(-1.1, 1.1), z = z0 + rr(-1.1, 1.1); if (!inWater(p, x, z, -0.8)) continue;
          pads.push([x, z, rr(0.16, 0.34)]); if (rnd() < 0.13) flowers.push([x + rr(-0.05, 0.05), z + rr(-0.05, 0.05)]); } }
    }
    const o = new THREE.Object3D(), tint = new THREE.Color();
    const inst = (geo, mat, list, place) => { if (!list.length) return; const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((e, i) => { place(e, i, mesh); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }); mesh.receiveShadow = true; group.add(mesh); };
    inst(PAD, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), pads, ([x, z, sc], i, mesh) => {
      o.position.set(x, 0.065, z); o.rotation.set(0, rnd() * PI * 2, 0); o.scale.set(sc, 1, sc); mesh.setColorAt(i, tint.setRGB(rr(0.03, 0.05), rr(0.05, 0.075), rr(0.015, 0.03))); });
    const FLOWER = new THREE.ConeGeometry(0.07, 0.07, 6, 1, true); FLOWER.rotateX(PI); FLOWER.translate(0, 0.035, 0);
    inst(FLOWER, new THREE.MeshStandardMaterial({ color: 0x9a9284, roughness: 0.7, side: THREE.DoubleSide }), flowers, ([x, z]) => { o.position.set(x, 0.07, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
  }
  return { group, W };
}
