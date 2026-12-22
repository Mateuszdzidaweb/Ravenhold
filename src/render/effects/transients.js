// Short-lived effects (an arrow in flight, a shock ring): each runs for its time, then leaves the scene and is freed.
// One is { obj, t, dur, onUpdate, onEnd }: what is drawn, the seconds it has run, how long it lasts, and what to do
// each frame (told how far through it is, 0 to 1, and the frame's seconds) and at the end. Without onUpdate it simply
// fades out.

// Marks a mesh whose shape and material others use too, so that they outlive it.
export function markShared(mesh) {
  mesh.userData.sharedGeo = true;
  mesh.userData.sharedMat = true;
  return mesh;
}

// Backwards, as finished ones are taken out on the way.
export function updateTransients(scene, transients, dt) {
  for (let index = transients.length - 1; index >= 0; index--) {
    const transient = transients[index];
    transient.t += dt;
    showProgress(transient, dt);
    if (transient.t <= transient.dur) continue;
    transient.onEnd?.();
    scene.remove(transient.obj);
    freeObject(transient.obj);
    transients.splice(index, 1);
  }
}

function showProgress({ obj, t, dur, onUpdate }, dt) {
  if (onUpdate) onUpdate(Math.min(1, t / dur), dt);
  else obj.material.opacity = Math.max(0, 1 - t / dur);
}

// Everything in it that isn't shared goes from the graphics card.
function freeObject(object) {
  object.traverse(part => {
    if (!part.userData.sharedGeo) part.geometry?.dispose();
    if (!part.userData.sharedMat) part.material?.dispose();
  });
}
