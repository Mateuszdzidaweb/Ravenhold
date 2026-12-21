// The Passive Tree tab of the Skills window: the map, its search, the region filters and your attributes, and the panel
// for the selected node.
import { ALL_REGIONS } from '../../../shared/skills.js';
import { renderPassiveDetail } from './passive-detail.js';
import { treeSvg } from './passive-map.js';
import { bindNodes } from './passive-tips.js';
import { renderSkillsDark } from './skills-window.js';
import { hideTip } from './tips.js';
import { resetMapView, showTree } from './tree-view.js';
import { passiveView, skillsView, uiState } from './ui-state.js';
import { skillsWindow } from './windows.js';

// Draws the tree in a container; clicking a node shows it in the Passive Tree tab.
export function renderTree(container, me, isBig) {
  const onPick = id => {
    passiveView.selected = id;
    skillsView.tab = 'passive';
    hideTip();
    renderSkillsDark();
  };
  showTree(container, { svg: treeSvg(me, !isBig), isBig, onPick });
  bindNodes(container, me);
}

const renderMap = me => renderTree(skillsWindow.querySelector('.sk-passive .sk-tree'), me, true);

export function renderPassivePage(me) {
  renderMap(me);
  renderSide(skillsWindow.querySelector('.pt-side'), me);
  const search = skillsWindow.querySelector('.pt-search input');
  if (search.value !== passiveView.search) search.value = passiveView.search;
  renderPassiveDetail(skillsWindow.querySelector('.pt-detail'), me);
}

// once, when the window is built
export function bindPassivePage() {
  const search = skillsWindow.querySelector('.pt-search input');
  // redraws the map only, so typing keeps focus
  search.oninput = () => {
    passiveView.search = search.value;
    renderMap(uiState.me);
  };
  skillsWindow.querySelector('.pt-reset').onclick = () => {
    resetMapView();
    renderMap(uiState.me);
  };
}

function renderSide(side, { stats }) {
  const filters = ALL_REGIONS.map(({ col: color, name }, index) => {
    const checked = passiveView.hiddenRegions.has(index) ? '' : 'checked';
    return `<label style="--bc:${color}"><i class="rdot"></i><span>${name}</span><input type="checkbox" data-b="${index}" ${checked}></label>`;
  });
  side.innerHTML = `<div class="h">Regions</div><div class="pt-filters">${filters.join('')}</div>
    <div class="h">Attributes</div><div class="pt-attrline"><span class="s">Str ${
      stats?.str ?? '–'
    }</span><span class="d">Dex ${stats?.dex ?? '–'}</span><span class="i">Int ${stats?.int ?? '–'}</span></div>`;
  for (const checkbox of side.querySelectorAll('input')) {
    checkbox.onchange = () => {
      const region = +checkbox.dataset.b;
      if (checkbox.checked) passiveView.hiddenRegions.delete(region);
      else passiveView.hiddenRegions.add(region);
      renderSkillsDark();
    };
  }
}
