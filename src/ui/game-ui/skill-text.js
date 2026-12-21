// What a skill does, in words: its rank, its numbers at that rank and the next, and its gems' part. Used by the skill
// tooltips everywhere.
import { bookChance } from '../../../shared/books.js';
import { GEMS, NO_GEMS, gemDescFor, gemGradeName, gemId, gemLive, gemMods } from '../../../shared/gems.js';
import { itemName } from '../../../shared/items.js';
import {
  ACTIVE,
  M_RANK,
  POINT_RANKS,
  P_RANK,
  STAT_LABEL,
  maxRank,
  rankName,
  rankPower,
  skillMult,
  skillRadius,
} from '../../../shared/skills.js';
import { esc } from './dom.js';
import { uiState } from './ui-state.js';

const gemModsOf = skillId => gemMods(uiState.me?.gems?.[skillId], skillId);

// a skill's rank in words: 3 / 10, M4 / M10, Perfect
export function rankText(rank) {
  if (rank >= P_RANK) return 'Perfect';
  return rank >= M_RANK ? `${rankName(rank)} / M10` : `${rank} / 10`;
}

export function rankBadge(rank) {
  if (rank < M_RANK) return '';
  return `<i class="rk-badge${rank >= P_RANK ? ' p' : ''}">${rankName(rank)}</i>`;
}

function damageText(skillId, power, gems) {
  const { hits, arrows, kind } = ACTIVE[skillId];
  const percent = Math.round(skillMult(skillId, power) * gems.dmg * 100);
  let perArrow = '';
  if (arrows) perArrow = ` per arrow (${arrows + gems.proj})`;
  else if (gems.proj) perArrow = ' per arrow (2)';
  return `${percent}% weapon damage${hits ? ` ×${hits}` : ''}${perArrow}${kind === 'swarm' ? ' a bite' : ''}`;
}

function buffTexts({ buff, per }, power) {
  return Object.entries(buff || {}).map(([key, value]) => STAT_LABEL[key](Math.round(value * (1 + per * (power - 1)))));
}

// a swarm says how long it hunts, not its reach
function reachText(skillId, power, gems) {
  const { kind, zone } = ACTIVE[skillId];
  if (kind === 'swarm') return `hunts ${+(zone.dur * gems.zoneDur).toFixed(1)} s`;
  const radius = skillRadius(skillId, power);
  return radius == null ? '' : `radius ${+(radius * gems.area).toFixed(2)} m`;
}

// what a skill does at a rank: its damage or buff, its area, and the rest
function skillParts(skillId, rank) {
  const skill = ACTIVE[skillId];
  const gems = gemModsOf(skillId);
  const power = rankPower(rank);
  const { stun, execute, kind, range, leech } = skill;
  const parts = skill.mult ? [damageText(skillId, power, gems)] : buffTexts(skill, power);
  parts.push(reachText(skillId, power, gems));
  if (stun) parts.push(`stuns ${+(stun * (1 + (gems.concussion || 0))).toFixed(1)} s`);
  if (execute) parts.push(`double under ${Math.round((execute.below + (gems.headsman || 0)) * 100)}% life`);
  if (kind === 'charge') parts.push(`charges up to ${range} m`);
  if (leech) parts.push(`heals ${Math.round(leech * 100)}% of hits`);
  return parts.filter(Boolean);
}

function nextRankLabel(rank) {
  if (!rank) return 'At rank 1';
  if (rank >= M_RANK) return `At ${rankName(rank + 1)} (skill book, ${bookChance(rank)}% chance)`;
  return rank === POINT_RANKS - 1 ? 'At M1 (mastered)' : `At rank ${rank + 1}`;
}

// the next rank (or the first, if not learned yet): only what changes, as "now → next"
function nextRankHtml(skillId, rank, now) {
  if (rank >= maxRank(skillId)) return '';
  const next = skillParts(skillId, rank + 1);
  const changes = rank
    ? next.map((part, index) => (part === now[index] ? null : `${now[index]} → <b>${part}</b>`)).filter(Boolean)
    : next;
  if (!changes.length) return '';
  return `<div class="tsep"></div><div class="tnext"><span>${nextRankLabel(rank)}</span>${changes.join('<br>')}</div>`;
}

function gemsHtml(skillId) {
  if (gemModsOf(skillId) === NO_GEMS) return '';
  const gems = (uiState.me.gems[skillId] || []).filter(gem => gem && gemLive(gemId(gem)));
  const lines = gems.map(gem => {
    const name = `<b style="color:${GEMS[gemId(gem)].col}">${esc(itemName(gem))} ${gemGradeName(gem)}</b>`;
    return `${name}: ${esc(gemDescFor(gem, ACTIVE[skillId], skillId))}`;
  });
  return `<div class="tsep"></div><div class="tgem">${lines.join('<br>')}</div>`;
}

// a short film of the skill on a training field (public/vid/skills, tools/film-skills.mjs), fetched only when its
// tooltip opens
const filmHtml = skillId =>
  `<div class="tvid"><video src="/vid/skills/${skillId}.webm" autoplay muted loop playsinline onerror="this.parentNode.remove()"></video></div>`;

export function skillTip(skillId, showsFilm = false) {
  const { name, desc, mana, cd: cooldown } = ACTIVE[skillId];
  const gems = gemModsOf(skillId);
  const rank = uiState.me?.skills?.[skillId] || 0;
  const now = skillParts(skillId, Math.max(1, rank));
  const wait = cooldown ? ` · ${+(cooldown * gems.cd).toFixed(1)}s cooldown` : '';
  return `<div class="tskill">${showsFilm ? filmHtml(skillId) : ''}
    <div class="tn">${name}${rankBadge(rank)}</div>
    <div class="tr">Rank ${rankText(rank)} · ${Math.round(mana * gems.mana)} mana${wait}</div>
    ${gemsHtml(skillId)}
    <div class="tsep"></div><div class="ta">${desc}</div><div class="tb">${now.join(' · ')}</div>
    ${nextRankHtml(skillId, rank, now)}</div>`;
}
