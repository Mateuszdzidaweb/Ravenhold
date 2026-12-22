// The mouse on the canvas: moving the view, and handing the rest to the town map or the dungeon builder.
const ZOOM_SPEED = 0.0015;
const LEFT_BUTTON = 0;

export function connectPointer(editor, townPointer) {
  const { canvas, view, pointer, dungeons } = editor;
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
      isView: true,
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
    else if (editor.mode === 'dungeon') dungeons.down(event, spot.x, spot.z);
    else drag = townPointer.press(spot, event.shiftKey);
  });

  canvas.addEventListener('pointermove', event => {
    const spot = getSpot(event);
    pointer.at = spot.at;
    document.querySelector('#coords').textContent = `x ${spot.x.toFixed(1)}  z ${spot.z.toFixed(1)}`;
    if (editor.mode === 'dungeon' && !drag?.isView) {
      if (!dungeons.move(event, spot.x, spot.z)) editor.draw();
    } else if (drag) {
      drag.move(spot);
    } else {
      townPointer.hover(spot);
    }
  });

  canvas.addEventListener('pointerup', event => {
    if (editor.mode === 'dungeon' && !drag?.isView) dungeons.up(event);
    else drag?.finish();
    drag = null;
    editor.refresh();
  });

  canvas.addEventListener('dblclick', event => {
    const spot = getSpot(event);
    if (editor.mode === 'dungeon') dungeons.dbl(event, spot.x, spot.z);
    else townPointer.doubleClick(spot);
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
