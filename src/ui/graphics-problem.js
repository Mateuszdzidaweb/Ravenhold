// The message shown when the browser won't give the game 3D graphics, instead of a dead or frozen screen.
const ID = 'gfx-error';

// `html`: the explanation, written by us and never by a player.
export function showGraphicsProblem(title, html) {
  const element = document.getElementById(ID) || createBox();
  element.innerHTML = `<div class="gfx-box"><h2>${title}</h2>${html}
    <button onclick="location.reload()">Reload</button></div>`;
  element.hidden = false;
}

export function hideGraphicsProblem() {
  const element = document.getElementById(ID);
  if (element) element.hidden = true;
}

function createBox() {
  const element = document.createElement('div');
  element.id = ID;
  document.body.appendChild(element);
  return element;
}
