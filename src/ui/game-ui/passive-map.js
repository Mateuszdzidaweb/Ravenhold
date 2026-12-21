// The passive tree's map (shared/passive-tree.js), as one SVG: the class's medallion in the middle, thin gold-brown roads
// across a dark field, little notable clusters with a soft glow of their region's colour behind them, framed hexagon
// keystones at the edges. What you have glows gold.
import {
  ALL_REGIONS,
  MEDALLION,
  PASSIVES,
  REGIONS,
  STAT_LABEL,
  TREE_H,
  TREE_W,
  canAllocate,
  nodeStats,
} from '../../../shared/skills.js';
import { passiveNode } from '../passive-art.js';
import { passiveView } from './ui-state.js';

// the class's figure on its medallion (our own painted skill art)
const MEDALLION_ART = { warrior: '/img/skills/heavy.webp', archer: '/img/skills/vault.webp' };

const HALO_RADIUS = { notable: 82, mech: 82, keystone: 120 };
const ORBITS = [225, 480, 750, 955];
const HALF_HEIGHT = TREE_H + 78; // the map's, with room for the region names
const LABEL_RADIUS = 1040;
const LABEL_MARGIN = 170; // px a region's name keeps from the map's sides

// `isSmall`: the overview in the Skills tab, without the regions' names
export function treeSvg(me, isSmall = false) {
  const owned = new Set(me.passives);
  const ids = Object.keys(PASSIVES).filter(id => PASSIVES[id].kind !== 'root');
  const dimmed = new Set(ids.filter(id => isDimmed(id, me)));
  const view = `${-TREE_W} ${-HALF_HEIGHT} ${TREE_W * 2} ${HALF_HEIGHT * 2}`;
  const orbits = ORBITS.map(radius => `<ellipse rx="${radius * 1.5}" ry="${radius}"/>`);
  return `<svg class="ptree v4" viewBox="${view}" preserveAspectRatio="xMidYMid meet">
      ${definitionsSvg()}
      <rect x="${-TREE_W}" y="${-HALF_HEIGHT}" width="${TREE_W * 2}" height="${HALF_HEIGHT * 2}" fill="url(#ptstars)"/>
      <g class="orbits">${orbits.join('')}</g>
      <g class="halos">${ids.map(id => haloSvg(id, owned, dimmed)).join('')}</g>${
    isSmall ? '' : REGIONS.map(regionLabelSvg).join('')
  }
      <g class="links">${linksSvg(owned, dimmed)}</g>
      ${medallionSvg(me)}
      <g class="route"></g><g class="nodes">${ids.map(id => nodeSvg(id, me, owned, dimmed)).join('')}</g></svg>`;
}

// a node steps back when its region is switched off, or the search doesn't find it
function isDimmed(id, me) {
  const { name, desc, region } = PASSIVES[id];
  if (passiveView.hiddenRegions.has(region)) return true;
  const search = passiveView.search.trim().toLowerCase();
  if (!search) return false;
  const stats = Object.entries(nodeStats(id, me.attrPick?.[id]))
    .map(([stat, value]) => (STAT_LABEL[stat] ? STAT_LABEL[stat](value) : stat))
    .join(' ');
  return ![name, stats, desc || ''].some(text => text.toLowerCase().includes(search));
}

function definitionsSvg() {
  const glows = ALL_REGIONS.map(
    ({ col: color }, index) =>
      `<radialGradient id="ptg${index}"><stop offset="0" stop-color="${color}" stop-opacity=".34"/><stop offset=".5" stop-color="${color}" stop-opacity=".1"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`,
  );
  return `<defs>${glows.join('')}
        <radialGradient id="ptlight"><stop stop-color="#ffe29a"/><stop offset="1" stop-color="#ffa626" stop-opacity="0"/></radialGradient>
        <pattern id="ptstars" width="233" height="197" patternUnits="userSpaceOnUse">
          <path d="M23 23h1 M87 124h1 M194 65h1 M141 177h1 M54 82h1" stroke="#dddfff" stroke-opacity=".24" stroke-width="2.4" stroke-linecap="round"/>
        </pattern>
        <radialGradient id="ptvig"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
        <clipPath id="ptclip"><circle r="${MEDALLION - 4}"/></clipPath></defs>`;
}

function haloSvg(id, owned, dimmed) {
  const { x, y, kind, region } = PASSIVES[id];
  if (!HALO_RADIUS[kind]) return '';
  const classes = `halo2 ${owned.has(id) ? 'on' : ''} ${dimmed.has(id) ? 'dim' : ''}`;
  return `<circle cx="${x}" cy="${y}" r="${HALO_RADIUS[kind]}" fill="url(#ptg${region})" class="${classes}"/>`;
}

function regionLabelSvg({ ang: angle, name, col: color }) {
  const radians = (angle * Math.PI) / 180;
  const limit = TREE_W - LABEL_MARGIN;
  const x = Math.max(-limit, Math.min(limit, Math.cos(radians) * LABEL_RADIUS * 1.5));
  const y = Math.sin(radians) * LABEL_RADIUS + 12;
  return `<text x="${x.toFixed(0)}" y="${y.toFixed(
    0,
  )}" class="rlbl" style="fill:${color}">${name.toUpperCase()}</text>`;
}

// a link's gentle curve, the same every time (hashed from its ends)
function bend(from, to) {
  let hash = 7;
  for (const character of from + to) {
    hash = (hash * 31 + character.charCodeAt(0)) | 0;
  }
  return (((hash >>> 0) % 100) / 100 - 0.5) * 0.22;
}

// where a road leaves the medallion's rim
function rimPoint({ x, y }) {
  const distance = Math.hypot(x, y) || 1;
  return { x: +((x / distance) * MEDALLION).toFixed(1), y: +((y / distance) * MEDALLION).toFixed(1) };
}

// The road between two linked nodes, as an SVG path. One from the medallion runs straight from its rim.
export function linkPath(from, to) {
  const end = PASSIVES[to];
  if (from === 'root') {
    const rim = rimPoint(end);
    return `M${rim.x} ${rim.y} L${end.x} ${end.y}`;
  }
  const start = PASSIVES[from];
  const curve = bend(from, to);
  const middleX = (start.x + end.x) / 2 - (end.y - start.y) * curve;
  const middleY = (start.y + end.y) / 2 + (end.x - start.x) * curve;
  return `M${start.x} ${start.y} Q${middleX.toFixed(1)} ${middleY.toFixed(1)} ${end.x} ${end.y}`;
}

// every link once, with a glow under the ones between two nodes you have
function linksSvg(owned, dimmed) {
  const glows = [];
  const roads = [];
  for (const [id, { links }] of Object.entries(PASSIVES)) {
    for (const link of links) {
      const isListed = link === 'root' || (id !== 'root' && id < link);
      if (!isListed) continue;
      const path = link === 'root' ? linkPath('root', id) : linkPath(id, link);
      const state = ['', 'half', 'on'][owned.has(id) + owned.has(link)];
      const dim = dimmed.has(id) && dimmed.has(link) ? 'dim' : '';
      if (state === 'on') glows.push(`<path d="${path}" class="pg-on"/>`);
      roads.push(`<path d="${path}" class="pl ${state} ${dim}"/>`);
    }
  }
  return glows.join('') + roads.join('');
}

function medallionSvg(me) {
  const size = MEDALLION * 1.72;
  const knobs = PASSIVES.root.links.map(link => {
    const { x, y } = rimPoint(PASSIVES[link]);
    return `<g transform="translate(${x} ${y})"><circle r="10" class="kb"/><circle r="4" class="kb2"/></g>`;
  });
  return `<g class="medal"><circle r="${MEDALLION + 10}" class="m0"/><g clip-path="url(#ptclip)">
        <image href="${MEDALLION_ART[me.cls] || MEDALLION_ART.archer}" x="${-MEDALLION * 0.86}" y="${
    -MEDALLION * 0.9
  }" width="${size}" height="${size}"/><circle r="${MEDALLION}" fill="url(#ptvig)"/></g>
        <circle r="${MEDALLION}" class="m1"/><circle r="${MEDALLION + 6}" class="m2"/>${knobs.join('')}</g>`;
}

function nodeSvg(id, me, owned, dimmed) {
  const { kind, region } = PASSIVES[id];
  let state = canAllocate(owned, id) ? 'av' : 'locked';
  if (owned.has(id)) state = 'got';
  const selected = passiveView.selected === id ? 'sel' : '';
  const dim = dimmed.has(id) ? 'dim' : '';
  const color = ALL_REGIONS[region]?.col || '#c9a24e';
  return `<g data-id="${id}" class="pn ${kind} ${state} ${selected} ${dim}" style="--bc:${color}">${passiveNode(
    id,
    me.attrPick || {},
  )}</g>`;
}
