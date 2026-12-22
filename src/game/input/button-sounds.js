// The click of a button and the turning page of a window opened by its key.
const CLICKABLE = 'button, .slot, .it, .hbm, .wm-f';
const WINDOW_KEYS = ['i', 'k', 'c', 'p', 'j', 'm', 'l'];

export function initButtonSounds(game) {
  // on the way down, so a button that stops the event still clicks
  document.addEventListener(
    'click',
    event => {
      if (event.target.closest?.(CLICKABLE)) game.snd.ui('click');
    },
    true,
  );
  addEventListener('keydown', event => {
    const isTyping = document.activeElement?.tagName === 'INPUT';
    if (event.repeat || !game.net || isTyping) return;
    if (WINDOW_KEYS.includes(event.key.toLowerCase())) game.snd.ui('page');
  });
}
