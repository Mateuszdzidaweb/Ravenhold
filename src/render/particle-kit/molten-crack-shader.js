// Cracks with lava in them that flows, cools and leaves a dark scar. uAge goes from 0 to 1. uOpen is how much has
// opened: from the middle outwards, or along the length for a line (uLine 1), with a white-hot front. uHot 0: no lava.

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uAge, uTime, uOpen, uLine, uHot;
  varying vec2 vUv;

  float noise(vec2 p) {
    return sin(p.x * 1.7 + sin(p.y * 2.3 + uTime * 1.3)) * sin(p.y * 1.9 + sin(p.x * 1.4 - uTime * 1.1));
  }

  void main() {
    vec4 picture = texture2D(uMap, vUv);
    float line = picture.r, halo = picture.g, heart = picture.b;
    float along = uLine > 0.5 ? 1.0 - vUv.y : length(vUv - 0.5) * 2.0;
    if (along > uOpen) discard;
    float front = uOpen < 0.999 ? smoothstep(uOpen - 0.08, uOpen, along) : 0.0;

    vec2 place = uLine > 0.5 ? vec2(vUv.x * 2.0, vUv.y * 30.0) : (vUv - 0.5) * 18.0;
    float flow = 0.6 + 0.4 * noise(place + vec2(uTime * 0.8, -uTime * 0.6));
    float heat = clamp(1.0 - uAge * 1.35, 0.0, 1.0) * uHot;
    vec3 hot = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.55, 0.12), flow * heat);
    vec3 lava = hot * (1.25 * heat * flow + 0.2 * heat) + vec3(1.0, 0.75, 0.4) * front * 1.4;
    vec3 scar = vec3(0.05, 0.03, 0.02);

    vec3 color = mix(scar, lava, line * (0.35 + 0.65 * max(heat, front)));
    color += vec3(0.8, 0.22, 0.03) * halo * heat * 0.35;
    color += vec3(1.0, 0.4, 0.08) * heart * heat * heat * 0.9;
    float alpha = max(line, halo * 0.4) * (1.0 - smoothstep(0.75, 1.0, uAge));
    gl_FragColor = vec4(color, max(alpha, heart * heat * heat * 0.35));
  }`;

export const MOLTEN_CRACK_SHADER = { vertexShader: VERTEX_SHADER, fragmentShader: FRAGMENT_SHADER };
