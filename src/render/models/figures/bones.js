// Finding a figure's hands and feet, whoever named its bones.

const HAND = /hand/i;
const LEFT = /left|_l$|\.l$/i;
const RIGHT = /right|_r$|\.r$/i;
const HIPS = /hips/i;
const FOOT = /^(left|right)foot$/i;

export const findLeftHand = body => findBones(body, name => HAND.test(name) && LEFT.test(name))[0];
export const findRightHand = body => findBones(body, name => HAND.test(name) && RIGHT.test(name))[0];
export const findHips = body => findBones(body, name => HIPS.test(name))[0];
export const findFeet = body => findBones(body, name => FOOT.test(name));

function findBones(body, matches) {
  const bones = [];
  body.traverse(part => {
    if (part.isBone && matches(part.name)) bones.push(part);
  });
  return bones;
}

// How much everything between a bone and the body shrinks what hangs on it.
export function scaleWithin(body, bone) {
  let scale = 1;
  for (let part = bone; part && part !== body; part = part.parent) {
    scale *= part.scale.x;
  }
  return scale;
}
