// Commands for testing, only on a server started with RAVENHOLD_DEV=1: a client sends { t: 'dev', c }, with the
// command's name in `c`, and what it takes. They are in test-commands/, a file for each sort, and each says what it
// takes.
import { creatureCommands } from './test-commands/creatures.js';
import { dungeonCommands } from './test-commands/dungeon.js';
import { itemCommands } from './test-commands/items.js';
import { playerCommands } from './test-commands/player.js';
import { worldCommands } from './test-commands/world.js';

const COMMANDS = {
  ...creatureCommands,
  ...dungeonCommands,
  ...itemCommands,
  ...playerCommands,
  ...worldCommands,
};

export function runCommand(sim, player, message) {
  if (Object.hasOwn(COMMANDS, message.c)) COMMANDS[message.c](sim, player, message);
}
