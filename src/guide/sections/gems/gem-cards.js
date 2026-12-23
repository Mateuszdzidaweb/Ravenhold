// A card for each gem in play, and a folded list of those set aside.
import { FAM_MANY, FAM_NAME, GEMS, GRADE_CAP, gemWhere } from '../../../../shared/gems.js';
import { escapeHtml, image } from '../../html.js';
import { percentOf, sumOf } from '../../numbers.js';
import { skillsForGem } from './gem-fits.js';
import { GEMS_ASIDE, GEMS_IN_PLAY } from './gem-lists.js';

const allWeights = sumOf(GEMS_IN_PLAY.map(id => GEMS[id].w));

export function gemCard(id, gem) {
  return `<article class="stone gem" style="--sc:${gem.col}">
    <div class="si">${image(`/img/items/gem_${id}.png`)}</div>
    <div><h3>${gem.name} Gem</h3><p class="dim">${familyLine(id, gem)}</p><p class="fits">${skillsForGem(id)}</p>
      <p>${escapeHtml(gem.desc(1))}</p>${higherGrades(gem)}
      <p class="odds">${percentOf(gem.w, allWeights)}% of gems found</p></div></article>`;
}

function higherGrades(gem) {
  if (GRADE_CAP <= 1) return '';
  return `<p class="dim">Grade II: ${escapeHtml(gem.desc(2))}<br>Grade III: ${escapeHtml(gem.desc(3))}</p>`;
}

function familyLine(id, { fam: family, descFor }) {
  if (!family && !descFor) return '<b>Skill gem</b> · any skill';
  const name = family ? FAM_NAME[family] : 'Reads the skill it sits in';
  const limit = family && !FAM_MANY.has(family) ? ' · one per skill' : '';
  return `<b>${name}</b>${limit} · ${escapeHtml(gemWhere(id))}`;
}

export function setAsideGems() {
  if (!GEMS_ASIDE.length) return '';
  return `<details><summary>${GEMS_ASIDE.length} more gems, set aside for now</summary>
    <p class="dim">These don't drop and can't be set into a skill for now; one you still hold does nothing, so trade it to Idony the Lapidary in town, three for one gem in play. What they do (at grade I) and where they would fit:</p>
    <div class="alist">${GEMS_ASIDE.map(id => setAsideRow(id, GEMS[id])).join('')}</div></details>`;
}

function setAsideRow(id, gem) {
  return `<div class="arow" style="--sc:${gem.col}">${image(`/img/items/gem_${id}.png`)}
    <div><b class="an">${gem.name} Gem</b> <span class="dim">${familyLine(id, gem)}</span><br>
      ${escapeHtml(gem.desc(1))}<br>${skillsForGem(id)}</div></div>`;
}
