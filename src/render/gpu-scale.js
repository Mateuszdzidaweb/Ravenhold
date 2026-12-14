// Automatic resolution (14 Dec 2026, the user: "the laptop fans start spinning heavily"): the graphics chip's time per frame,
// read with WebGL timer queries on every fourth frame, decides how sharp the picture is drawn. Above the preset's target
// (`gfx.dyn.gpu` ms) the resolution steps down by a tenth, to at most `gfx.dyn.min` of the preset's own; well below it,
// back up. At most one step every 2.5 s, so the picture never pumps. A browser without timer queries keeps the full
// resolution. Measured in PERFORMANCE.md.
export function makeGpuScale(renderer) {
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), pending = [];
  let k = 1, ema = null, seen = 0, changedAt = 0, n = 0;
  const self = {
    log: null,   // the perf tools' list: every timed frame's ms goes in it while set (two timer queries can't nest)
    get k() { return k; },
    get ms() { return ema; },
    reset() { k = 1; ema = null; seen = 0; },
    // around the frame's draw: begin() returns the query to end(), or null on the frames it doesn't time
    begin() { if (!ext || pending.length > 4 || (n++ & 3)) return null; const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); return q; },
    end(q) { if (q) { gl.endQuery(ext.TIME_ELAPSED_EXT); pending.push(q); } },
    // read what's ready; true when the resolution should change (k is the share of the preset's resolution)
    poll(now, dyn) {
      if (!ext) return false;
      const lost = gl.getParameter(ext.GPU_DISJOINT_EXT);
      while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) { const q = pending.shift();
        if (!lost) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; ema = ema == null ? ms : ema * 0.85 + ms * 0.15; seen++; self.log?.push(ms); } gl.deleteQuery(q); }
      if (!dyn || seen < 12 || now - changedAt < 2500) return false;
      const next = ema > dyn.gpu * 1.15 ? Math.max(dyn.min, k - 0.1) : ema < dyn.gpu * 0.6 ? Math.min(1, k + 0.1) : k;
      if (Math.abs(next - k) < 0.01) return false;
      k = +next.toFixed(2); changedAt = now; seen = 0; ema = null; return true;
    },
  };
  return self;
}
