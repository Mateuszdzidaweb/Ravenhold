// /guide: the player's item guide. Everything on it is read from the game's own rules (shared/), so it changes when
// they do. A plain page, not part of the game's frame: it costs the game nothing.
import { startAffixFinder } from './affix-finder.js';
import { startGearGuide } from './gear.js';
import { markSectionInMenu } from './menu-marker.js';
import { affixes } from './sections/affixes.js';
import { basics } from './sections/basics.js';
import { bestiary } from './sections/bestiary.js';
import { bounties } from './sections/bounties.js';
import { forge } from './sections/forge.js';
import { gear } from './sections/gear.js';
import { gems } from './sections/gems/gems.js';
import { legendaries } from './sections/legendaries.js';
import { potions } from './sections/potions.js';
import { skillRanks } from './sections/skill-ranks.js';
import { stones } from './sections/stones.js';
import { tips } from './sections/tips.js';
import { warrior } from './sections/warrior.js';

// In the order they are read. Each: its `id` in the address, its `name` in the menu, its `title`, an `intro` and the
// `body`, in HTML.
const SECTIONS = [
  basics,
  gear,
  affixes,
  stones,
  gems,
  bounties,
  skillRanks,
  warrior,
  potions,
  forge,
  legendaries,
  bestiary,
  tips,
];

const HERO = `<div class="hero"><h1>Item Guide</h1>
  <p>Everything you can find in Ravenhold and what it does. This page reads the game’s own rules, so it is always up to date.</p></div>`;

function renderSection({ id, title, intro, body }) {
  const lead = intro ? `<p class="lead">${intro}</p>` : '';
  return `<section id="${id}"><h2>${title}</h2>${lead}${body}</section>`;
}

const page = document.getElementById('guide');
const menu = document.getElementById('toc');
page.innerHTML = HERO + SECTIONS.map(renderSection).join('');
menu.innerHTML = SECTIONS.map(({ id, name }) => `<a href="#${id}">${name}</a>`).join('');

startGearGuide(document.getElementById('gear'));
startAffixFinder(document.getElementById('afind'), document.querySelector('#affixes table'));
markSectionInMenu(menu, page.querySelectorAll('section'));
// the browser looked for the section before there was one
if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
