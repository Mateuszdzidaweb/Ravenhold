import { PASSIVES } from '../../shared/passive-tree.js';

const signatureArt = {
  k_archmage: 'skills/orb',
  k_elementalconduit: 'skills/storm',
  k_assassinsmark: 'skills/mark',
  k_blur: 'skills/whirl',
  k_deadlymomentum: 'skills/charge',
  k_berserkersoath: 'skills/berserk',
  k_unbreakable: 'skills/unbreakable',
  k_immovable: 'skills/titan',
  k_bloodmagic: 'skills/leech',
  k_fatesfavour: 'stats/diamond',
  n_ironhide: 'stats/armour',
  n_warpath: 'skills/charge',
  n_ironwill: 'skills/roar',
  n_thickskin: 'stats/defence',
  n_weakspot: 'skills/execute',
  n_bedrock: 'skills/fault',
  n_brutality: 'skills/heavy',
  n_vigour: 'stats/stamina',
};

const bonusArt = {
  mana: 'potions/mp_1',
  cdr: 'stats/duration',
  fireDmg: 'stats/fire',
  frostDmg: 'stats/frost',
  psnDmg: 'stats/poison',
  lightDmg: 'skills/larrow',
  chains: 'skills/multi',
  shockOnHit: 'skills/rod',
  psnOnHit: 'skills/venom',
  pierceCh: 'skills/power',
  ricoCh: 'skills/barrage',
  twinCh: 'skills/multi',
  asPct: 'stats/speed',
  meleeAs: 'skills/whirl',
  crit: 'stats/star',
  critMulti: 'skills/mark',
  meleeCritMulti: 'skills/cleave',
  bowAs: 'skills/power',
  life: 'stats/passive-life',
  lifePct: 'stats/passive-life',
  armor: 'skills/wall',
  block: 'skills/wall',
  stunOnHit: 'skills/bash',
  fireRes: 'skills/ward',
  dmgPct: 'stats/damage',
  leapDmg: 'skills/leap',
  msPct: 'stats/speed',
  rollCostPct: 'hud/roll',
  evadeCh: 'skills/vault',
  secondWind: 'stats/stamina',
  killHeal: 'skills/leech',
  burstCh: 'skills/explode',
  lastStand: 'skills/warcry',
  ccReduce: 'skills/unbreakable',
  quakeArea: 'skills/tremor',
  thorns: 'skills/spires',
  manaCostPct: 'skills/orb',
  mf: 'stats/rarity',
  luckyHit: 'stats/star',
  hpPots: 'stats/belt',
  gf: 'stats/gold',
  potionKeep: 'potions/hp_1',
  str: 'skills/heavy',
  dex: 'skills/power',
  int: 'skills/orb',
};

export function passiveIcon(id, picks) {
  const node = PASSIVES[id];
  const bonus = node.kind === 'attr' ? picks?.[id] : Object.keys(node.stats)[0];
  if (node.kind === 'attr' && !bonus) return '/img/stats/passive-choice.svg';
  const art = signatureArt[id] ?? bonusArt[bonus] ?? 'stats/attributes';
  return `/img/${art}.${art === 'stats/passive-life' ? 'svg' : 'webp'}`;
}

const sizes = { small: 14, attr: 16, hub: 19, notable: 25, mech: 29, keystone: 39 };
const radii = new Map();

function radiusFor(node) {
  if (radii.has(node)) return radii.get(node);
  const preferred = sizes[node.kind];
  let radius = preferred;
  for (const other of Object.values(PASSIVES)) {
    if (node === other || other.kind === 'root') continue;
    const distance = Math.hypot(node.x - other.x, node.y - other.y);
    radius = Math.min(radius, ((distance - 3) * preferred) / (preferred + sizes[other.kind]));
  }
  radii.set(node, radius);
  return radius;
}

export function passiveNode(id, picks) {
  const node = PASSIVES[id];
  const radius = radiusFor(node);
  const angular = ['attr', 'keystone', 'mech'].includes(node.kind);
  const size = radius * (angular ? 1.36 : 1.58);
  const points =
    angular &&
    Array.from({ length: 6 }, (_, index) => {
      const angle = (index * Math.PI) / 3;
      return `${Math.sin(angle) * radius},${Math.cos(angle) * radius}`;
    }).join(' ');
  const frame = angular ? `<polygon points="${points}" class="ring"/>` : `<circle r="${radius}" class="ring"/>`;
  return `<g transform="translate(${node.x} ${node.y})">
    <circle class="hit" r="${Math.max(14, radius + 2)}"/>
    <circle class="aura" r="${radius * 1.85}" fill="url(#ptlight)"/>
    ${frame}
    ${node.kind === 'keystone' ? `<polygon points="${points}" transform="scale(1.12)" class="crown"/>` : ''}
    <image class="emblem" href="${passiveIcon(id, picks)}" x="${-size / 2}" y="${
    -size / 2
  }" width="${size}" height="${size}"/>
    <circle class="selection" r="${radius + 5}"/>
  </g>`;
}
