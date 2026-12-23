// Every item has an id of its own, so that a message about one can't touch another.
let count = 1;

export const newUid = () => `i${Date.now().toString(36)}${(count++).toString(36)}`;
