// The Social window (G; 14 Dec 2026, docs/design/social.md): tabs for your party, your friends and the channels.
// game-ui.js makes the window and calls render(body) while it's open; what it shows comes from getSocial() (main.js).
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createSocial({ send, getSocial }) {
  let tab = 'channels';
  const TABS = [['channels', 'Channels']];
  function channels(S) {
    if (!S.myCh) return '<p class="so-empty">Channels are for the online game. This one is running on its own, offline.</p>';
    const rows = S.chList.map(([n, k]) => {
      const mine = n === S.myCh, full = k >= S.chCap, fill = Math.min(100, Math.round(k / S.chCap * 100));
      return `<div class="so-ch${mine ? ' mine' : ''}"><b>Channel ${n}</b><span class="so-bar"><i style="width:${fill}%"></i></span><span class="so-n">${k} / ${S.chCap}</span>${
        mine ? '<em>You are here</em>' : full ? '<em class="full">Full</em>' : `<button class="so-btn" data-ch="${n}">Join</button>`}</div>`; }).join('');
    return `<p class="so-note">Each channel is its own copy of Ravenhold and the wilds: its own creatures, chests and players, up to ${S.chCap}. A party always plays in one channel together.</p>
      <div class="so-list">${rows}</div>
      <p class="so-foot">Change channel in Ravenhold or the wilds, out of a fight. Your character, bag and stash come with you.</p>`;
  }
  return {
    render(body) {
      const S = getSocial();
      body.innerHTML = `<div class="so-tabs">${TABS.map(([k, l]) => `<button class="so-tab${k === tab ? ' on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
        <div class="so-body">${tab === 'channels' ? channels(S) : ''}</div>`;
      body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; this.render(body); });
      body.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => send({ t: 'channel', to: +b.dataset.ch }));
    },
    esc,
  };
}
