// The warrior's two ways.
import { list } from '../html.js';

export const warrior = {
  id: 'warrior',
  name: 'Warrior',
  title: "The warrior's two ways",
  intro:
    "A warrior starts with <b>Heavy Strike</b> and, from level 2, chooses at each tree level between a <b>Bulwark</b> skill and a <b>Fury</b> skill in the Skills window's tree. Two picks of a way master it, three unlock its level-20 skill.",
  body: list([
    '<b>Bulwark</b> holds the line: Shield Bash and Ground Slam stun, Shield Wall adds armour and life, Riposte strikes back at whatever hits you, Shield Charge runs an enemy down, and Unbreakable cuts all damage taken and regrows life. Its mastery, Iron Constitution, gives life and armour for good.',
    '<b>Fury</b> ends fights: Cleave and Whirlwind sweep, Leap Slam closes the distance, War Cry adds damage and attack and movement speed, Execute doubles against a dying enemy and resets on a kill, and Berserker Rage does all of it at once with leech. Its mastery, Battle Fury, gives damage and attack speed for good.',
    'Each warrior skill has its own gem (Sunder, Concussion, Aftershock, Rally, Wide Arc, Shockwave, Cyclone, Headsman, Trample, Counter), and only warriors find them; Beacon works on his buffs too.',
  ]),
};
