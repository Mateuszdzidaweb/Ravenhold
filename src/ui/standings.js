// The Leaderboard window (L), with two tabs: the ranking of every character on this server (server/leaderboard.js), and
// the statistics of your own (shared/records.js). game-ui/windows.js makes the window and calls render(body) while it is open.
import { ACT1, lastingStats } from '../../shared/quests.js';
import { CLASSES, STAT_LABEL, pathCol, pathName } from '../../shared/skills.js';

const REFRESH_AFTER = 30_000; // milliseconds: the server reads the ranking no more often than this

const TABS = [
  ['ranking', 'Leaderboard'],
  ['record', 'My statistics'],
];

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

const escapeHtml = text => String(text ?? '').replace(/[&<>"']/g, character => ESCAPES[character]);
const inWords = number => (number || 0).toLocaleString('en-GB');

const STATISTICS = [
  [
    'Battle',
    [
      ['Monsters killed', '/img/stats/offence.webp', player => inWords(player.kills)],
      ['Elites slain', '/img/stats/star.webp', player => inWords(player.record.elites)],
      ['Bosses slain', '/img/hud/character.webp', player => inWords(player.record.bosses)],
      ['Deaths', '/img/stats/life.webp', player => inWords(player.record.deaths)],
    ],
  ],
  [
    'Exploration',
    [
      ['Chests opened', '/img/stats/gold.webp', player => inWords(player.record.chests)],
      ['Rift Stones destroyed', '/img/stats/rarity.webp', player => inWords(player.record.stones)],
      ['Dungeons completed', '/img/hud/town.webp', player => inWords(player.record.dungeons)],
    ],
  ],
  [
    'Journey',
    [
      ['Quests completed', '/img/hud/quests.webp', player => `${questsDone(player)} / ${ACT1.length}`],
      ['Bounties fulfilled', '/img/hud/pvp.webp', player => inWords(player.bounty?.done)],
      ['Bonuses for good', '/img/stats/stamina.webp', player => bonusesInWords(player)],
      ['Time played', '/img/stats/duration.webp', player => timePlayed(player.played)],
    ],
  ],
];

// `isOnline` tells whether there is a server to ask; `getPlayer` gives your own character as the server last sent it.
export function createStandings({ send, isOnline, getPlayer }) {
  let tab = 'ranking';
  let ranking = null;
  let askedAt = -Infinity;
  let shownMarkup = '';

  function refresh() {
    if (!isOnline() || performance.now() - askedAt < REFRESH_AFTER) return;
    askedAt = performance.now();
    send({ t: 'ranks' });
  }

  function render(body) {
    refresh();
    const content = tab === 'ranking' ? rankingMarkup(ranking, isOnline()) : recordMarkup(getPlayer(), ranking?.mine);
    const markup = tabsMarkup(tab) + content;
    if (markup === shownMarkup && body.firstChild) return;

    const scrolledTo = body.querySelector('.st-list')?.scrollTop || 0;
    shownMarkup = markup;
    body.innerHTML = markup;
    const list = body.querySelector('.st-list');
    if (list) list.scrollTop = scrolledTo;

    for (const button of body.querySelectorAll('[data-tab]')) {
      button.onclick = () => {
        tab = button.dataset.tab;
        render(body);
      };
    }
  }

  return {
    render,
    receive(message) {
      ranking = message;
    },
  };
}

function tabsMarkup(openTab) {
  const buttons = TABS.map(([id, label]) => {
    return `<button class="st-tab${id === openTab ? ' on' : ''}" data-tab="${id}">${label}</button>`;
  });
  return `<div class="st-tabs">${buttons.join('')}</div>`;
}

function rankingMarkup(ranking, isOnline) {
  if (!isOnline) {
    return '<p class="st-note">The leaderboard is for the online game. This one is running on its own, offline.</p>';
  }
  if (!ranking) return '<p class="st-note">Reading the ranking…</p>';

  const { rows, total, mine } = ranking;
  const isListed = mine && rows.some(row => row.rank === mine.rank);
  const rowsMarkup = rows.map(row => rowMarkup(row, row.rank === mine?.rank)).join('');
  const ownPlace = mine && !isListed ? `<div class="st-own">${rowMarkup(mine, true)}</div>` : '';
  return `
    <div class="st-row st-head"><span>Rank</span><span>Name</span><span>Class</span><span>Path</span><span>Level</span></div>
    <div class="st-list">${rowsMarkup}</div>
    ${ownPlace}
    <p class="st-note">${summary(rows.length, total)} Ranked by level, then by experience.</p>`;
}

function summary(shownCount, total) {
  if (total > shownCount) {
    return `The first ${shownCount} of ${inWords(total)} characters on this server.`;
  }
  return total === 1 ? 'One character on this server.' : `All ${total} characters on this server.`;
}

function rowMarkup({ rank, name, cls, level, paths, online }, isMine) {
  const classes = ['st-row', rank <= 3 ? `st-top${rank}` : '', isMine ? 'mine' : ''].join(' ');
  const dot = online ? '<i class="st-on" title="Playing now"></i>' : '';
  return `<div class="${classes}">
    <b class="st-rank">${inWords(rank)}</b>
    <span class="st-name">${escapeHtml(name)}${dot}</span>
    <span>${escapeHtml(CLASSES[cls]?.name || cls)}</span>
    <span>${pathsMarkup(paths)}</span>
    <b class="st-level">${level}</b>
  </div>`;
}

function pathsMarkup(paths) {
  if (!paths.length) {
    return '<em class="st-none" title="A path is chosen from level 2">None yet</em>';
  }
  return paths.map(path => `<span style="color:${pathCol(path)}">${escapeHtml(pathName(path))}</span>`).join(' · ');
}

function recordMarkup(player, place) {
  if (!player?.record) return '<p class="st-note">Your statistics are on their way…</p>';
  const sections = STATISTICS.map(([title, rows]) => {
    const rowsMarkup = rows.map(
      ([label, picture, valueOf]) => `
      <div class="st-stat"><img src="${picture}" alt="" draggable="false"><span>${label}</span><b>${valueOf(
        player,
      )}</b></div>`,
    );
    return `<section><h5>${title}</h5>${rowsMarkup.join('')}</section>`;
  });
  const rank = place ? ` · rank ${inWords(place.rank)}` : '';
  return `
    <p class="st-who"><b>${escapeHtml(player.name)}</b>Level ${player.level} ${escapeHtml(
    CLASSES[player.cls]?.name,
  )}${rank}</p>
    <div class="st-record">${sections.join('')}</div>`;
}

function questsDone(player) {
  return ACT1.filter(id => player.quests?.[id]).length;
}

// What finished quests have given for good: "+5% Movement Speed".
function bonusesInWords(player) {
  const bonuses = Object.entries(lastingStats(player));
  return bonuses.map(([stat, amount]) => STAT_LABEL[stat](amount)).join(', ') || 'None yet';
}

function timePlayed(seconds = 0) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${inWords(hours)} h ${minutes % 60} min` : `${minutes} min`;
}
