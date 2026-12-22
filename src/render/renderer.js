// The three.js renderer: what draws on the game's canvas.
import * as THREE from 'three';
import { THEME } from '../theme.js';
import { hideGraphicsProblem, showGraphicsProblem } from '../ui/graphics-problem.js';

const NO_WEBGL = `<p>Ravenhold needs WebGL, and this browser won't provide it right now. Chrome switches it off after
  the graphics card has crashed a few times.</p>
  <ol><li>Quit the browser completely (<b>⌘Q</b> on a Mac) and open it again.</li>
  <li>If it still fails, check that <i>Settings → System → Use graphics acceleration when available</i> is on.</li></ol>`;
const LOST_WEBGL =
  "<p>The browser reset the game's graphics. Reload to carry on; your character is saved.</p>";

export function createRenderer(canvas) {
  const renderer = startWebGL(canvas);
  watchForLoss(canvas);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // src/game/picture/frame-pace.js says when: the sun's shadows are about a third of the graphics chip's work
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = THEME.day.exp;
  return renderer;
}

function startWebGL(canvas) {
  try {
    return new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (error) {
    showGraphicsProblem('3D graphics are turned off', NO_WEBGL);
    throw error;
  }
}

// The browser can take the graphics away in the middle of a game, usually when the graphics card runs out of memory.
function watchForLoss(canvas) {
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    showGraphicsProblem('The 3D view was reset', LOST_WEBGL);
  });
  canvas.addEventListener('webglcontextrestored', hideGraphicsProblem);
}
