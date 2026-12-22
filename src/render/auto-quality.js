// Auto graphics. Every drawn frame is timed against the frame rate it was meant to make (60, or 30 where the preset
// allows it); every 4 s of play the window is judged:
//  - too slow: under 85 % of the target speed, or more than 20 % of the frames a refresh late, twice running (8 s) ->
//    one level down the ladder (src/game/picture/levels.js: sharper textures, effects, resolution, shadows, then 30 fps).
//    While the automatic resolution (gpu-scale.js) still has room to draw smaller, it gets two more windows first.
//  - comfortable: at the target, under 3 % late, for 30 s, with the graphics chip under 55 % of the frame's time (when
//    the browser can time it) and the game's own code under half -> one level up.
//  - a level that had to be left again within a minute of reaching it is blocked for 2 minutes, then 4, 8 ... 30, so
//    a device on the edge doesn't swing up and down.
// Not counted: the window out of focus or hidden, the loading screen, the first 3 s in a new place, and single frames
// over half a second (a shader compiling, a model arriving), which are reported as hitches instead.
// The level reached is kept in this browser (rh-gfx-auto), so the next visit starts there.
// Every minute a summary goes to the server (`report`), for tools/perf-report.mjs. No allocations per frame.
// fps: each level's frame rate (room to spare is judged against the next level's)
export function makeAutoQuality({ ladder, fps = [], start = 0, onChange, report }) {
  let i = Math.max(0, Math.min(ladder.length - 1, start));
  const W = { tgt: 0, act: 0, n: 0, late: 0, cpu: 0 }; // the window being measured
  const R = {
    tgt: 0,
    act: 0,
    n: 0,
    late: 0,
    cpu: 0,
    gpu: 0,
    gpuN: 0,
    hitch: 0,
    hist: new Uint16Array(101),
    t0: 0,
    lvlTime: new Float32Array(ladder.length),
  };
  let badRun = 0;
  let goodFor = 0;
  let changedAt = 0;
  let upAt = -1e9;
  let upTo = -1;
  let lastReport = 0;
  let events = [];
  const blockedUntil = new Float64Array(ladder.length);
  const backoff = new Float64Array(ladder.length).fill(120000);
  const set = (j, why, now) => {
    if (j === i || j < 0 || j >= ladder.length) return;
    const from = i;
    i = j;
    changedAt = now;
    badRun = 0;
    goodFor = 0;
    if (j < from) {
      upAt = now;
      upTo = j;
    } else if (upTo === from && now - upAt < 60000) {
      // couldn't hold the level it climbed to
      blockedUntil[from] = now + backoff[from];
      backoff[from] = Math.min(backoff[from] * 2, 1800000);
    }
    if (events.length < 20) {
      events.push({ s: Math.round(now / 1000), from: ladder[from], to: ladder[j], why });
    }
    onChange(ladder[j], ladder[from], why);
  };
  return {
    get level() {
      return ladder[i];
    },
    // one drawn frame: ms since the last drawn one, the frame rate it was meant to make, the game's own ms on it,
    // whether it counts
    frame(ms, fps, cpuMs, counts) {
      if (!counts) return;
      if (ms > 500) {
        R.hitch++;
        return;
      }
      const tgt = 1000 / fps;
      const late = ms > tgt * 1.5 ? 1 : 0;
      W.tgt += tgt;
      W.act += ms;
      W.n++;
      W.late += late;
      W.cpu += cpuMs;
      R.tgt += tgt;
      R.act += ms;
      R.n++;
      R.late += late;
      R.cpu += cpuMs;
      R.hist[Math.min(100, Math.round(ms))]++;
      R.lvlTime[i] += ms;
    },
    gpu(ms) {
      if (ms != null) {
        R.gpu += ms;
        R.gpuN++;
      }
    },
    // once a frame: judge a full window; gpuMs: the graphics chip's recent ms a frame (null if it can't be timed);
    // roomToShrink: the automatic resolution can still go lower; decide: Auto is on (otherwise it only measures)
    tick(now, gpuMs, roomToShrink, decide = true) {
      if (!R.t0) R.t0 = now;
      if (W.act >= 4000) {
        const speed = W.tgt / W.act;
        const lateShare = W.late / W.n;
        const cpu = W.cpu / W.n;
        const budget = Math.min(W.tgt / W.n, i > 0 && fps[i - 1] ? 1000 / fps[i - 1] : 1e9);
        W.tgt = W.act = W.n = W.late = W.cpu = 0;
        if (speed < 0.85 || lateShare > 0.2) {
          badRun++;
          goodFor = 0;
        } else {
          badRun = 0;
          goodFor = speed >= 0.97 && lateShare < 0.03 ? goodFor + 4 : 0;
        }
        if (!decide) {
        } else if (badRun >= (roomToShrink ? 4 : 2) && now - changedAt > 6000) {
          set(i + 1, `${Math.round(speed * 100)}% speed, ${Math.round(lateShare * 100)}% late`, now);
        } else if (
          goodFor >= 30 &&
          i > 0 &&
          now >= blockedUntil[i - 1] &&
          cpu < budget * 0.5 &&
          (gpuMs == null || gpuMs < budget * 0.55) &&
          !roomToShrink
        ) {
          set(i - 1, 'room to spare', now);
        }
      }
      if (report && now - lastReport >= 60000 && R.n > 120) {
        lastReport = now;
        let c = 0;
        let p99 = 0;
        const cut = R.n * 0.99;
        for (let k = 0; k <= 100; k++) {
          c += R.hist[k];
          if (c >= cut) {
            p99 = k;
            break;
          }
        }
        const level = {};
        R.lvlTime.forEach((t, index) => {
          if (t > 0) level[ladder[index]] = Math.round(t / 1000);
        });
        report({
          level: ladder[i],
          fps: +((R.n * 1000) / R.act).toFixed(1),
          target: +((R.n * 1000) / R.tgt).toFixed(0),
          speed: +(R.tgt / R.act).toFixed(3),
          late: +(R.late / R.n).toFixed(3),
          low: p99 ? +(1000 / p99).toFixed(1) : null,
          cpu: +(R.cpu / R.n).toFixed(2),
          gpu: R.gpuN ? +(R.gpu / R.gpuN).toFixed(2) : null,
          hitches: R.hitch,
          secs: Math.round(R.act / 1000),
          levels: level,
          changes: events,
        });
        R.tgt = R.act = R.n = R.late = R.cpu = R.gpu = R.gpuN = R.hitch = 0;
        R.hist.fill(0);
        R.lvlTime.fill(0);
        events = [];
      }
    },
    // the player picked a preset by hand, or Auto again: start from there
    reset(j) {
      i = Math.max(0, Math.min(ladder.length - 1, j));
      badRun = 0;
      goodFor = 0;
      W.tgt = W.act = W.n = W.late = W.cpu = 0;
    },
  };
}
