import { gearEntries, gearModel } from '../../shared/gear-guide.js';
import { AFFIXES, BASES, RARITY, SETS, affixBounds } from '../../shared/items.js';
import { SLOT_LABEL, CLASS_LABEL, baseStats, affixText } from '../../shared/item-catalogue.js';
import { itemIconUrl } from '../../shared/item-icons.js';
import './gear.css';

const statuses = { dedicated: 'Dedicated', shared: 'Shared model', generated: 'Generated', icon: 'Icon only' };
const options = labels => Object.entries(labels).map(([value, label]) =>
  `<option value="${value}">${label}</option>`).join('');

export const gearPanel = `
  <div class="gear-tools">
    <label>Find equipment<input type="search" name="query" placeholder="Name, set or bonus…"></label>
    <label>Class<select name="cls"><option value="">All classes</option>${options(CLASS_LABEL)}</select></label>
    <label>Slot<select name="slot"><option value="">All slots</option>${options(SLOT_LABEL)}</select></label>
    <label>Collection<select name="group">
      <option value="">All gear</option><option value="base">Base gear</option>
      <option value="legend">Legendary</option><option value="set">Set pieces</option>
    </select></label>
    <label>3D coverage<select name="model"><option value="">All models</option>${options(statuses)}</select></label>
    <label>Sample level<input type="number" name="level" min="1" max="100" value="15"></label>
    <label>Base gear rarity<select name="rarity">${options(RARITY.slice(0, 3).map(entry => entry.name))}</select></label>
  </div>
  <div class="gear-total" role="status"></div>
  <div class="gear-cards"></div>
  <dialog class="gear-large"><form method="dialog"><button aria-label="Close">×</button></form>
    <img alt=""><h3></h3><p></p>
  </dialog>`;

function statLines(item) {
  const stats = baseStats(item.base, item.lvl, item.rarity);
  const lines = [];
  if (stats.dmgMin) lines.push(`Damage ${stats.dmgMin}–${stats.dmgMax}`, `${stats.aps} attacks/s · ${stats.range} m`);
  if (stats.armor) lines.push('Armour ' + stats.armor);
  if (stats.block) lines.push('Block ' + stats.block + '%');
  if (stats.life) lines.push(`+${stats.life} Life · +${stats.mana} Mana`);
  for (const [key, range] of Object.entries(item.legend?.fixed || {})) {
    lines.push(affixText(key, affixBounds(key, item.lvl, range, 1)));
  }
  return lines;
}

function cardFor(item) {
  const type = BASES[item.base];
  const set = SETS[item.set];
  const model = gearModel(item);
  const viewer = item.cls === 'warrior' ? 'warrior' : 'archer';
  const source = itemIconUrl(item.base, item.lvl, item.rarity, viewer, item);
  const group = set ? set.name + ' set' : SLOT_LABEL[type.slot];
  const tier = item.start ? ' · ' + item.start + (isFinite(item.end) ? '–' + item.end : '+') : '';
  const bonuses = Object.entries(set?.text || {}).map(([count, text]) => `<p>${count} pieces: ${text}</p>`).join('');
  const pool = Object.entries(AFFIXES).filter(([key, affix]) =>
    affix.on.includes(item.base) && !item.legend?.fixed[key] &&
    (!affix.cls || item.cls === 'any' || affix.cls === item.cls));
  const rolls = pool.map(([key, affix]) =>
    affixText(key, affixBounds(key, item.lvl, affix.r, RARITY[item.rarity].affMul)));
  const [low, high] = RARITY[item.rarity].affixes;
  const count = item.legend ? 2 : low === high ? low : low + '–' + high;
  const name = item.name;
  const stats = statLines(item);
  const html = `<article class="gear-piece" data-kind="${model.status}">
    <button class="gear-art" aria-label="Enlarge ${name}" data-shape="${model.id || ''}">
      <img src="${source}" alt="" loading="lazy"><span>${statuses[model.status]}</span>
    </button>
    <div><small>${CLASS_LABEL[item.cls]} · ${group}${tier}</small>
      <h3>${name}</h3>
      <div class="r${item.rarity}">${RARITY[item.rarity].name} · Level ${item.lvl}</div>
      <div class="gear-stats">${stats.join('<br>')}</div>
    </div>
    <details><summary>Bonuses &amp; model</summary>
      <p>${model.id ? 'Shape: ' + model.id : 'Inventory icon only. No separate worn model.'}</p>
      ${item.legend ? '<p>' + item.legend.desc + '</p>' : ''}${bonuses}
      <p><b>${count} random affix${count === 1 ? '' : 'es'}</b> from the following pool:</p>
      ${rolls.join('<br>')}
    </details>
  </article>`;
  const search = [name, group, type.label, ...rolls, ...stats, ...Object.values(set?.text || {}),
    item.legend?.desc].join(' ').toLowerCase();
  return { item, model, html, search };
}

const previews = new Map();
let queue = Promise.resolve();

function requestPreview(button) {
  const id = button.dataset.shape;
  if (!id) return Promise.resolve();
  if (!previews.has(id)) {
    const result = queue.then(async () => {
      const { renderModel } = await import('./model-preview.js');
      return renderModel(id);
    }).catch(error => {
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

export function startGearGuide(root) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      requestPreview(entry.target);
    }
  }, { rootMargin: '220px' });
  const cards = root.querySelector('.gear-cards');
  const dialog = root.querySelector('dialog');
  const controls = root.querySelector('.gear-tools');
  const value = name => controls.querySelector('[name="' + name + '"]').value;
  let catalogue;

  function display() {
    const term = value('query').trim().toLowerCase();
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
      return true;
    });
    const counts = Object.entries(statuses).map(([key, label]) =>
      label + ': ' + results.filter(entry => entry.model.status === key).length);
    root.querySelector('.gear-total').textContent =
      `${results.length} of ${catalogue.length} entries · ${counts.join(' · ')}`;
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
    const button = event.target.closest('.gear-art');
    if (!button) return;
    const name = button.closest('article').querySelector('h3').textContent;
    dialog.querySelector('h3').textContent = name;
    const updateImage = () => {
      if (dialog.querySelector('h3').textContent !== name) return;
      dialog.querySelector('p').textContent = button.querySelector('span').textContent;
      dialog.querySelector('img').src = button.querySelector('img').src;
    };
    updateImage();
    requestPreview(button).then(updateImage);
    dialog.showModal();
  });
  rebuild();
}
