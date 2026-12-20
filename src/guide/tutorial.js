const viewer = document.querySelector('dialog');
const preview = viewer.querySelector('img');
let activeGallery;

function showPreview(link) {
  preview.src = link.href;
  preview.alt = link.querySelector('img').alt;
}

function bindSwipe(container, move) {
  const minimumSwipe = 42;
  let start;
  container.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  container.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const distance = end.clientX - start.clientX;
    const vertical = Math.abs(end.clientY - start.clientY);
    start = null;
    if (Math.abs(distance) < Math.max(minimumSwipe, vertical)) return;
    move(distance < 0 ? 1 : -1);
  });
}

function makeButton(label, text, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

function createControls(links, select, move) {
  const controls = document.createElement('div');
  controls.className = 'gallery-controls';
  const caption = document.createElement('div');
  caption.setAttribute('aria-live', 'polite');
  const dots = links.map((link, index) => {
    const label = link.querySelector('img').alt;
    return makeButton(`Show screenshot ${index + 1}: ${label}`, '', () => select(index));
  });
  controls.append(makeButton('Previous screenshot', '‹', () => move(-1)), ...dots,
    makeButton('Next screenshot', '›', () => move(1)), caption);
  function update(index) {
    dots.forEach((dot, position) => dot.setAttribute('aria-current', String(position === index)));
    caption.textContent = links[index].querySelector('img').alt;
  }
  return { controls, update };
}

function setupGallery(container) {
  const links = [...container.querySelectorAll('.shot')];
  let current = 0;
  const move = step => select((current + step + links.length) % links.length);
  const inline = createControls(links, select, move);
  const expanded = createControls(links, select, move);

  function select(index) {
    const transferFocus = document.activeElement === links[current];
    current = index;
    links.forEach((link, position) => { link.hidden = position !== current; });
    inline.update(current);
    expanded.update(current);
    if (viewer.open) showPreview(links[current]);
    if (transferFocus) links[current].focus({ preventScroll: true });
  }

  container.append(inline.controls);
  bindSwipe(container, move);
  container.addEventListener('keydown', event => handleArrow(event, move));
  select(0);
  return { move, controls: expanded.controls, selected: () => links[current] };
}

function handleArrow(event, move) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  move(event.key === 'ArrowLeft' ? -1 : 1);
}

for (const section of document.querySelectorAll('section')) {
  const container = section.querySelector('.gallery');
  const gallery = container ? setupGallery(container) : null;
  for (const link of section.querySelectorAll('.shot')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activeGallery = gallery;
      if (gallery) viewer.append(gallery.controls);
      showPreview(link);
      viewer.showModal();
    });
  }
}

bindSwipe(viewer, step => activeGallery?.move(step));
viewer.addEventListener('keydown', event => {
  if (activeGallery) handleArrow(event, activeGallery.move);
});
viewer.addEventListener('click', event => {
  if (event.target === viewer || event.target === viewer.querySelector('.close')) viewer.close();
});
viewer.addEventListener('close', () => {
  activeGallery?.controls.remove();
  activeGallery?.selected().focus({ preventScroll: true });
  activeGallery = null;
});
