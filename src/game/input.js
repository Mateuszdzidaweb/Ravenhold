// Everything the player does with the mouse and the keyboard. This file only starts the parts; each has its own file in
// input/:
//   cursor.js          what is under the cursor
//   selection.js       what the cursor rests on, and the enemy you are fighting
//   clicks.js          what a click does, and walking while the button is held
//   talk-on-arrival.js opening a shop or a conversation once you have walked there
//   casting.js         using a skill or potion slot
//   hotkeys.js         what each key does
//   chat-line.js       sending what was typed in the chat line
//   camera-control.js  turning, tilting and zooming the camera
//   map-ping.js        pointing out a spot to your party
//   button-sounds.js   the sounds of buttons and windows
import { initButtonSounds } from './input/button-sounds.js';
import { initCameraControl } from './input/camera-control.js';
import { initCasting } from './input/casting.js';
import { initChatLine } from './input/chat-line.js';
import { initClicks, keepWalkingWhileHeld } from './input/clicks.js';
import { initCursor, isCursorOnPage, thingUnderCursor } from './input/cursor.js';
import { initHotkeys } from './input/hotkeys.js';
import { initMapPing } from './input/map-ping.js';
import { hoverOver, initSelection } from './input/selection.js';
import { initTalkOnArrival } from './input/talk-on-arrival.js';

const CURSOR_CHECK_INTERVAL = 0.05; // seconds

let game; // src/main.js's shared state
let untilCursorCheck = 0;

export function initInput(sharedState) {
  game = sharedState;
  initCursor(game);
  initSelection(game);
  initTalkOnArrival(game);
  initMapPing(game);
  initCasting(game);
  initClicks(game);
  initCameraControl(game);
  initButtonSounds(game);
  initChatLine(game);
  initHotkeys(game);
}

// Every frame. Looking for what is under the cursor is slow, so it is done 20 times a second.
export function updateCursor(dt) {
  untilCursorCheck -= dt;
  if (!isCursorOnPage() || !game.net || untilCursorCheck > 0) return;
  untilCursorCheck = CURSOR_CHECK_INTERVAL;
  const thing = thingUnderCursor();
  hoverOver(thing);
  keepWalkingWhileHeld(thing);
}
