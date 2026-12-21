// The Skills and Passive Tree windows in Classic and High fantasy.
import {
  ACTIVE,
  MEDALLION,
  PASSIVES,
  POINT_RANKS,
  P_RANK,
  REGIONS,
  STAT_LABEL,
  TREE_H,
  TREE_W,
  canAllocate,
  rankReq,
} from '../../../shared/skills.js';
import { dragSkill } from './drag.js';
import { skillIcon } from './icons.js';
import { rankText, skillTip } from './skill-text.js';
import { bindTextTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { passivesWindow, skillsWindow } from './windows.js';

const NODE_RADIUS = { root: MEDALLION, keystone: 18, notable: 15, bridge: 8, small: 10 };
const REGION_LABEL_RADIUS = 1000;

export function renderSkills() {
  const me = uiState.me;
  if (!me) return;
  const page = skillsWindow.querySelector('.gwb');
  const skills = Object.entries(ACTIVE)
    .filter(([, skill]) => skill.cls === me.cls)
    .sort(([, a], [, b]) => a.tier - b.tier || a.col - b.col);
  page.innerHTML = `<div class="pts">Skill points: <b>${
    me.skillPts
  }</b> <small>· one per level · drag a learned skill onto the bar</small></div><div class="stree">${skills
    .map(([id, skill]) => skillCardHtml(id, skill, me))
    .join('')}</div>`;
  for (const card of page.querySelectorAll('.scard')) bindSkillCard(card, me);
}

function skillCardHtml(id, skill, me) {
  const rank = me.skills[id] || 0;
  const nextLevel = rankReq(id, rank + 1);
  const canRaise = me.skillPts > 0 && rank < POINT_RANKS && me.level >= nextLevel;
  let next = rank < P_RANK ? 'Skill books raise it' : 'Perfect';
  if (rank < POINT_RANKS) next = `Next rank: level ${nextLevel}`;
  return `<div class="scard ${rank ? 'known' : ''} ${me.level < skill.req ? 'locked' : ''}" style="grid-row:${
    skill.tier + 1
  };grid-column:${skill.col + 1}" data-s="${id}">
    <div class="sic">${skillIcon(id)}</div><div class="sname">${skill.name}</div><div class="srank">${rankText(
    rank,
  )}</div>
    <div class="sreq">${next}</div><button class="splus" ${canRaise ? '' : 'disabled'}>+</button></div>`;
}

function bindSkillCard(card, me) {
  const id = card.dataset.s;
  bindTextTip(card, () => skillTip(id, true));
  card.querySelector('.splus').onclick = event => {
    event.stopPropagation();
    send({ t: 'learn', s: id });
  };
  card.querySelector('.sic').addEventListener('pointerdown', event => {
    if (me.skills[id]) dragSkill(event, id);
  });
}

export function renderPassives() {
  const me = uiState.me;
  if (!me) return;
  const page = passivesWindow.querySelector('.gwb');
  const owned = new Set(me.passives);
  const nodes = Object.keys(PASSIVES).map(id => nodeSvg(id, owned, me));
  page.innerHTML = `<div class="pts">Passive points: <b>${
    me.passivePts
  }</b> <small>· one per level · start at the medallion and grow outward — choose your path</small></div>
      <svg class="ptree" viewBox="${-TREE_W} ${-TREE_H} ${TREE_W * 2} ${TREE_H * 2}">${REGIONS.map(regionLabelSvg).join(
    '',
  )}${linksSvg(owned)}${nodes.join('')}</svg>`;
  for (const node of page.querySelectorAll('.pn')) {
    const id = node.dataset.id;
    bindTextTip(node, () => nodeTip(id, owned, me));
    node.addEventListener('click', () => {
      if (canAllocate(owned, id) && me.passivePts > 0) send({ t: 'passive', id });
    });
  }
}

function regionLabelSvg({ ang: angle, name }) {
  const radians = (angle * Math.PI) / 180;
  const x = Math.cos(radians) * REGION_LABEL_RADIUS * 1.4;
  return `<text x="${x}" y="${Math.sin(radians) * REGION_LABEL_RADIUS + 5}">${name}</text>`;
}

function linksSvg(owned) {
  const lines = [];
  for (const [id, passive] of Object.entries(PASSIVES)) {
    for (const link of passive.links) {
      if (id >= link) continue;
      const other = PASSIVES[link];
      const ends = owned.has(id) + owned.has(link);
      const state = ['', 'half', 'on'][ends];
      lines.push(`<line x1="${passive.x}" y1="${passive.y}" x2="${other.x}" y2="${other.y}" class="${state}"/>`);
    }
  }
  return lines.join('');
}

function nodeRadius(id, passive) {
  if (id === 'root') return NODE_RADIUS.root;
  return NODE_RADIUS[passive.kind] || (passive.bridge ? NODE_RADIUS.bridge : NODE_RADIUS.small);
}

function nodeSvg(id, owned, me) {
  const passive = PASSIVES[id];
  const isOwned = owned.has(id);
  const isAvailable = !isOwned && me.passivePts > 0 && canAllocate(owned, id);
  const isNoted = passive.kind === 'notable' || passive.kind === 'keystone';
  const classes = `pn ${isOwned ? 'got' : ''} ${isAvailable ? 'av' : ''} ${isNoted ? 'note' : ''} b${
    passive.region ?? 'x'
  }`;
  return `<circle data-id="${id}" cx="${passive.x}" cy="${passive.y}" r="${nodeRadius(
    id,
    passive,
  )}" class="${classes}"/>`;
}

function nodeHint(id, owned, me) {
  if (owned.has(id)) return 'Allocated';
  if (!canAllocate(owned, id)) return 'Connect to it from an allocated node';
  return me.passivePts ? 'Click to allocate' : 'No points left — level up';
}

function nodeTip(id, owned, me) {
  const { name, stats } = PASSIVES[id];
  const lines = Object.entries(stats).map(
    ([key, value]) => `<div class="ta">${STAT_LABEL[key] ? STAT_LABEL[key](value) : key}</div>`,
  );
  const effects = lines.join('') || '<div class="ta">Your starting point.</div>';
  return `<div class="tn">${name}</div>${effects}<div class="thint">${nodeHint(id, owned, me)}</div>`;
}
