// Hovering a node of the passive tree: its tooltip, and the shortest road to it, dashed.
import { ALL_REGIONS, ATTR_PICK, PASSIVES, routeTo } from '../../../shared/skills.js';
import { linkPath } from './passive-map.js';
import { KIND_NAMES, attributeText, isDrawback, statText } from './passive-text.js';
import { hideTip, placeTip, showTextTip } from './tips.js';

export function bindNodes(container, me) {
  for (const node of container.querySelectorAll('.pn')) {
    const id = node.dataset.id;
    node.addEventListener('pointerenter', event => {
      showTextTip(nodeTip(me, id), event);
      showRoute(container, me, id);
    });
    node.addEventListener('pointermove', placeTip);
    node.addEventListener('pointerleave', () => {
      hideTip();
      clearRoute(container);
    });
  }
}

function effectsHtml(me, id, isOwned) {
  const { kind, stats } = PASSIVES[id];
  if (kind === 'attr') {
    const text = isOwned ? attributeText(id, me) : `+${ATTR_PICK} to Strength, Dexterity or Intelligence: your choice`;
    return `<div class="ta">${text}</div>`;
  }
  const lines = Object.entries(stats).map(
    ([stat, value]) => `<div class="ta ${isDrawback(stat, value) ? 'neg' : ''}">${statText(stat, value)}</div>`,
  );
  return lines.join('');
}

function hintText(me, isOwned, cost) {
  if (isOwned) return 'Allocated';
  if (!cost) return '';
  if (cost > 1) return `Route: <b>${cost}</b> points · you have <b>${me.passivePts}</b>`;
  return me.passivePts ? 'Click to choose it' : 'No points left: level up';
}

function nodeTip(me, id) {
  const { name, desc, kind, region: regionIndex } = PASSIVES[id];
  const region = ALL_REGIONS[regionIndex];
  const owned = new Set(me.passives);
  const isOwned = owned.has(id);
  const cost = isOwned ? 0 : (routeTo(owned, id) || []).length;
  const where = [region?.name, KIND_NAMES[kind]].filter(Boolean).join(' · ');
  const hint = hintText(me, isOwned, cost);
  return `<div class="tn" style="color:${region?.col || '#e8c46a'}">${name}</div><div class="tr">${where}</div>
    ${desc ? `<div class="tleg">${desc}</div>` : ''}${effectsHtml(me, id, isOwned)}
    ${hint ? `<div class="thint">${hint}</div>` : ''}`;
}

function clearRoute(container) {
  for (const node of container.querySelectorAll('.pn.rt')) node.classList.remove('rt');
  container.querySelector('.route').innerHTML = '';
}

function showRoute(container, me, id) {
  clearRoute(container);
  const owned = new Set(me.passives);
  const route = owned.has(id) ? null : routeTo(owned, id);
  if (!route || route.length < 2) return;
  let from = PASSIVES[route[0]].links.find(link => owned.has(link));
  const roads = [];
  for (const step of route) {
    roads.push(linkPath(from, step));
    container.querySelector(`.pn[data-id="${step}"]`)?.classList.add('rt');
    from = step;
  }
  container.querySelector('.route').innerHTML = `<path d="${roads.join(' ')} " class="rpath"/>`;
}
