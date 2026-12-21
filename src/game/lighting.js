// Light (split out of src/main.js): the day and night cycle from the server's clock, the sun's path and shadow, sky and
// fog colours per theme, indoors and in dungeons, the clock on the minimap. (The hero's night glow, a warm disc on the
// ground round them, was removed.)
import { DAY as DAYC, dayLight } from '../../shared/world.js';
import { THEME } from '../theme.js';
import * as THREE from 'three';
import { KIT_WET } from '../render/models.js';

// (not indented: multi-line template strings stay as they were)
export function createLighting(game) {
  // ------------------------------------------------------------------ lighting
  const C = h => new THREE.Color(h);
  const BLACK = new THREE.Color(0x000000);
  const DAY = Object.fromEntries(
    Object.entries(THEME.day).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]),
  );
  const NIGHT = Object.fromEntries(
    Object.entries(THEME.night).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]),
  );
  for (const k of ['sun', 'hemiS', 'hemiG', 'fog']) {
    DAY[k] = C(THEME.day[k]);
    NIGHT[k] = C(THEME.night[k]);
  }
  // the day/night cycle (Dark fantasy; DAY in shared/world.js): the server's clock comes with every snapshot; between
  // snapshots it runs on here. Other themes keep the N key's day/night switch.
  const CYCLE = !!THEME.dusk;
  const DUSK = CYCLE
    ? Object.fromEntries(Object.entries(THEME.dusk).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]))
    : DAY;
  if (CYCLE) {
    for (const k of ['sun', 'hemiS', 'hemiG', 'fog']) {
      DUSK[k] = C(THEME.dusk[k]);
    }
  }
  const dayNow = () => game.dayP + (performance.now() - game.dayAt) / 1000 / DAYC.len;
  const mixS = k => game.lerp(game.lerp(DAY[k], DUSK[k], game.dusk), NIGHT[k], game.night);
  const mixC = (out, k) => out.copy(DAY[k]).lerp(DUSK[k], game.dusk).lerp(NIGHT[k], game.night);
  // where the sun is: it rises in the east at 5, crosses high at noon and sets at 20. It moves a little every frame (it
  // used to step every ~2 s of play, which made shadows visibly jump); the shadow map is redrawn every other frame
  // anyway, so this costs nothing. At night the moon's fixed direction (SUN_NIGHT) takes over.
  let sunAtH = -1;
  function sunFor(h) {
    if (h === sunAtH) return;
    sunAtH = h;
    const f = THREE.MathUtils.clamp((h - 5) / 15, 0, 1);
    const az = (f - 0.5) * 1.7;
    const up = 0.5 + 0.65 * Math.sin(Math.PI * f);
    const cosine = Math.cos(az);
    const sine = Math.sin(az);
    game.sunOff
      .set(
        game.SUN_DAY.x * cosine - game.SUN_DAY.z * sine,
        game.SUN_DAY.y * up,
        game.SUN_DAY.x * sine + game.SUN_DAY.z * cosine,
      )
      .lerp(game.SUN_NIGHT, game.night);
  }
  // the time of day under the minimap: a sun or moon, the part of the day and the hour (redrawn once a second)
  const clockEl = CYCLE ? Object.assign(document.createElement('div'), { className: 'mm-time' }) : null;
  if (clockEl) (game.$('mapbox') || document.body).appendChild(clockEl);
  const SUN_SVG =
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>';
  const MOON_SVG =
    '<svg viewBox="0 0 24 24"><path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="currentColor"/></svg>';
  let clockT = 0;
  let clockKey = '';
  function updateClock(dt) {
    if (!clockEl || (clockT -= dt) > 0) return;
    clockT = 1;
    let part;
    if (game.night > 0.6) {
      part = 'Night';
    } else if (game.dusk > 0.25) {
      if (game.dayHour < 12) {
        part = 'Dawn';
      } else {
        part = 'Dusk';
      }
    } else {
      part = 'Day';
    }
    const hh = Math.floor(game.dayHour);
    const mm = Math.floor(((game.dayHour - hh) * 60) / 10) * 10;
    const key = part + hh + ':' + mm;
    if (key === clockKey) return;
    clockKey = key;
    clockEl.className = 'mm-time ' + part.toLowerCase();
    clockEl.innerHTML =
      (part === 'Night' ? MOON_SVG : SUN_SVG) +
      `<span>${part}</span><b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b>`;
  }
  function applyLighting(dt) {
    updateClock(dt);
    if (CYCLE) {
      const [h, n, d] = dayLight(dayNow());
      game.dayHour = h;
      game.night = n;
      game.dusk = d;
    } else {
      game.night = game.damp(game.night, game.nightT, 2.5, dt);
    }
    const inside = game.myZone !== 'town';
    const night = game.night;
    // dew on the buildings from dusk to dawn (src/render/models.js)
    KIT_WET.value = THEME.id === 'dark' ? Math.min(1, night + (game.dusk || 0) * 0.5) : 0;
    mixC(game.sun.color, 'sun');
    mixC(game.hemi.color, 'hemiS');
    mixC(game.hemi.groundColor, 'hemiG');
    game.sun.intensity = inside ? 0.0 : mixS('sunI');
    // the dungeons' light goes by their theme: 'cave' or 'ice' (shared/maps/dungeons.json)
    const dgz = game.DGN(game.myZone);
    const glacier = dgz?.theme === 'ice';
    // no sun in a cave: don't draw its shadow either (the switch recompiles shaders, hidden by the loading screen);
    // the glacier is open to the sky
    game.sun.castShadow = !dgz || glacier;
    game.hemi.intensity = inside ? 0.5 : mixS('hemiI');
    if (inside) {
      game.hemi.color.set(0xffd0a0);
      game.hemi.groundColor.set(0x2a1a10);
    }
    // the cave: a dim cold light from above; its torches, braziers and crystals do the rest (real lights,
    // cave-interior.js caveLights; was an even 2.0)
    if (dgz && !glacier) {
      game.hemi.color.set(0x8c96a8);
      game.hemi.groundColor.set(0x2a2018);
      game.hemi.intensity = 2.6;
    }
    // the glacier: a low warm winter sun and deep blue shadows on bright snow (was a cold white sun at 1.9 and a blue
    // sky light at 0.85, which washed the shadows out)
    if (glacier) {
      game.sun.intensity = 2.5;
      game.sun.color.set(0xffe2c2);
      game.hemi.color.set(0x7090c0);
      game.hemi.groundColor.set(0x182230);
      game.hemi.intensity = 0.5;
    }
    game.scene.environmentIntensity = dgz ? (glacier ? 0.2 : 0.15) : inside ? 0.06 : mixS('env');
    // the glacier: blue-grey haze
    mixC(game.fog.color, 'fog');
    if (inside) game.fog.color.set(glacier ? 0x4a6078 : 0x000000);
    game.scene.background = inside && !glacier ? BLACK : game.fog.color; // (one colour, not a new one every frame)
    document.body.classList.toggle('zone-bright', glacier); // white snow: chat lines get a dark backing (style.css)
    // the glacier: blue haze that deepens down the chasms
    game.fog.near = glacier ? 32 : THEME.fogRange[0];
    game.fog.far = glacier ? 88 : THEME.fogRange[1];
    game.renderer.toneMappingExposure = glacier ? 0.92 : dgz ? 1.55 : inside ? 1.4 : mixS('exp');
    for (const lamp of game.world.lamps) {
      lamp.light.intensity = game.lerp(lamp.day, lamp.night * (THEME.night.lampMul || 1), night);
    }
    for (const windowMat of game.world.windowMats) {
      windowMat.emissiveIntensity = game.lerp(0.0, 2.6, night);
    }
    // (Dark, the smoky glass shows no glow by day)
    game.world.lanternMat.emissiveIntensity = game.lerp(game.DARK ? 0.06 : 0.4, 5, night);
    game.post.grade.uniforms.uNight.value = inside ? 0.2 : night;
    game.post.grade.uniforms.uInterior.value = inside ? 1 : 0;
  }
  return { DAY, CYCLE, sunFor, applyLighting };
}
