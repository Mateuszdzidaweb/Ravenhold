// How to play each gem, and which go well together.
import { GEMS } from '../../../../shared/gems.js';
import { ELEMENTS } from '../../../../shared/skills.js';
import { escapeHtml, list } from '../../html.js';
import { GEMS_ASIDE, GEMS_IN_PLAY, gemsOfFamily } from './gem-lists.js';

// By gem; one without a line is left out of the list.
const ADVICE = {
  multiply:
    'Two arrows for the price of one: the plain damage gem for any arrow skill. On Lightning Arrow it is a second bolt.',
  pierce:
    'Line them up: the arrow carries on through everything behind its target, for half the hit. Best in corridors and against a pack coming at you.',
  tether:
    'Plant the pair across the way the pack takes to you; the line of lightning between the rods does the work.',
  mantle: 'The Blizzard walks with you: keep moving through the pack and let it freeze whatever follows.',
  shower: 'Smaller meteors, one after another: aim at the middle of a pack. The ground burns under the first.',
  comet: 'Vault into the pack rather than away from it: the landing sets everything round you alight.',
  vortex:
    'Pull them in, then burst: cast the nova with your back to a wall and follow with Ice Shot on the frozen heap.',
  miasma: 'Kill things inside the cloud and it spreads itself: aim it where the pack will die, not where it stands.',
  cascade:
    'Lightning Arrow leaps on from the first enemy, Ice Shot grows bursting crystals: pick a target with company.',
  cluster: 'Bomblets spread the blast wider: aim at the middle of a pack. Against one enemy it is the same arrow.',
  singularity:
    'The ball drags the pack along: send it through them towards your Storm Rod or trap and they arrive bunched and held.',
  minefield:
    'Four small mines, each by one of the enemies nearest the spot: cast it at a pack and each mine springs on its own, twice.',
  beacon: 'For parties: cast the buff standing with your allies and they get it too, as long and as strong.',
  shatter:
    'Freeze with Frost Trap or Frost Nova, then kill with Ice Shot: a frozen kill chills the rest for the next shot.',
  wildfire:
    'Wants enemies that burn a while before they die: Incendiary Shot through a pack, then watch the burn jump.',
  overload:
    'Build Shock with Forked Volley, then hit with Lightning Arrow: the fifth stack bursts on the whole pack.',
  rot: 'Stack poison with Venom Shot or Toxic Rain, then hit the most poisoned target with Widow’s Snare.',
  return:
    'Stand so the way back is worth it: with enemies between you and the target every one is struck twice, and a piercing line pays twice over.',
  fuse: 'Keep hitting the same enemy: the fuses add up and go off together a second after you stop, on everything round it. Hits fast, bursts big.',
  savagery:
    'The plain damage gem for the warrior: whatever attack you use most, a third harder for a little more mana.',
  bloodthirst:
    'Life back with every hit: on Cleave or Whirlwind each enemy in the sweep heals you, so the bigger the pack the safer you are.',
  momentum:
    "Shorter cooldowns: put it on the skill you wait for most, Leap Slam, Tremor or Titan's Fall, and it comes round a quarter sooner.",
  reverb: 'A chance the attack strikes again by itself a moment later, for free: best on a big hit with a cooldown.',
  cull: 'Finishes what you start: a hit that leaves an enemy under a fifth of its life kills it. Saves the last swings on every pack; does nothing to bosses.',
  ballista:
    "Casting the skill plants a turret a step ahead of you instead of firing. For six seconds it looses the skill at the nearest enemy within 12 m every 0.6 s, from its own spot, at 65/75/85% of the hit, and turns to face each target; then it is gone. On a skill with a cooldown it shoots three times over the cooldown instead. Plant it and get on with something else. One turret at a time, so a second cast replaces the first; the cast costs half again as much mana; the other gem in the skill works from the turret too (Multiply's second arrow, Pierce's line, Return's way back, Fuse's fuses). Best with a skill you would otherwise spam.",
};

export function playingAdvice() {
  const lines = GEMS_IN_PLAY.filter(id => ADVICE[id]).map(id => {
    const gem = GEMS[id];
    return `<li><b style="color:${gem.col}">${gem.name}</b> <span class="dim">${escapeHtml(fitsShortly(gem))}</span><br>
      ${escapeHtml(ADVICE[id])}</li>`;
  });
  return `<ul class="howto">${lines.join('')}</ul>`;
}

function fitsShortly({ skills, el: element, fam: family }) {
  if (skills) return Object.values(skills).join(', ');
  if (element) return `${element} skills`;
  if (family === 'arrow') return 'arrow skills';
  return family === 'might' ? 'warrior attacks' : 'any skill';
}

export function buildingAdvice() {
  if (!GEMS_ASIDE.length) return GENERAL_GEMS;
  return signatureGems() + arrowGems() + reactionGems() + mightGems();
}

const GENERAL_GEMS =
  '<p>Your main attack wants damage and speed (Brutality, Haste, Overcharge, Echo); a boss killer takes Executioner and Siphon; a crowd skill Reach and Multiply; a status skill Lingering. Thrift keeps a costly skill going. Frenzy on the skill you cast most keeps you fast.</p>';

function signatureGems() {
  const gems = gemsOfFamily('sig').map(gem => `<b>${gem.name}</b> ${Object.values(gem.skills || {}).join(', ')}`);
  return `<p>A signature gem names the skill it fits (Cascade two, Beacon the four buffs): put it into that skill and nothing else takes it. ${gems.join(' · ')}.</p>`;
}

function arrowGems() {
  return `<p>${namesOf(gemsOfFamily('arrow'))} go on any skill that shoots arrows at enemies, any two of them at once: Multiply and Pierce together are two arrows that fly on through everything in their way; Return brings the arrow back for a second pass; Fuse makes every hit count again a second later; Ballista plants the whole skill on a turret, and the skill's other gem fires from it too.</p>`;
}

function reactionGems() {
  const gems = gemsOfFamily('react').map(gem => `<b>${gem.name}</b> (${ELEMENTS[gem.el].name.toLowerCase()})`);
  if (!gems.length) return '';
  return `<p>A reaction gem plays on the statuses your skills leave, and fits every skill of its element that hits enemies: ${gems.join(', ')}. Set the status up with one skill and cash it in with another: Frost Trap or Frost Nova to freeze, then Ice Shot with Shatter; Forked Volley to Shock, then Lightning Arrow with Overload; Venom Shot to stack poison, then Widow’s Snare with Rot. Wildfire wants a crowd that burns for a while, not one you kill in a hit.</p>`;
}

function mightGems() {
  const gems = gemsOfFamily('might');
  if (!gems.length) return '';
  return `<p>The warrior's might gems go on any of his attacks, beside the skill's own signature gem, any two at once: ${namesOf(gems)}. Savagery on the skill you lean on, Momentum on one with a long cooldown, Bloodthirst on a sweep that hits many (a heal for every enemy it hits), Cull to finish packs.</p>`;
}

const namesOf = gems => gems.map(gem => `<b>${gem.name}</b>`).join(gems.length > 2 ? ', ' : ' and ');
