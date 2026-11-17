// Light (split out of src/main.js 17 Nov 2026): the day and night cycle from the server's clock, the sun's path and
// shadow, sky and fog colours per theme, indoors and in dungeons, the clock on the minimap, the hero's night glow.
import { DAY as DAYC, dayLight } from '../../shared/world.js';
import { THEME } from '../theme.js';
import * as THREE from 'three';

export function createLighting(game) {   // (not indented: multi-line template strings stay as they were)
// ------------------------------------------------------------------ lighting
const C = h => new THREE.Color(h);
const DAY = Object.fromEntries(Object.entries(THEME.day).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]));
const NIGHT = Object.fromEntries(Object.entries(THEME.night).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]));
for (const k of ['sun', 'hemiS', 'hemiG', 'fog']) { DAY[k] = C(THEME.day[k]); NIGHT[k] = C(THEME.night[k]); }
// the day/night cycle (Dark fantasy; DAY in shared/world.js): the server's clock comes with every snapshot; between
// snapshots it runs on here. Other themes keep the N key's day/night switch.
const CYCLE = !!THEME.dusk;
const DUSK = CYCLE ? Object.fromEntries(Object.entries(THEME.dusk).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v])) : DAY;
if (CYCLE) for (const k of ['sun', 'hemiS', 'hemiG', 'fog']) DUSK[k] = C(THEME.dusk[k]);
const dayNow = () => game.dayP + (performance.now() - game.dayAt) / 1000 / DAYC.len;
const mixS = k => game.lerp(game.lerp(DAY[k], DUSK[k], game.dusk), NIGHT[k], game.night);
const mixC = (out, k) => out.copy(DAY[k]).lerp(DUSK[k], game.dusk).lerp(NIGHT[k], game.night);
// where the sun is: it rises in the east at 5, crosses high at noon and sets at 20; small steps (every ~2 s of play),
// so shadow edges don't crawl. At night the moon's fixed direction (SUN_NIGHT) takes over.
let sunAtH = -1;
function sunFor(h) {
  if (Math.abs(h - sunAtH) < 0.02) return; sunAtH = h;
  const f = THREE.MathUtils.clamp((h - 5) / 15, 0, 1), az = (f - 0.5) * 1.7, up = 0.5 + 0.65 * Math.sin(Math.PI * f), ca = Math.cos(az), sa = Math.sin(az);
  game.sunOff.set(game.SUN_DAY.x * ca - game.SUN_DAY.z * sa, game.SUN_DAY.y * up, game.SUN_DAY.x * sa + game.SUN_DAY.z * ca).lerp(game.SUN_NIGHT, game.night);
}
// the time of day under the minimap: a sun or moon, the part of the day and the hour (redrawn once a second)
const clockEl = CYCLE ? Object.assign(document.createElement('div'), { className: 'mm-time' }) : null;
if (clockEl) (game.$('mapbox') || document.body).appendChild(clockEl);
const SUN_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>';
const MOON_SVG = '<svg viewBox="0 0 24 24"><path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="currentColor"/></svg>';
let clockT = 0, clockKey = '';
function updateClock(dt) {
  if (!clockEl || (clockT -= dt) > 0) return; clockT = 1;
  const part = game.night > 0.6 ? 'Night' : game.dusk > 0.25 ? (game.dayHour < 12 ? 'Dawn' : 'Dusk') : 'Day', hh = Math.floor(game.dayHour), mm = Math.floor((game.dayHour - hh) * 60 / 10) * 10;
  const key = part + hh + ':' + mm; if (key === clockKey) return; clockKey = key;
  clockEl.className = 'mm-time ' + part.toLowerCase();
  clockEl.innerHTML = (part === 'Night' ? MOON_SVG : SUN_SVG) + `<span>${part}</span><b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b>`;
}
// at night, a soft pool of warm light on the ground round the hero, as if carrying a lantern (14 Nov 2026): one additive
// textured disc that follows them, no real light; it fades in with the night and stays off by day, indoors and in the cave
const heroGlow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,214,150,0.9)'); gr.addColorStop(0.35, 'rgba(255,180,110,0.45)'); gr.addColorStop(0.7, 'rgba(220,140,80,0.12)'); gr.addColorStop(1, 'rgba(200,120,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.y = 0.04; m.renderOrder = 2; m.visible = false; (game.scene.userData.noAO ||= []).push(m); game.scene.add(m); return m;
})();
function applyLighting(dt) {
  updateClock(dt);
  if (CYCLE) { const [h, n, d] = dayLight(dayNow()); game.dayHour = h; game.night = n; game.dusk = d; }
  else game.night = game.damp(game.night, game.nightT, 2.5, dt);
  const inside = game.myZone !== 'town', n = game.night;
  mixC(game.sun.color, 'sun'); mixC(game.hemi.color, 'hemiS'); mixC(game.hemi.groundColor, 'hemiG');
  game.sun.intensity = inside ? 0.0 : mixS('sunI');
  const dgz = game.DGN(game.myZone), glacier = dgz?.theme === 'ice';   // the dungeons' light goes by their theme: 'cave' or 'ice' (shared/maps/dungeons.json)
  game.sun.castShadow = !dgz || glacier;   // no sun in a cave: don't draw its shadow either (the switch recompiles shaders, hidden by the loading screen); the glacier is open to the sky
  game.hemi.intensity = inside ? 0.5 : mixS('hemiI');
  if (inside) { game.hemi.color.set(0xffd0a0); game.hemi.groundColor.set(0x2a1a10); }
  if (dgz && !glacier) { game.hemi.color.set(0xb0a898); game.hemi.groundColor.set(0x3a2e24); game.hemi.intensity = 2.0; }   // the cave: cold, even light from above (no light sources of its own)
  if (glacier) { game.sun.intensity = 1.9; game.sun.color.set(0xdce8ff); game.hemi.color.set(0x8aa8d0); game.hemi.groundColor.set(0x1c2838); game.hemi.intensity = 0.85; }   // the glacier: cold blue dusk, bright snow on dark rock
  game.scene.environmentIntensity = dgz ? 0.35 : inside ? 0.06 : mixS('env');
  mixC(game.fog.color, 'fog'); if (inside) game.fog.color.set(glacier ? 0x4a6078 : 0x000000);   // the glacier: blue-grey haze
  game.scene.background = inside && !glacier ? new THREE.Color(0x000000) : game.fog.color;
  document.body.classList.toggle('zone-bright', glacier);   // white snow: chat lines get a dark backing (style.css)
  game.fog.near = glacier ? 32 : THEME.fogRange[0]; game.fog.far = glacier ? 88 : THEME.fogRange[1];   // the glacier: blue haze that deepens down the chasms
  game.renderer.toneMappingExposure = glacier ? 0.92 : dgz ? 1.55 : inside ? 1.4 : mixS('exp');
  for (const l of game.world.lamps) l.light.intensity = game.lerp(l.day, l.night * (THEME.night.lampMul || 1), n);
  for (const m of game.world.windowMats) m.emissiveIntensity = game.lerp(0.0, 2.6, n);
  game.world.lanternMat.emissiveIntensity = game.lerp(0.4, 5, n);
  game.post.grade.uniforms.uNight.value = inside ? 0.2 : n; game.post.grade.uniforms.uInterior.value = inside ? 1 : 0;
  const hv = game.ents.get(game.myId), gl = !hv || inside ? 0 : n * (THEME.night.heroGlow || 0);
  heroGlow.visible = gl > 0.01; if (heroGlow.visible) { heroGlow.material.opacity = gl; heroGlow.position.x = hv.x; heroGlow.position.z = hv.z; }
}
return { DAY, CYCLE, sunFor, applyLighting };
}
