// Quests in the HUD: the reward preview shown before you accept a quest (and when you hand it in), and the quest
// journal window (J): every quest under way, on offer and done, with its story, objectives, progress and rewards.
import { QUESTS, ACT1, QUEST_NPCS, CHAPTERS, questState, stepOf, stepGoal, questRewardItem } from '../../shared/quests.js';
import { BASES, RARITY, POTIONS } from '../../shared/items.js';
import { itemIconUrl } from '../../shared/item-icons.js';
import { objective, typesOf } from '../../tools/quest-text.mjs';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SLOT = { helmet: 'Helmet', body: 'Body Armour', gloves: 'Gloves', boots: 'Boots', amulet: 'Necklace', offhand: 'Shield' };
const npcName = id => QUEST_NPCS[id]?.name || '';

export function rewardHtml(id, p, potionIcon) {
  const R = QUESTS[id].reward;
  // the exact item you will get (hover it for its stats: src/main.js)
  const items = R.items.map((r, i) => { const it = questRewardItem(p, id, i), potion = it.slot === 'potion', url = potion ? null : itemIconUrl(it.base, it.lvl, it.rarity, p.cls, it);
    return `<div class="qr-item r${it.rarity}" data-rq="${id}" data-ri="${i}"><span class="qr-pic">${url ? `<img src="${url}" alt="">` : potionIcon(it.base)}</span><span><b class="rar r${it.rarity}">${esc(potion ? `${it.name} ×${it.qty}` : it.name)}</b>${potion ? '<small>Potion</small>' : `<small>Item level ${it.lvl}</small>`}</span></div>`; }).join('');
  return `<div class="qr"><div class="qr-head">Rewards</div><div class="qr-main"><span class="qr-gold"><i></i>${R.gold.toLocaleString('en-GB')} gold</span><span class="qr-xp"><i></i>${R.xp.toLocaleString('en-GB')} experience</span></div><div class="qr-items">${items}</div></div>`;
}
export const objectivesHtml = id => `<ul class="qo-list">${QUESTS[id].steps.map(s => `<li>${esc(objective(s))}</li>`).join('')}</ul>`;

export function createQuestJournal({ player, potionIcon, onShowMap }) {
  const el = document.createElement('div'); el.id = 'journal';
  el.innerHTML = `<div class="jr-frame"><div class="jr-head"><b>Quest Journal</b><span class="jr-count"></span><button class="jr-x" title="Close (J or Esc)">✕</button></div>
    <div class="jr-body"><div class="jr-list"></div><div class="jr-detail"></div></div></div>`;
  document.body.appendChild(el);
  const $ = s => el.querySelector(s);
  const S = { open: false, sel: null, showDone: false };
  const groups = p => {
    const g = { active: [], offer: [], done: [] };
    for (const id of ACT1) { const st = questState(p, id); if (st === 'active' || st === 'ready') g.active.push(id); else if (st === 'offer') g.offer.push(id); else if (st === 'done') g.done.push(id); }
    return g;
  };
  function render() {
    if (!S.open) return; const p = player(), g = groups(p);
    if (!S.sel || !ACT1.includes(S.sel) || questState(p, S.sel) === 'locked') S.sel = g.active[0] || g.offer[0] || g.done[g.done.length - 1] || null;
    $('.jr-count').textContent = `${g.done.length} of ${ACT1.length} done`;
    const row = (id, tag) => { const Q = QUESTS[id], st = questState(p, id);
      return `<button class="jr-q ${S.sel === id ? 'on' : ''} ${st}" data-q="${id}"><span class="jr-t">${esc(Q.title)}</span><span class="jr-s">${tag(id, Q, st)}</span></button>`; };
    const progress = (id, Q, st) => { if (st === 'ready') return `<em class="ok">Return to ${esc(npcName(Q.to))}</em>`; const s = stepOf(p, id), goal = stepGoal(s), n = p.qstate[id]?.n || 0; return esc(s.text) + (goal > 1 ? ` ${Math.min(n, goal)}/${goal}` : ''); };
    $('.jr-list').innerHTML = `
      <h4>In progress <i>${g.active.length}</i></h4>${g.active.map(id => row(id, progress)).join('') || '<p class="jr-none">Nothing under way. Look for a gold beam over someone in town.</p>'}
      <h4>Available <i>${g.offer.length}</i></h4>${g.offer.map(id => row(id, (id, Q) => QUESTS[id].auto ? 'Starts by itself' : `${esc(npcName(Q.from))} · level ${Q.level}`)).join('') || '<p class="jr-none">No new work right now.</p>'}
      <h4 class="jr-tog" data-tog="1">Completed <i>${g.done.length}</i><span>${S.showDone ? '▾' : '▸'}</span></h4>${S.showDone ? g.done.map(id => row(id, () => 'Done')).join('') : ''}`;
    const id = S.sel; if (!id) { $('.jr-detail').innerHTML = '<p class="jr-none">No quests yet.</p>'; return; }
    const Q = QUESTS[id], st = questState(p, id), cur = st === 'active' ? (p.qstate[id]?.s ?? 0) : st === 'ready' || st === 'done' ? Q.steps.length : -1;
    const steps = Q.steps.map((s, i) => { const goal = stepGoal(s), n = i === cur ? (p.qstate[id]?.n || 0) : 0;
      return `<li class="${i < cur ? 'done' : i === cur ? 'now' : ''}"><span>${esc(objective(s))}</span>${i === cur && goal > 1 ? `<b>${Math.min(n, goal)}/${goal}</b>` : i < cur ? '<b>✓</b>' : ''}${i === cur && s.hint ? `<small>${esc(s.hint)}</small>` : ''}</li>`; }).join('');
    const status = { active: 'In progress', ready: `Complete — return to ${npcName(Q.to)}`, offer: Q.auto ? 'Starts by itself' : `Offered by ${npcName(Q.from)}`, done: 'Completed' }[st];
    const story = st === 'offer' ? Q.offer?.join(' ') : st === 'done' ? Q.turnIn?.join(' ') : Q.active || Q.offer?.[0];
    $('.jr-detail').innerHTML = `<div class="jr-title"><h2>${esc(Q.title)}</h2><span class="jr-lv">Level ${Q.level}</span></div>
      <p class="jr-meta">Chapter ${['I', 'II', 'III', 'IV', 'V'][Q.chapter - 1]} · ${esc(CHAPTERS[Q.chapter])} · ${typesOf(Q).join(', ')}</p>
      <p class="jr-status ${st}">${esc(status)}</p>
      ${story ? `<p class="jr-story">${esc(story)}</p>` : ''}
      <h4>Objectives</h4><ol class="jr-steps">${steps}</ol>
      ${rewardHtml(id, p, potionIcon)}
      <p class="jr-who">${Q.auto ? 'Starts by itself' : `Given by ${esc(npcName(Q.from))}`} · ${Q.to ? `hand in to ${esc(npcName(Q.to))}` : 'completes by itself'}</p>
      ${st === 'active' || st === 'ready' || st === 'offer' ? `<button class="jr-map">Show on map</button>` : ''}`;
  }
  function open(on = !S.open, id) { S.open = on; el.classList.toggle('open', on); if (id) S.sel = id; render(); }
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('.jr-x')) return open(false);
    const q = e.target.closest('[data-q]'); if (q) { S.sel = q.dataset.q; render(); return; }
    if (e.target.closest('[data-tog]')) { S.showDone = !S.showDone; render(); return; }
    if (e.target.closest('.jr-map')) { open(false); onShowMap(S.sel); }
  });
  return { open: id => open(true, id), close: () => open(false), toggle: () => open(), isOpen: () => S.open, render };
}
