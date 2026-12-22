// What kind of machine the game runs on, for the speed reports (tools/perf-report.mjs). The graphics chip's name only
// where the browser tells it.
const LONGEST_NAME = 120;
// In this order: an Android browser also says Linux.
const SYSTEMS = [
  [/Mac OS X/, 'mac'],
  [/Windows/, 'windows'],
  [/Android/, 'android'],
  [/iPhone|iPad/, 'ios'],
  [/Linux/, 'linux'],
];

export function describeDevice(renderer) {
  const gl = renderer.getContext();
  return {
    gpu: graphicsChip(gl),
    cores: navigator.hardwareConcurrency || null,
    mem: navigator.deviceMemory || null,
    dpr: Number(devicePixelRatio.toFixed(2)),
    screen: [screen.width, screen.height],
    win: [innerWidth, innerHeight],
    timer: Boolean(gl.getExtension('EXT_disjoint_timer_query_webgl2')),
    browser: browserName(navigator.userAgent),
    os: systemName(navigator.userAgent),
  };
}

function graphicsChip(gl) {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const fullName = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
  return String(fullName || gl.getParameter(gl.RENDERER) || '').slice(0, LONGEST_NAME);
}

// Safari calls itself "Version".
function browserName(userAgent) {
  const found = userAgent.match(/(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/);
  return found ? found[0].replace('Version', 'Safari') : 'other';
}

function systemName(userAgent) {
  const found = SYSTEMS.find(([pattern]) => pattern.test(userAgent));
  return found ? found[1] : 'other';
}
