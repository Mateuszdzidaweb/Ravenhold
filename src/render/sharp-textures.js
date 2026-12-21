// Sharper textures on demand: the ground's scans and the building kit's surfaces load at 1024 px, and their 2048 px
// files are swapped into the same texture objects when the graphics allow it (High, or Auto at its top level), and back
// when they don't. Each texture keeps its settings (wrap, repeat, colour space, flip); its GPU copy is freed and made
// again at the new size. About 60 MB more on the graphics card while sharp. Downloaded only when needed.
const list = []; // { tex, hi: url, lo: the 1024 px image, sharp: false }
let want = false;
let busy = null;

export function sharpable(tex, hiUrl) {
  list.push({ tex, hi: hiUrl, lo: null, sharp: false });
  if (want) setSharp(true);
}

const loadImage = url =>
  new Promise(res => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => res(image);
    image.onerror = () => res(null);
    image.src = url;
  });

const ready = t => t.image && (t.image.width || t.image.naturalWidth);

const swap = (e, img) => {
  e.tex.image = img;
  e.tex.dispose();
  e.tex.needsUpdate = true;
};

export function setSharp(on) {
  want = on;
  if (busy) return busy;
  busy = (async () => {
    await null; // (so `busy` is set before this can finish)
    for (const e of list) {
      if (want && !e.sharp && !e.failed && ready(e.tex)) {
        const im = await loadImage(e.hi);
        if (!im) {
          e.failed = true;
          continue;
        }
        if (!want) continue;
        e.lo = e.tex.image;
        swap(e, im);
        e.sharp = true;
      } else if (!want && e.sharp) {
        swap(e, e.lo);
        e.lo = null;
        e.sharp = false;
      }
    }
    // changed meanwhile
    busy = null;
    if (want ? list.some(e => !e.sharp && !e.failed && ready(e.tex)) : list.some(e => e.sharp)) {
      return setSharp(want);
    }
    // some 1024 px files still loading
    if (want && list.some(e => !e.sharp && !e.failed && !ready(e.tex))) {
      setTimeout(() => want && setSharp(true), 2000);
    }
  })();
  return busy;
}

export const sharpState = () => ({
  want,
  n: list.length,
  sharp: list.filter(e => e.sharp).length,
  failed: list.filter(e => e.failed).length,
  ready: list.filter(e => ready(e.tex)).length,
  busy: !!busy,
});
