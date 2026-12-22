// The whiteout, in the Frost Colossus's last phase: for a few seconds snow closes in round you and blows harder.
const SNOW_SHARE = 3; // times as much
const SNOW_KINDS = ['snow', 'gust'];

let game; // src/main.js's shared state
let veil; // over the world, under the interface

export function initWhiteout(sharedState) {
  game = sharedState;
  veil = document.createElement('div');
  veil.className = 'whiteout';
  game.canvas.after(veil);
}

export function showWhiteout(seconds) {
  veil.classList.add('on');
  game.notice('Whiteout!');
  const snow = game.emitters.filter(({ zone, type }) => zone === 'glacier' && SNOW_KINDS.includes(type));
  for (const emitter of snow) {
    emitter.base ??= emitter.rate; // a second whiteout can begin before the first is over
    emitter.rate = emitter.base * SNOW_SHARE;
  }
  setTimeout(() => {
    veil.classList.remove('on');
    for (const emitter of snow) {
      emitter.rate = emitter.base;
    }
  }, seconds * 1000);
}
