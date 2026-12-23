// Quests in the HUD: the reward preview shown before you accept a quest (and when you hand it in), and the quest
// journal window (J): every quest under way, on offer and done, with its story, objectives, progress and rewards.
import {
  QUESTS,
  ACT1,
  MAIN,
  QUEST_NPCS,
  CHAPTERS,
  questState,
  stepOf,
  stepGoal,
  questRewardItem,
  questMats,
  nextMain,
} from '../../shared/quests.js';
import { BASES, RARITY, POTIONS } from '../../shared/items.js';
import { itemIconUrl } from '../../shared/item-icons.js';
import { armsList, killTargets, lastingRewards, names, objective, typesOf } from '../../tools/quest-text.mjs';
import { THEME } from '../theme.js';
import { armsProgressText } from './armoury.js';
import { placeFromSave, placeToSave, toUi, uiHeight, uiWidth } from './ui-scale.js';

const esc = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const SLOT = {
  helmet: 'Helmet',
  body: 'Body Armour',
  gloves: 'Gloves',
  boots: 'Boots',
  legs: 'Trousers',
  amulet: 'Necklace',
  ring: 'Ring',
  offhand: 'Shield',
};

const npcName = id => QUEST_NPCS[id]?.name || '';

export function rewardHtml(id, p, potionIcon) {
  const reward = QUESTS[id].reward;
  // the exact item you will get (hover it for its stats: src/main.js)
  const items = reward.items
    .map((r, index) => {
      const item = questRewardItem(p, id, index);
      const potion = item.slot === 'potion';
      const stone = item.slot === 'stone';
      let url;
      if (potion) {
        url = null;
      } else if (stone) {
        url = `/img/items/${item.base}stone.png`;
      } else {
        url = itemIconUrl(item.base, item.lvl, item.rarity, p.cls, item);
      }
      return `<div class="qr-item r${item.rarity}" data-rq="${id}" data-ri="${index}"><span class="qr-pic">${
        url ? `<img src="${url}" alt="">` : potionIcon(item.base)
      }</span><span><b class="rar r${item.rarity}">${esc(
        potion || stone ? `${item.name} ×${item.qty}` : item.name,
      )}</b>${
        potion
          ? '<small>Potion</small>'
          : stone
          ? '<small>Crafting stone</small>'
          : `<small>Item level ${item.lvl}</small>`
      }</span></div>`;
    })
    .join('');
  return `<div class="qr"><div class="qr-head">Rewards</div><div class="qr-main">${
    reward.gold ? `<span class="qr-gold"><i></i>${reward.gold.toLocaleString('en-GB')} gold</span>` : ''
  }<span class="qr-xp"><i></i>${reward.xp.toLocaleString('en-GB')} experience</span>${lastingRewards(reward)
    .map(bonus => `<span class="qr-lasting"><i></i>${esc(bonus)}</span>`)
    .join('')}${
    matsText(p, id) ? `<span class="qr-mats">${matsText(p, id)}</span>` : ''
  }</div><div class="qr-items">${items}</div></div>`;
}

// a reward's materials, in words ("40 Iron Scrap, 1 Golden Stone"): less what its steps have handed over (questMats)
const matsText = (p, id) => {
  const M = questMats(p, id);
  return [M?.scrap && `${M.scrap} Iron Scrap`, M?.gstone && `${M.gstone} Golden Stone${M.gstone > 1 ? 's' : ''}`]
    .filter(Boolean)
    .join(', ');
};

export const objectivesHtml = id =>
  `<ul class="qo-list">${QUESTS[id].steps.map(step => `<li>${esc(objective(step))}</li>`).join('')}</ul>`;

// ---------------- the Dark fantasy journal (from the design concept)
// A book-and-laurel crest, "n / 29 completed" with a bar; on the left a search box and the quests in progress (the
// chosen one with a pin), available and completed (folding), over a faint sketch of the country; on the right the
// quest's banner painting with its title, level and chapter, a status bar, the story, its objectives (done, next, still
// to come), its rewards, and who to hand it in to, with Show on map and Track quest.
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
// each quest's banner: one painting for now (the Blighted Hollow's wilds); more can be added per quest or chapter here
const BANNER = { default: '/img/quests/banner-wilds.webp' };
const bannerOf = (id, Q) => BANNER[id] || BANNER['ch' + Q.chapter] || BANNER.default;

const SVG = {
  pin: '<svg viewBox="0 0 24 24"><path d="M12 2.5c-4 0-7 3-7 6.9 0 5 7 12.1 7 12.1s7-7.1 7-12.1c0-3.9-3-6.9-7-6.9z" fill="currentColor"/><circle cx="12" cy="9.4" r="2.6" fill="#1a1208"/></svg>',
  check:
    '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search:
    '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  tri: '<svg viewBox="0 0 24 24"><path d="M8 5l9 7-9 7z" fill="currentColor"/></svg>',
  xp: '<svg viewBox="0 0 40 40"><path d="M20 2L38 20 20 38 2 20z" fill="#2a1d0c" stroke="#d9b25a" stroke-width="2"/><path d="M20 7L33 20 20 33 7 20z" fill="none" stroke="#8a6a32" stroke-width="1"/><text x="20" y="24.5" text-anchor="middle" font-family="Cinzel, serif" font-weight="700" font-size="11" fill="#f0d39a">XP</text></svg>',
};

// an objective as a title and a smaller line under it
function stepParts(s) {
  switch (s.type) {
    case 'kill':
      return [`Kill ${killTargets(s)}`, ''];
    case 'loot':
      return [
        `Collect ${s.item}${stepGoal(s) > 1 && !/s$/.test(s.item) ? 's' : ''}`,
        `Dropped by ${names(s.kinds)} · ${Math.round(s.chance * 100)}% chance`,
      ];
    case 'reach':
      return [s.text, s.place || ''];
    case 'arms':
      return [`Bring ${s.goal} weapons and pieces of armour`, armsList()];
    case 'escort':
      return [`Escort ${npcName(s.npc)}`, `${s.hp} life; they must not die`];
    default:
      return [objective(s), ''];
  }
}

export function createQuestJournal({ player, potionIcon, onShowMap, tracked = () => null, onTrack = () => {} }) {
  const element = document.createElement('div');
  element.id = 'journal';
  if (THEME.id === 'dark') {
    return darkJournal({ el: element, player, potionIcon, onShowMap, tracked, onTrack });
  }
  element.innerHTML = `<div class="jr-frame"><div class="jr-head"><b>Quest Journal</b><span class="jr-count"></span><button class="jr-x" title="Close (J or Esc)">✕</button></div>
    <div class="jr-body"><div class="jr-list"></div><div class="jr-detail"></div></div></div>`;
  document.body.appendChild(element);
  const $ = s => element.querySelector(s);
  const S = { open: false, sel: null, showDone: false };
  const groups = p => {
    const g = { active: [], offer: [], done: [] };
    for (const id of ACT1) {
      const st = questState(p, id);
      if (st === 'active' || st === 'ready') {
        g.active.push(id);
      } else if (st === 'offer') {
        g.offer.push(id);
      } else if (st === 'done') g.done.push(id);
    }
    return g;
  };
  function render() {
    if (!S.open) return;
    const p = player();
    const g = groups(p);
    if (!S.sel || !ACT1.includes(S.sel) || questState(p, S.sel) === 'locked') {
      S.sel = g.active[0] || g.offer[0] || g.done[g.done.length - 1] || null;
    }
    $('.jr-count').textContent = `${g.done.length} of ${ACT1.length} done`;
    const row = (id, tag) => {
      const quest = QUESTS[id];
      const st = questState(p, id);
      return `<button class="jr-q ${S.sel === id ? 'on' : ''} ${st}" data-q="${id}"><span class="jr-t">${esc(
        quest.title,
      )}</span><span class="jr-s">${tag(id, quest, st)}</span></button>`;
    };
    const progress = (id, Q, st) => {
      if (st === 'ready') return `<em class="ok">Return to ${esc(npcName(Q.to))}</em>`;
      const s = stepOf(p, id);
      const goal = stepGoal(s);
      const n = p.qstate[id]?.n || 0;
      return esc(s.text) + (goal > 1 ? ` ${Math.min(n, goal)}/${goal}` : '');
    };
    $('.jr-list').innerHTML = `
      <h4>In progress <i>${g.active.length}</i></h4>${
      g.active.map(id => row(id, progress)).join('') ||
      '<p class="jr-none">Nothing under way. Look for a gold beam over someone in town.</p>'
    }
      <h4>Available <i>${g.offer.length}</i></h4>${
      g.offer
        .map(id =>
          row(id, (id, Q) => (QUESTS[id].auto ? 'Starts by itself' : `${esc(npcName(Q.from))} · level ${Q.level}`)),
        )
        .join('') || '<p class="jr-none">No new work right now.</p>'
    }
      <h4 class="jr-tog" data-tog="1">Completed <i>${g.done.length}</i><span>${S.showDone ? '▾' : '▸'}</span></h4>${
      S.showDone ? g.done.map(id => row(id, () => 'Done')).join('') : ''
    }`;
    const id = S.sel;
    if (!id) {
      $('.jr-detail').innerHTML = '<p class="jr-none">No quests yet.</p>';
      return;
    }
    const quest = QUESTS[id];
    const st = questState(p, id);
    let cur;
    if (st === 'active') {
      cur = p.qstate[id]?.s ?? 0;
    } else if (st === 'ready' || st === 'done') {
      cur = quest.steps.length;
    } else {
      cur = -1;
    }
    const steps = quest.steps
      .map((step, index) => {
        const goal = stepGoal(step);
        const n = index === cur ? p.qstate[id]?.n || 0 : 0;
        return `<li class="${index < cur ? 'done' : index === cur ? 'now' : ''}"><span>${esc(objective(step))}</span>${
          index === cur && goal > 1 ? `<b>${Math.min(n, goal)}/${goal}</b>` : index < cur ? '<b>✓</b>' : ''
        }${index === cur && step.hint ? `<small>${esc(step.hint)}</small>` : ''}</li>`;
      })
      .join('');
    const status = {
      active: 'In progress',
      ready: `Complete — return to ${npcName(quest.to)}`,
      offer: quest.auto ? 'Starts by itself' : `Offered by ${npcName(quest.from)}`,
      done: 'Completed',
    }[st];
    let story;
    if (st === 'offer') {
      story = quest.offer?.join(' ');
    } else if (st === 'done') {
      story = quest.turnIn?.join(' ');
    } else {
      story = quest.active || quest.offer?.[0];
    }
    $('.jr-detail').innerHTML = `<div class="jr-title"><h2>${esc(quest.title)}</h2><span class="jr-lv">Level ${
      quest.level
    }</span></div>
      <p class="jr-meta">Chapter ${['I', 'II', 'III', 'IV', 'V'][quest.chapter - 1]} · ${esc(
      CHAPTERS[quest.chapter],
    )} · ${typesOf(quest).join(', ')}</p>
      <p class="jr-status ${st}">${esc(status)}</p>
      ${story ? `<p class="jr-story">${esc(story)}</p>` : ''}
      <h4>Objectives</h4><ol class="jr-steps">${steps}</ol>
      ${rewardHtml(id, p, potionIcon)}
      <p class="jr-who">${quest.auto ? 'Starts by itself' : `Given by ${esc(npcName(quest.from))}`} · ${
      quest.to ? `hand in to ${esc(npcName(quest.to))}` : 'completes by itself'
    }</p>
      ${st === 'active' || st === 'ready' || st === 'offer' ? `<button class="jr-map">Show on map</button>` : ''}`;
  }
  function open(on = !S.open, id) {
    S.open = on;
    element.classList.toggle('open', on);
    if (id) S.sel = id;
    render();
  }
  element.addEventListener('click', event => {
    if (event.target === element || event.target.closest('.jr-x')) return open(false);
    const q = event.target.closest('[data-q]');
    if (q) {
      S.sel = q.dataset.q;
      render();
      return;
    }
    if (event.target.closest('[data-tog]')) {
      S.showDone = !S.showDone;
      render();
      return;
    }
    if (event.target.closest('.jr-map')) {
      open(false);
      onShowMap(S.sel);
    }
  });
  return { open: id => open(true, id), close: () => open(false), toggle: () => open(), isOpen: () => S.open, render };
}

function darkJournal({ el: element, player, potionIcon, onShowMap, tracked, onTrack }) {
  element.className = 'jr2';
  element.innerHTML = `<div class="jr-frame"><div class="jr2-head"><img class="jr2-crest" src="/img/quests/journal.webp" alt=""><b>Quest Journal</b><i class="jr2-sep"></i><span class="jr2-count"></span><span class="jr2-bar"><u></u></span><button class="jr-x" title="Close (J or Esc)">✕</button></div>
    <div class="jr2-body"><div class="jr2-side"><label class="jr2-search">${SVG.search}<input type="text" placeholder="Search quests…" spellcheck="false"></label><div class="jr2-list"></div></div><div class="jr2-detail"></div></div></div>`;
  document.body.appendChild(element);
  const $ = s => element.querySelector(s);
  const S = { open: false, sel: null, fold: { offer: false, done: true }, q: '' };
  // the main story and the side missions apart: g.main is the story's current mission (under way or offered), g.active
  // the side missions under way, g.offer the side missions you can take
  const groups = p => {
    const g = { main: [], active: [], offer: [], done: [] };
    for (const id of ACT1) {
      const st = questState(p, id);
      const main = QUESTS[id].main;
      if (st === 'done') {
        g.done.push(id);
      } else if (main && (st === 'active' || st === 'ready' || st === 'offer')) {
        g.main.push(id);
      } else if (st === 'active' || st === 'ready') {
        g.active.push(id);
      } else if (st === 'offer') g.offer.push(id);
    }
    return g;
  };
  const counted = s => stepGoal(s) > 1 || s.type === 'kill' || s.type === 'loot';
  function render() {
    if (!S.open) return;
    const p = player();
    const g = groups(p);
    if (!S.sel || !ACT1.includes(S.sel) || questState(p, S.sel) === 'locked') {
      S.sel = g.main[0] || g.active[0] || g.offer[0] || g.done[g.done.length - 1] || null;
    }
    $('.jr2-count').textContent = `${g.done.length} / ${ACT1.length} completed`;
    $('.jr2-bar u').style.width = ((g.done.length / ACT1.length) * 100).toFixed(1) + '%';
    // the list: searching shows every match, folded or not
    const q = S.q.trim().toLowerCase();
    const hit = id => !q || QUESTS[id].title.toLowerCase().includes(q);
    const sub = (id, Q, st) => {
      if (st === 'ready') return '<em class="ok">Ready to turn in</em>';
      if (st === 'active') {
        const s = stepOf(p, id);
        const goal = stepGoal(s);
        const n = p.qstate[id]?.n || 0;
        return esc(s.text) + (counted(s) ? ` · ${Math.min(n, goal)} / ${goal}` : '');
      }
      if (st === 'offer') {
        return Q.auto ? 'Starts by itself' : `${esc(npcName(Q.from))} · level ${Q.level}`;
      }
      return 'Completed';
    };
    const row = id => {
      const quest = QUESTS[id];
      const st = questState(p, id);
      const on = S.sel === id;
      return `<button class="jr2-q ${st}${quest.main ? ' main' : ' side'}${
        on ? ' on' : ''
      }" data-q="${id}"><i class="jr2-pin">${on ? SVG.pin : ''}</i><span><b>${esc(quest.title)}${
        tracked() === id ? '<em class="jr2-trk" title="Tracked">' + SVG.pin + '</em>' : ''
      }</b><small>${sub(id, quest, st)}</small></span></button>`;
    };
    const sec = (key, label, ids, foldable) => {
      const list = ids.filter(hit);
      const open = q || !foldable || !S.fold[key];
      return `<h4 class="${foldable ? 'fold' : ''}${open ? ' open' : ''}" data-fold="${foldable ? key : ''}">${
        foldable ? SVG.tri : ''
      }<span>${label} · ${list.length}</span><i></i></h4>${
        open
          ? list.map(row).join('') ||
            (key === 'active' && !q
              ? '<p class="jr2-none">Nothing under way. Look for a gold beam over someone in town.</p>'
              : '')
          : ''
      }`;
    };
    // the main story: its mission now, or (between missions, or above level) where the last one sent you
    const nm = nextMain(p);
    const lastMain = MAIN.filter(id => p.quests?.[id]).pop();
    const waitLine =
      !g.main.length && nm && !q
        ? `<p class="jr2-none jr2-next"><b>Next in the story: ${esc(QUESTS[nm].title)}</b> · level ${QUESTS[nm].level}${
            lastMain && QUESTS[lastMain].next ? `<br>${esc(QUESTS[lastMain].next)}` : ''
          }</p>`
        : '';
    $('.jr2-list').innerHTML =
      sec('main', 'Main story', g.main, false) +
      waitLine +
      sec('active', 'Side missions', g.active, false).replace(/<p class="jr2-none">[^<]*<\/p>/, '') +
      sec('offer', 'Side missions available', g.offer, true) +
      sec('done', 'Completed', g.done, true);
    const id = S.sel;
    if (!id) {
      $('.jr2-detail').innerHTML = '<p class="jr2-none">No quests yet.</p>';
      return;
    }
    // the quest
    const quest = QUESTS[id];
    const st = questState(p, id);
    let cur;
    if (st === 'active') {
      cur = p.qstate[id]?.s ?? 0;
    } else if (st === 'ready' || st === 'done') {
      cur = quest.steps.length;
    } else {
      cur = -1;
    }
    const to = quest.to ? npcName(quest.to) : '';
    const bar = {
      ready: ['ok', SVG.check, 'Ready to turn in', `Return to ${to}`],
      active: [
        'go',
        SVG.pin,
        'In progress',
        (() => {
          const s = stepOf(p, id);
          return s ? stepParts(s)[0] : ''; // none left once it is ready to hand in
        })(),
      ],
      offer: [
        'new',
        SVG.pin,
        'Available',
        quest.auto ? 'Starts by itself' : `Offered by ${npcName(quest.from)} · accept it from them`,
      ],
      done: ['done', SVG.check, 'Completed', to ? `Handed in to ${to}` : 'Done'],
    }[st];
    let story;
    if (st === 'offer') {
      story = quest.offer?.[0];
    } else if (st === 'done') {
      story = quest.turnIn?.[quest.turnIn.length - 1];
    } else {
      story = quest.active || quest.offer?.[0];
    }
    const steps =
      quest.steps
        .map((step, index) => {
          const [t, small] = stepParts(step);
          const goal = stepGoal(step);
          let n;
          if (index < cur) {
            n = goal;
          } else if (index === cur) {
            n = Math.min(p.qstate[id]?.n || 0, goal);
          } else {
            n = 0;
          }
          let k;
          if (index < cur) {
            k = 'done';
          } else if (index === cur) {
            k = 'now';
          } else {
            k = 'later';
          }
          let hint;
          if (index !== cur) {
            hint = '';
          } else if (step.type === 'arms') {
            hint = `${armsProgressText(p)} · ${step.hint}`;
          } else {
            hint = step.hint || '';
          }
          return `<div class="jr2-obj ${k}"><i class="jr2-box">${
            k === 'done' ? SVG.check : k === 'now' ? SVG.pin : ''
          }</i><span><b>${esc(t)}</b>${
            small || hint ? `<small>${esc([small, hint].filter(Boolean).join(' · '))}</small>` : ''
          }</span><em>${counted(step) && k !== 'later' ? `${n} / ${goal}` : k === 'now' ? 'Next step' : ''}</em></div>`;
        })
        .join('') +
      (st === 'ready' && to
        ? `<div class="jr2-obj now"><i class="jr2-box">${SVG.pin}</i><span><b>Return to ${esc(
            to,
          )}</b></span><em>Next step</em></div>`
        : '');
    const reward = quest.reward;
    const items = reward.items
      .map((r, index) => {
        const item = questRewardItem(p, id, index);
        const potion = item.slot === 'potion';
        const stone = item.slot === 'stone';
        let url;
        if (potion) {
          url = null;
        } else if (stone) {
          url = `/img/items/${item.base}stone.png`;
        } else {
          url = itemIconUrl(item.base, item.lvl, item.rarity, p.cls, item);
        }
        return `<div class="qr-item jr2-item r${item.rarity}" data-rq="${id}" data-ri="${index}"><span class="qr-pic">${
          url ? `<img src="${url}" alt="">` : potionIcon(item.base)
        }</span><span><b class="rar r${item.rarity}">${esc(item.name)}</b><small>${
          potion || stone ? `×${item.qty}${stone ? ' · crafting stone' : ''}` : `Item level ${item.lvl}`
        }</small></span></div>`;
      })
      .join('');
    let who;
    if (st === 'offer') {
      if (quest.auto) {
        who = 'Starts by itself';
      } else {
        who = `Offered by <b>${esc(npcName(quest.from))}</b>`;
      }
    } else if (st === 'done') {
      if (to) {
        who = `Handed in to <b>${esc(to)}</b>`;
      } else {
        who = 'Completed';
      }
    } else if (to) {
      who = `Hand in to <b>${esc(to)}</b>`;
    } else {
      who = 'Completes by itself';
    }
    const live = st === 'active' || st === 'ready';
    const trk = tracked() === id;
    $('.jr2-detail').innerHTML = `<div class="jr2-banner" style="background-image:url(${bannerOf(
      id,
      quest,
    )})"><span class="jr2-lv">Level ${quest.level}</span><h2>${esc(quest.title)}</h2><p>${
      quest.main ? 'Main story' : `Side mission${quest.at ? ' · ' + esc(quest.at) : ''}`
    } · Chapter ${ROMAN[quest.chapter - 1]} · ${esc(CHAPTERS[quest.chapter])} · ${typesOf(quest).join(', ')}</p></div>
      <div class="jr2-in">
        <div class="jr2-status ${bar[0]}"><i>${bar[1]}</i><span><b>${bar[2]}</b><small>${esc(
      bar[3],
    )}</small></span></div>
        ${story ? `<p class="jr2-story">${esc(story)}</p>` : ''}
        <h4 class="jr2-h">Objectives<i></i></h4>${steps}
        <h4 class="jr2-h">Rewards<i></i></h4>
        <div class="jr2-chips">${
          reward.gold
            ? `<span class="jr2-chip"><img src="/img/stats/gold.webp" alt="">${reward.gold.toLocaleString(
                'en-GB',
              )} Gold</span>`
            : ''
        }<span class="jr2-chip">${SVG.xp}${reward.xp.toLocaleString('en-GB')} XP</span>${lastingRewards(reward)
      .map(bonus => `<span class="jr2-chip"><img src="/img/stats/stamina.webp" alt="">${esc(bonus)}</span>`)
      .join('')}${(M =>
      `${M?.scrap ? `<span class="jr2-chip mat"><i class="scrap"></i>${M.scrap} Iron Scrap</span>` : ''}${
        M?.gstone
          ? `<span class="jr2-chip mat"><i class="gst"></i>${M.gstone} Golden Stone${M.gstone > 1 ? 's' : ''}</span>`
          : ''
      }`)(questMats(p, id))}</div>
        ${items ? `<div class="jr2-items">${items}</div>` : ''}
      </div>
      <div class="jr2-foot"><i>${SVG.pin}</i><span>${who}</span>${
      st !== 'done' ? '<button class="jr2-map">Show on map</button>' : ''
    }${
      live
        ? `<button class="jr2-track${trk ? ' on' : ''}">${
            trk ? SVG.check + 'Tracking' : SVG.pin + 'Track quest'
          }</button>`
        : ''
    }</div>`;
  }
  function open(on = !S.open, id) {
    S.open = on;
    element.classList.toggle('open', on);
    if (id) S.sel = id;
    if (on) place(pos);
    render();
  }
  element.addEventListener('click', event => {
    if (dragged) {
      dragged = false;
      return;
    }
    if (event.target === element || event.target.closest('.jr-x')) return open(false);
    const q = event.target.closest('[data-q]');
    if (q) {
      S.sel = q.dataset.q;
      render();
      return;
    }
    const f = event.target.closest('[data-fold]');
    if (f?.dataset.fold) {
      S.fold[f.dataset.fold] = !S.fold[f.dataset.fold];
      render();
      return;
    }
    if (event.target.closest('.jr2-map')) {
      open(false);
      onShowMap(S.sel);
      return;
    }
    if (event.target.closest('.jr2-track')) {
      onTrack(tracked() === S.sel ? null : S.sel);
      render();
    }
  });
  // moving it: drag the header to move the journal anywhere on screen; where you leave it is remembered in this browser
  // (rh-jrpos), and a double-click on the header puts it back in the middle
  const frame = $('.jr-frame');
  const head = $('.jr2-head');
  const POS = 'rh-jrpos';
  const clamp = (x, y) => [
    Math.max(80 - frame.offsetWidth, Math.min(uiWidth() - 80, x)),
    Math.max(0, Math.min(uiHeight() - 60, y)),
  ];
  const place = p => {
    if (!p) {
      frame.classList.remove('moved');
      frame.style.left = frame.style.top = '';
      return;
    }
    const [x, y] = clamp(...placeFromSave(p, frame));
    frame.classList.add('moved');
    frame.style.left = x + 'px';
    frame.style.top = y + 'px';
  };
  let pos = null;
  let dragged = false;
  try {
    pos = JSON.parse(localStorage.getItem(POS) || 'null');
  } catch {}
  head.title = 'Drag to move · double-click to put it back in the middle';
  head.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button, input')) return;
    event.preventDefault();
    const bounds = frame.getBoundingClientRect();
    const ox = event.clientX - bounds.left;
    const oy = event.clientY - bounds.top;
    const sx = event.clientX;
    const sy = event.clientY;
    frame.classList.add('moved', 'dragging');
    const mv = event => {
      const [x, y] = clamp(toUi(event.clientX - ox), toUi(event.clientY - oy));
      frame.style.left = x + 'px';
      frame.style.top = y + 'px';
    };
    // a drag let go over the dark backdrop isn't a click on it (that would close the journal)
    const up = event => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      frame.classList.remove('dragging');
      dragged = Math.hypot(event.clientX - sx, event.clientY - sy) > 3;
      pos = placeToSave(frame);
      try {
        localStorage.setItem(POS, JSON.stringify(pos));
      } catch {}
    };
    mv(event);
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
  });
  head.addEventListener('dblclick', event => {
    if (event.target.closest('button, input')) return;
    pos = null;
    try {
      localStorage.removeItem(POS);
    } catch {}
    place(null);
  });
  addEventListener('resize', () => {
    if (S.open && pos) place(pos);
  });
  $('.jr2-search input').addEventListener('input', event => {
    S.q = event.target.value;
    render();
  });
  $('.jr2-search input').addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.target.blur();
    }
  });
  return { open: id => open(true, id), close: () => open(false), toggle: () => open(), isOpen: () => S.open, render };
}
