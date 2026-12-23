// The mouse on the canvas: moving the view, and handing the rest to the town map or the open dungeon.
const ZOOM_SPEED = 0.0015;
const LEFT_BUTTON = 0;

// `pointers`: what each map does, { town, dungeon }.
export function connectPointer(editor, pointers) {
  const { canvas, view, pointer } = editor;
  let drag = null;

  const getSpot = event => {
    const at = [event.offsetX, event.offsetY];
    const [x, z] = editor.toWorld(...at);
    return { x, z, at };
  };

  function dragView({ at: from }) {
    const start = { ...view };
    canvas.classList.add('pan');
    return {
      move({ at }) {
        view.x = start.x - (at[0] - from[0]) / view.k;
        view.z = start.z - (at[1] - from[1]) / view.k;
        editor.draw();
        editor.viewSwitch.follow();
      },
      finish: () => canvas.classList.remove('pan'),
    };
  }

  canvas.addEventListener('contextmenu', event => event.preventDefault());

  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    const spot = getSpot(event);
    if (event.button !== LEFT_BUTTON || editor.keys.isSpaceHeld) drag = dragView(spot);
    else if (editor.placing?.isPlay) editor.playAt(spot.x, spot.z);
    else drag = pointers[editor.mode].press(spot, event.shiftKey);
  });

  canvas.addEventListener('pointermove', event => {
    const spot = getSpot(event);
    pointer.at = spot.at;
    document.querySelector('#coords').textContent = `x ${spot.x.toFixed(1)}  z ${spot.z.toFixed(1)}`;
    if (drag) drag.move(spot);
    else pointers[editor.mode].hover(spot);
  });

  canvas.addEventListener('pointerup', () => {
    drag?.finish();
    drag = null;
    editor.refresh();
  });

  canvas.addEventListener('dblclick', event => {
    pointers[editor.mode].doubleClick(getSpot(event));
  });

  canvas.addEventListener(
    'wheel',
    event => {
      event.preventDefault();
      editor.zoomAt(event.offsetX, event.offsetY, Math.exp(-event.deltaY * ZOOM_SPEED));
      editor.draw();
    },
    { passive: false },
  );
}
