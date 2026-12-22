// The world map's window: its buttons, the atlas of the world's regions, the zone's map and the legend.
import { DUNGEONS } from '../../../shared/dungeon.js';
import { PORTALS, ZONES } from '../../../shared/world.js';
import { WORLD_AREAS } from '../world-areas.js';
import { iconSvg } from './icons.js';

const TRADER_COLOUR = '#4ec8b0';
const HOUSE_COLOUR = '#f0c060';

const CAVE_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M1 20 4 10 10 4 16 5 21 12 23 20H16L15 14 12 11 9 13 7 20ZM5 12 10 8 15 9 11 6Z" fill-rule="evenodd"/>
</svg>`;

const COMPASS = `<svg class="wm-compass" viewBox="-50 -50 100 100">
  <circle r="30" fill="rgba(20,14,8,0.35)" stroke="#c9a85e" stroke-width="1.2"/>
  <circle r="24" fill="none" stroke="#c9a85e" stroke-width="0.6" stroke-dasharray="2 3"/>
  <path d="M0-34 L5-5 L34 0 L5 5 L0 34 L-5 5 L-34 0 L-5-5Z" fill="#e8d8a8" stroke="#4a3418" stroke-width="1"/>
  <path d="M0-34 L5-5 L0 0Z M34 0 L5 5 L0 0Z M0 34 L-5 5 L0 0Z M-34 0 L-5-5 L0 0Z" fill="#8a6a30"/>
  <path d="M-17-17 L2-2 M17-17 L-2 2 M17 17 L-2-2 M-17 17 L2 2" stroke="#c9a85e" stroke-width="1"/>
  <g font-family="Cinzel, serif" font-size="11" fill="#f0e2bc" stroke="#000" stroke-width="2.5" paint-order="stroke"
    text-anchor="middle">
    <text y="-38">N</text><text y="47">S</text><text x="42" y="4">E</text><text x="-42" y="4">W</text>
  </g>
</svg>`;

const YOU_ICON = `<svg viewBox="0 0 24 24" width="16" height="16">
  <path d="M12 2 L20 21 L12 16 L4 21Z" fill="#fff" stroke="#000" stroke-width="1.5" stroke-linejoin="round"/>
</svg>`;

const PIN_ICON = `<svg viewBox="-10 -28 20 30" width="12" height="18">
  <path d="M0 0 C-3-6-9-10-9-17 A9 9 0 0 1 9-17 C9-10 3-6 0 0Z" fill="#f0b840" stroke="#2a1600" stroke-width="1.6"/>
  <circle cy="-17" r="3.6" fill="#2a1600"/>
</svg>`;

export function createWindowHtml() {
  return `<div class="wm-frame">
    ${createHead()}
    <div class="wm-view"><canvas></canvas>
      <div class="wm-atlas" aria-label="World regions" role="group">
        ${WORLD_AREAS.map(createAreaButton).join('')}
        ${WORLD_AREAS.map(createEntranceButtons).join('')}
      </div>
      ${COMPASS}
      <div class="wm-zoom">
        <button data-z="1" aria-label="Zoom in">+</button>
        <button data-z="-1" aria-label="Zoom out">−</button>
        <button class="wm-centre" title="Centre on player" aria-label="Centre on player">⌖</button>
      </div>
    </div>
    ${createLegend()}
  </div>`;
}

function createHead() {
  const names = `<button class="wm-f on" data-f="names" title="Show or hide the names of places">
    <i class="wm-nm">Aa</i>Names</button>`;
  return `<div class="wm-head">
    <div class="wm-titles">
      <div class="wm-title"><b class="wm-name"></b><i class="wm-sep"></i><em class="wm-sub"></em></div>
      <div class="wm-where"></div>
    </div>
    <div class="wm-tools">
      <button class="wm-f wm-world on">World Map</button>
      <button class="wm-f wm-dungeons" data-f="dungeons" title="Show or hide dungeon entrances">
        ${CAVE_ICON}Dungeons</button>
      <button class="wm-f wm-local on">Local Map</button>
      <button class="wm-f on" data-f="quests"><i class="wm-qd"></i>Quests</button>
      <button class="wm-f on" data-f="traders">${iconSvg('bag', TRADER_COLOUR)}Traders</button>
      ${names}
      <button class="wm-f wm-style" title="Switch between the live map and the original artwork"></button>
      <button class="wm-x" title="Close (M or Esc)">✕</button>
    </div>
  </div>`;
}

// A region on the atlas; those without a zone are still to come.
function createAreaButton({ name, levels, zone, anchor, outline }) {
  const [left, top] = anchor;
  const shape = outline ? `clip-path:polygon(${outline})` : '';
  return `<button class="wm-area" ${zone ? `data-zone="${zone}"` : 'disabled'}
    style="--left:${left}%;--top:${top}%;${shape}"
    aria-label="${name}, levels ${levels}, ${zone ? 'view map' : 'coming soon'}">
    <span><strong>${name}</strong><small>Lv. ${levels}</small></span>
  </button>`;
}

// The ways into a region's dungeons, where they are on the atlas (`atlasBounds`: the zone's edges on it, in percent).
function createEntranceButtons({ zone, atlasBounds }) {
  if (!atlasBounds) return '';
  const { west, east, north, south } = atlasBounds;
  const { minX, maxX, minZ, maxZ } = ZONES[zone].bounds;
  return PORTALS.filter(portal => portal.zone === zone && portal.dungeon)
    .map(portal => {
      const dungeon = DUNGEONS[portal.dungeon];
      const left = west + ((portal.x - minX) / (maxX - minX)) * (east - west);
      const top = north + ((portal.z - minZ) / (maxZ - minZ)) * (south - north);
      const icy = dungeon.theme === 'ice' ? 'ice' : '';
      return `<button class="wm-entrance ${icy}" data-portal="${portal.id}" style="left:${left}%;top:${top}%"
        title="Show ${dungeon.name} entrance on the local map">
        ${CAVE_ICON}<span>${dungeon.name}</span>
      </button>`;
    })
    .join('');
}

function createLegend() {
  return `<div class="wm-legend">
    <span>${YOU_ICON}You</span>
    <span><i class="wm-quest">!</i>Quest</span>
    <span>${PIN_ICON}Where to go</span>
    <span>${iconSvg('bag', TRADER_COLOUR)}Trader</span>
    <span>${iconSvg('house', HOUSE_COLOUR)}Your house</span>
    <span><i class="wm-player"></i>Player</span>
    <span><i class="wm-player wm-mate"></i>Party</span>
    <span class="wm-tip"></span>
  </div>`;
}
