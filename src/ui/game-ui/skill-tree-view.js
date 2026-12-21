// The Skill Tree's size on the page, and the lines drawn between its boxes.
import { PATHS, PATH_LEVELS } from '../../../shared/skills.js';
import { uiScale } from '../ui-scale.js';
import { WAY_COLORS, countPicks } from './skill-tree.js';
import { renderSkillsDark } from './skills-window.js';
import { skillsView } from './ui-state.js';

const LEAST_ZOOM = 0.55;
const MOST_ZOOM = 1.4;
const ZOOM_STEP = 0.1;

// Fits the whole tree in the window until the player zooms (the window sits above the hotbar, so short screens see it
// smaller). Returns the scale it is drawn at.
export function fitTree(page) {
  const camera = page.querySelector('.st2-cam');
  const height = camera.offsetHeight;
  const room = page.querySelector('.st2-view').clientHeight - 4;
  const scale = skillsView.treeZoom ?? Math.max(LEAST_ZOOM, Math.min(1, room / height));
  camera.style.transform = `scale(${scale})`;
  page.querySelector('.st2-fit').style.height = Math.ceil(height * scale) + 'px';
  return scale;
}

export function bindZoom(page, scale) {
  for (const button of page.querySelectorAll('.st2-zoom button')) {
    button.onclick = () => {
      const zoom = scale + ZOOM_STEP * +button.dataset.z;
      skillsView.treeZoom = Math.max(LEAST_ZOOM, Math.min(MOST_ZOOM, zoom));
      renderSkillsDark();
    };
  }
  page.querySelector('.st2-rv').onclick = () => {
    skillsView.treeZoom = null;
    renderSkillsDark();
  };
}

// The links, from where the boxes ended up: the root to each banner, and your path from pick to pick.
export function drawLinks(page, tree, scale) {
  const camera = page.querySelector('.st2-cam');
  const drawing = page.querySelector('.st2-links');
  const boxOf = boxFinder(page, camera, scale);
  drawing.setAttribute('viewBox', `0 0 ${camera.offsetWidth} ${camera.offsetHeight}`);
  drawing.setAttribute('width', camera.offsetWidth);
  drawing.setAttribute('height', camera.offsetHeight);
  drawing.innerHTML = rootLinksSvg(tree, boxOf) + pathSvg(tree, boxOf);
}

// gives a function that measures an element in the tree's own pixels
function boxFinder(page, camera, scale) {
  const origin = camera.getBoundingClientRect();
  const screenScale = scale * uiScale();
  return selector => {
    const bounds = page.querySelector(selector).getBoundingClientRect();
    return {
      x: (bounds.left - origin.left + bounds.width / 2) / screenScale,
      top: (bounds.top - origin.top) / screenScale,
      bottom: (bounds.bottom - origin.top) / screenScale,
    };
  };
}

function curve(from, to, endY = to.top) {
  const middle = (from.bottom + endY) / 2;
  return `M${from.x} ${from.bottom} C${from.x} ${middle} ${to.x} ${middle} ${to.x} ${endY}`;
}

function rootLinksSvg(tree, boxOf) {
  const root = boxOf('.st2-root .st2-ic');
  const lines = tree.ways.map(way => {
    const banner = boxOf(`.st2-head[data-el=${way}]`);
    const state = countPicks(tree, way) ? ' on' : '';
    return `<path d="${curve(root, banner, banner.top + 4)}" class="lk${state}" style="--ec:${WAY_COLORS[way]}"/>`;
  });
  return lines.join('');
}

function pathSvg({ picks }, boxOf) {
  const lines = [];
  let from = null;
  for (const level of PATH_LEVELS) {
    const way = picks[level];
    if (!way) break;
    const box = boxOf(`.st2-cell[data-s="${PATHS[level][way]}"] .st2-ic`);
    from ||= boxOf(`.st2-head[data-el=${way}]`);
    lines.push(`<path d="${curve(from, box)}" class="pth" style="--ec:${WAY_COLORS[way]}"/>`);
    from = box;
  }
  return lines.join('');
}
