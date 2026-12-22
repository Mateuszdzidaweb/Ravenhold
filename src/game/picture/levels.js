// The graphics levels. Settings offers High, Balanced, Battery saver and Auto; the others are steps Auto can use. What
// each costs is measured in PERFORMANCE.md.
//   fps: frames a second               calm30: 30 of them while things are calm (frame-pace.js)
//   px: the most pixels drawn; rpx: the same on a Retina screen (laptops ran hot, and it looks the same there)
//   pr: the most pixels drawn for each of the page's own, each way
//   dyn: automatic resolution (src/render/gpu-scale.js)
//   ao, aoLite, aa: soft shadows in corners, a lighter kind of them, and smooth edges (src/render/post.js)
//   sharp: the 2048 px ground and building textures (src/render/sharp-textures.js)
//   shadow: the size of the sun's shadow map, in pixels
// The limits on pixels matter: soft shadows and glow on a huge window run the graphics card out of memory, and the
// browser then takes the 3D view away.
export const LEVELS = {
  high: { fps: 60, px: 3.2e6, rpx: 2.3e6, pr: 1.5, ao: 1, aa: true, sharp: true, shadow: 2048, label: 'High' },
  high1k: { fps: 60, px: 3.2e6, rpx: 2.3e6, pr: 1.5, ao: 1, aa: true, shadow: 2048, label: 'High, lighter textures' },
  balanced: {
    fps: 60,
    px: 2.2e6,
    pr: 1.25,
    ao: 0.5,
    aoLite: true,
    aa: 'fx',
    calm30: true,
    dyn: { gpu: 7, min: 0.7 },
    shadow: 2048,
    label: 'Balanced',
  },
  low: {
    fps: 60,
    px: 1.6e6,
    pr: 1.0,
    ao: 0,
    aa: 'fx',
    calm30: true,
    dyn: { gpu: 7, min: 0.7 },
    shadow: 1024,
    label: 'Low',
  },
  battery: {
    fps: 30,
    px: 1.4e6,
    pr: 1.0,
    ao: 0,
    aa: false,
    dyn: { gpu: 6, min: 0.6 },
    shadow: 1024,
    label: 'Battery saver',
  },
  minimum: { fps: 30, px: 0.9e6, pr: 1.0, ao: 0, aa: false, dyn: { gpu: 6, min: 0.6 }, shadow: 512, label: 'Minimum' },
};

// The way down for Auto (src/render/auto-quality.js), best first.
export const AUTO_LADDER = ['high', 'high1k', 'balanced', 'low', 'battery', 'minimum'];
export const FIRST_AUTO_LEVEL = 'balanced';
export const CHOICES = ['high', 'balanced', 'battery'];
