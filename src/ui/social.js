// The Social window (G; 14 Dec 2026, docs/design/social.md): tabs for your party, your friends and the channels.
// game-ui.js makes the window and calls render(body) while it's open; what it shows comes from getSocial() (main.js).
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createSocial({ send, getSocial }) {
  let tab = 'party', typed = '';
  const TABS = [['party', 'Party'], ['channels', 'Channels']];
  const CLS = { warrior: 'Warrior', archer: 'Archer' };
  function party(S) {
    const P = S.party, lead = P && P.lead === S.myId, max = 4;
    let h = '';
    if (P) {
      h += `<div class="so-list">${P.members.map(m => `<div class="so-mem${m.id === S.myId ? ' mine' : ''}${m.away ? ' away' : ''}">
        <b>${m.id && m.id === P.lead ? '<i class="so-crown" title="Leads the party">\u2654</i>' : ''}${esc(m.name)}</b>
        <span class="so-sub">${CLS[m.cls] || ''} · level ${m.lv}${m.away ? ' · away' : m.ch && m.ch !== S.myCh ? ` · channel ${m.ch}` : ''}</span>
        ${lead && m.id !== S.myId ? `<span class="so-acts">${m.away ? '' : `<button class="so-btn sm" data-lead="${esc(m.id)}" title="Make them the leader">Lead</button>`}<button class="so-btn sm" data-kick="${esc(m.id || '')}" data-kname="${esc(m.name)}" title="Remove from the party">Remove</button></span>` : ''}
      </div>`).join('')}</div>
      <div class="so-row"><button class="so-btn" data-leave>Leave the party</button><span class="so-sub">${P.members.length} / ${max}</span></div>`;
    } else h += '<p class="so-note">Play together: a party of up to four shares the experience of every kill near them and each other\'s quest kills, can\'t hurt each other, and always plays in one channel. Chat to your party with <b>/p</b> in the chat line.</p>';
    if (!P || (lead && P.members.length < max)) {
      h += `<h5 class="so-h">Invite</h5><form class="so-inv"><input name="n" maxlength="20" placeholder="A character's name" autocomplete="off"><button class="so-btn">Invite</button></form>`;
      h += S.nearby.length ? `<div class="so-list">${S.nearby.map(p => `<div class="so-mem"><b>${esc(p.n)}</b><span class="so-sub">${CLS[p.cls] || ''} · level ${p.lv} · ${Math.round(p.d)} m</span><span class="so-acts"><button class="so-btn sm" data-inv="${esc(p.id)}">Invite</button></span></div>`).join('')}</div>`
        : '<p class="so-foot">No one else is near you. Invite someone by name: they can be in any channel.</p>';
    }
    return h;
  }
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
      const S = getSocial(), hadFocus = document.activeElement?.closest?.('.so-inv') != null;   // (it's redrawn once a second: keep what's being typed)
      body.innerHTML = `<div class="so-tabs">${TABS.map(([k, l]) => `<button class="so-tab${k === tab ? ' on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>
        <div class="so-body">${tab === 'channels' ? channels(S) : party(S)}</div>`;
      body.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; this.render(body); });
      body.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => send({ t: 'channel', to: +b.dataset.ch }));
      body.querySelectorAll('[data-inv]').forEach(b => b.onclick = () => send({ t: 'party', op: 'invite', id: b.dataset.inv }));
      body.querySelectorAll('[data-kick]').forEach(b => b.onclick = () => send({ t: 'party', op: 'kick', id: b.dataset.kick || null, name: b.dataset.kname }));
      body.querySelectorAll('[data-lead]').forEach(b => b.onclick = () => send({ t: 'party', op: 'lead', id: b.dataset.lead }));
      body.querySelector('[data-leave]')?.addEventListener('click', () => send({ t: 'party', op: 'leave' }));
      const f = body.querySelector('.so-inv'); if (f) { const inp = f.querySelector('input'); inp.value = typed; inp.oninput = () => { typed = inp.value; };
        if (hadFocus) { inp.focus(); inp.setSelectionRange(typed.length, typed.length); }
        f.onsubmit = e => { e.preventDefault(); const n = inp.value.trim(); if (n) send({ t: 'party', op: 'invite', name: n }); typed = ''; inp.value = ''; }; }
    },
    esc,
  };
}

// The party frames (on the left, a third of the way down) and an invitation's Accept / Decline box. update(party) when the
// party changes; tick() every frame refreshes the health bars from what the world view has of each member.
export function createPartyUI({ send, viewOf, myId }) {
  const root = document.createElement('div'); root.id = 'partyframes'; document.body.appendChild(root);
  const box = document.createElement('div'); box.id = 'pinvite'; document.body.appendChild(box);
  let rows = [], inviteT = 0;
  return {
    update(P) {
      root.innerHTML = ''; rows = [];
      if (!P) return;
      for (const m of P.members) { if (m.id === myId()) continue;
        const el = document.createElement('div'); el.className = 'pf' + (m.away ? ' away' : '');
        el.innerHTML = `<div class="pf-n">${m.id === P.lead ? '<i>\u2654</i>' : ''}${esc(m.name)}<span>${m.lv}</span></div><div class="pf-hp"><i></i></div><div class="pf-sub"></div>`;
        root.appendChild(el); rows.push({ m, el, bar: el.querySelector('.pf-hp i'), sub: el.querySelector('.pf-sub'), last: '' }); }
    },
    tick() {
      for (const r of rows) {
        const v = r.m.id && viewOf(r.m.id), d = v?.d, hp = d && d.mhp ? Math.max(0, Math.min(1, d.hp / d.mhp)) : null;
        const sub = r.m.away ? 'away' : !v ? (r.m.ch ? `channel ${r.m.ch}` : '') : d.hp <= 0 ? 'fallen' : d.f ? 'far away' : '';
        const key = `${hp?.toFixed(2)}|${sub}`; if (key === r.last) continue; r.last = key;
        r.bar.style.width = hp == null ? '0%' : (hp * 100).toFixed(1) + '%'; r.sub.textContent = sub; r.el.classList.toggle('dead', !!d && d.hp <= 0);
      }
      if (inviteT && performance.now() > inviteT) { box.classList.remove('on'); inviteT = 0; }
    },
    invite(m) {
      box.innerHTML = `<div><b>${esc(m.from)}</b> invites you to their party</div><div class="pi-b"><button class="so-btn" data-a>Accept</button><button class="so-btn" data-d>Decline</button></div>`;
      box.classList.add('on'); inviteT = performance.now() + (m.s || 30) * 1000;
      const done = op => { send({ t: 'party', op }); box.classList.remove('on'); inviteT = 0; };
      box.querySelector('[data-a]').onclick = () => done('accept'); box.querySelector('[data-d]').onclick = () => done('decline');
    },
  };
}
