import { gearEntries, gearModel } from '../../shared/gear-guide.js';
import { AFFIXES, BASES, RARITY, SETS, affixBounds } from '../../shared/items.js';
import { SLOT_LABEL, CLASS_LABEL, baseStats, affixText } from '../../shared/item-catalogue.js';
import { itemIconUrl, LEGEND_ART } from '../../shared/item-icons.js';
import './gear.css';

const statuses = { dedicated: 'Dedicated', shared: 'Shared model', generated: 'Generated', icon: 'Icon only' };

const options = labels =>
  Object.entries(labels)
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join('');

export const gearPanel = `
  <div class="gear-tools">
    <label>Find equipment<input type="search" name="query" placeholder="Name, set or bonus…"></label>
    <label>Class<select name="cls"><option value="">All classes</option>${options(CLASS_LABEL)}</select></label>
    <label>Slot<select name="slot"><option value="">All slots</option>${options(SLOT_LABEL)}</select></label>
    <label>Collection / set<select name="group">
      <option value="">All gear</option><option value="base">Base gear</option>
      <option value="legend">Legendary</option><option value="set">All set pieces</option>
      <optgroup label="Individual sets">
        ${Object.entries(SETS)
          .map(([id, set]) => `<option value="${id}">${set.name}</option>`)
          .join('')}
      </optgroup>
    </select></label>
    <label>3D coverage<select name="model"><option value="">All models</option>${options(statuses)}</select></label>
    <label>Sample level<input type="number" name="level" min="1" max="100" value="15"></label>
    <label>Base gear rarity<select name="rarity">${options(
      RARITY.slice(0, 3).map(entry => entry.name),
    )}</select></label>
  </div>
  <div class="gear-total" role="status"></div>
  <div class="gear-cards"></div>
  <dialog class="gear-large" aria-labelledby="gear-title">
    <form method="dialog"><button aria-label="Close">×</button></form>
    <div class="gear-view"><img alt=""><p></p></div>
    <div class="gear-info"><h3 id="gear-title"></h3><div class="gear-description"></div></div>
  </dialog>`;

function statLines(item) {
  const stats = baseStats(item.base, item.lvl, item.rarity);
  const lines = [];
  if (stats.dmgMin) {
    lines.push(`Damage ${stats.dmgMin}–${stats.dmgMax}`, `${stats.aps} attacks/s · ${stats.range} m`);
  }
  if (stats.armor) lines.push('Armour ' + stats.armor);
  if (stats.block) lines.push('Block ' + stats.block + '%');
  if (stats.life) lines.push(`+${stats.life} Life · +${stats.mana} Mana`);
  for (const [key, range] of Object.entries(item.legend?.fixed || {})) {
    lines.push(affixText(key, affixBounds(key, item.lvl, range, 1)));
  }
  return lines;
}

function equipmentDetails(item, model, rolls) {
  const set = SETS[item.set];
  const bonuses = Object.entries(set?.text || {})
    .map(([count, text]) => `<li><b>${count} pieces</b> ${text}</li>`)
    .join('');
  const [low, high] = RARITY[item.rarity].affixes;
  const range = low === high ? low : low + '–' + high;
  const count = item.legend ? 2 : range;
  return `<div class="gear-details">
    ${item.legend ? '<p>' + item.legend.desc + '</p>' : ''}
    ${set ? `<h4>${set.name} set</h4><ul>${bonuses}</ul>` : ''}
    <h4>${count} random affix${count === 1 ? '' : 'es'} from</h4>
    <ul>${rolls.map(roll => `<li>${roll}</li>`).join('')}</ul>
    <small>${model.id ? 'Shape: ' + model.id : 'Inventory icon only. No separate worn model.'}</small>
  </div>`;
}

function cardFor(item) {
  const type = BASES[item.base];
  const set = SETS[item.set];
  const model = gearModel(item);
  const viewer = item.cls === 'warrior' ? 'warrior' : 'archer';
  const source = itemIconUrl(item.base, item.lvl, item.rarity, viewer, item);
  const icon = LEGEND_ART.has(item.leg)
    ? `<img class="gear-icon" src="${source}" alt="" title="Inventory icon" loading="lazy">`
    : '';
  const group = set ? set.name + ' set' : SLOT_LABEL[type.slot];
  const tier = item.start ? ' · ' + item.start + (isFinite(item.end) ? '–' + item.end : '+') : '';
  const pool = Object.entries(AFFIXES).filter(
    ([key, affix]) =>
      affix.on.includes(item.base) &&
      !item.legend?.fixed[key] &&
      (!affix.cls || item.cls === 'any' || affix.cls === item.cls),
  );
  const rolls = pool.map(([key, affix]) =>
    affixText(key, affixBounds(key, item.lvl, affix.r, RARITY[item.rarity].affMul)),
  );
  const name = item.name;
  const stats = statLines(item);
  const html = `<article class="gear-piece r${item.rarity}" data-kind="${model.status}">
    <button class="gear-art" aria-label="Enlarge ${name}" data-shape="${model.id || ''}">
      <img src="${source}" alt="" loading="lazy"><span>${statuses[model.status]}</span>
    </button>
    <div class="gear-overview">${icon}<small>${CLASS_LABEL[item.cls]} · ${group}${tier}</small>
      <h3>${name}</h3>
      <div class="gear-rarity">${RARITY[item.rarity].name} · Level ${item.lvl}</div>
      <div class="gear-stats">${stats.join('<br>')}</div>
    </div>
    <button class="gear-more" aria-haspopup="dialog">Bonuses &amp; model <span aria-hidden="true">↗</span></button>
    <template>${equipmentDetails(item, model, rolls)}</template>
  </article>`;
  const search = [name, group, type.label, ...rolls, ...stats, ...Object.values(set?.text || {}), item.legend?.desc]
    .join(' ')
    .toLowerCase();
  return { item, model, html, search };
}

const previews = new Map();
let queue = Promise.resolve();

function requestPreview(button) {
  const id = button.dataset.shape;
  if (!id) return Promise.resolve();
  if (!previews.has(id)) {
    const result = queue
      .then(async () => {
        const { renderModel } = await import('./model-preview.js');
        return renderModel(id);
      })
      .catch(error => {
        console.warn('Could not preview', id, error);
        return null;
      });
    queue = result;
    previews.set(id, result);
  }
  return previews.get(id).then(url => {
    if (url) button.querySelector('img').src = url;
    else button.querySelector('span').textContent = 'Preview unavailable';
  });
}

function showEquipment(dialog, card) {
  const button = card.querySelector('.gear-art');
  const name = card.querySelector('h3').textContent;
  const overview = card.querySelector('.gear-overview').cloneNode(true);
  overview.querySelector('h3').remove();
  dialog.className = 'gear-large ' + [...card.classList].find(token => /^r\d+$/.test(token));
  dialog.querySelector('h3').textContent = name;
  dialog
    .querySelector('.gear-description')
    .replaceChildren(overview, card.querySelector('template').content.cloneNode(true));
  const image = button.querySelector('img').cloneNode();
  image.loading = 'eager';
  dialog.querySelector('img').replaceWith(image);
  const updateImage = () => {
    if (!dialog.contains(image)) return;
    dialog.querySelector('p').textContent = button.querySelector('span').textContent;
    image.src = button.querySelector('img').src;
  };
  updateImage();
  requestPreview(button).then(updateImage);
  dialog.showModal();
  dialog.scrollTop = 0;
}

export function startGearGuide(root) {
  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        requestPreview(entry.target);
      }
    },
    { rootMargin: '220px' },
  );
  const cards = root.querySelector('.gear-cards');
  const dialog = root.querySelector('dialog');
  const controls = root.querySelector('.gear-tools');
  const value = name => controls.querySelector('[name="' + name + '"]').value;
  let catalogue;

  function display() {
    const term = value('query')
      .trim()
      .toLowerCase()
      .replace(/^\+\d+\s+/, '');
    const group = value('group');
    const slot = value('slot');
    const heroClass = value('cls');
    const status = value('model');
    const results = catalogue.filter(({ item, model, search }) => {
      if (term && !search.includes(term)) return false;
      if (slot && BASES[item.base].slot !== slot) return false;
      if (heroClass && item.cls !== heroClass && item.cls !== 'any') return false;
      if (status && model.status !== status) return false;
      if (group === 'legend') return item.rarity === 3;
      if (group === 'set') return item.set;
      if (group === 'base') return !item.set && !item.legend;
      return !group || item.set === group;
    });
    const counts = Object.entries(statuses).map(
      ([key, label]) => label + ': ' + results.filter(entry => entry.model.status === key).length,
    );
    root.querySelector('.gear-total').textContent = `${results.length} of ${catalogue.length} entries · ${counts.join(
      ' · ',
    )}`;
    observer.disconnect();
    cards.innerHTML = results.map(entry => entry.html).join('') || '<p>No matches. Try a different filter.</p>';
    cards.querySelectorAll('.gear-art').forEach(button => observer.observe(button));
  }

  function rebuild() {
    const level = Math.max(1, Math.min(100, Math.floor(Number(value('level')) || 1)));
    catalogue = gearEntries(level, Number(value('rarity'))).map(cardFor);
    display();
  }
  controls.addEventListener('input', event => {
    if (['level', 'rarity'].includes(event.target.name)) rebuild();
    else display();
  });
  cards.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) showEquipment(dialog, button.closest('.gear-piece'));
  });
  rebuild();
}
