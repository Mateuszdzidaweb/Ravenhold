// Freeing the graphics memory of a person who has left. Their materials are let go without a word: disposing of the
// last one of its kind would throw away its shader, and the next to arrive would freeze the game while it is built.

// The bones of a skinned figure: three.js keeps them in a texture for each skeleton.
export function freeSkeletons(root) {
  root.traverse(part => part.skeleton?.dispose());
}

// The shapes of a figure drawn in code: they are its own, but for those of loaded models (`userData.shared`).
export function freeShapes(root) {
  root.traverse(part => {
    if (!part.userData.shared) part.geometry?.dispose();
  });
}
