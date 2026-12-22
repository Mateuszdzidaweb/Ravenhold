// The name over someone or something that stays in one place: a shopkeeper, a quest giver, a waystone.
import { toScreen } from '../game/picture/camera.js';

export function createNameLabel(name) {
  const text = document.createElement('div');
  text.className = 'nm';
  text.textContent = name;
  const label = document.createElement('div');
  label.className = 'lbl npc';
  label.append(text);
  document.getElementById('labels').append(label);
  return label;
}

// `spot`: a point in the world, where the label goes on screen.
export function updateNameLabel(label, spot, isShown) {
  label.style.display = isShown ? 'block' : 'none';
  if (!isShown) return;
  const [left, top] = toScreen(spot);
  label.style.left = `${left}px`;
  label.style.top = `${top}px`;
}
