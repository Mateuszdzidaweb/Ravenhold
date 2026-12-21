// The Social window (G, docs/design/social.md): tabs for your party, your friends and the channels. game-ui/windows.js makes
// the window and calls render(body) while it's open; what it shows comes from getSocial (main.js).
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]),
  );

const CLS = { warrior: 'Warrior', archer: 'Archer' };

export function createSocial({ send, getSocial }) {
  // sure: { user, until }, a Remove clicked once (the window redraws each second)
  let tab = 'party';
  let typed = '';
  let sure = null;
  const TABS = [
    ['party', 'Party'],
    ['friends', 'Friends'],
    ['channels', 'Channels'],
  ];
  function party(S) {
    const P = S.party;
    const lead = P && P.lead === S.myId;
    const max = 4;
    let h = '';
    if (P) {
      h += `<div class="so-list">${P.members
        .map(
          member => `<div class="so-mem${member.id === S.myId ? ' mine' : ''}${member.away ? ' away' : ''}">
        <b>${member.id && member.id === P.lead ? '<i class="so-crown" title="Leads the party">\u2654</i>' : ''}${esc(
            member.name,
          )}</b>
        <span class="so-sub">${CLS[member.cls] || ''} · level ${member.lv}${
            member.away ? ' · away' : member.ch && member.ch !== S.myCh ? ` · channel ${member.ch}` : ''
          }</span>
        ${
          lead && member.id !== S.myId
            ? `<span class="so-acts">${
                member.away
                  ? ''
                  : `<button class="so-btn sm" data-lead="${esc(member.id)}" title="Make them the leader">Lead</button>`
              }<button class="so-btn sm" data-kick="${esc(member.id || '')}" data-kname="${esc(
                member.name,
              )}" title="Remove from the party">Remove</button></span>`
            : ''
        }
      </div>`,
        )
        .join('')}</div>
      <div class="so-row"><button class="so-btn" data-leave>Leave the party</button><span class="so-sub">${
        P.members.length
      } / ${max}</span></div>`;
    } else {
      h +=
        '<p class="so-note">Play together: a party of up to four shares the experience of every kill near them and each other\'s quest kills, can\'t hurt each other, and always plays in one channel. Chat to your party with <b>/p</b> in the chat line.</p>';
    }
    if (!P || (lead && P.members.length < max)) {
      h += `<h5 class="so-h">Invite</h5><form class="so-inv"><input name="n" maxlength="20" placeholder="A character's name" autocomplete="off"><button class="so-btn">Invite</button></form>`;
      h += S.nearby.length
        ? `<div class="so-list">${S.nearby
            .map(
              p =>
                `<div class="so-mem"><b>${esc(p.n)}</b><span class="so-sub">${CLS[p.cls] || ''} · level ${
                  p.lv
                } · ${Math.round(p.d)} m</span><span class="so-acts"><button class="so-btn sm" data-inv="${esc(
                  p.id,
                )}">Invite</button></span></div>`,
            )
            .join('')}</div>`
        : '<p class="so-foot">No one else is near you. Invite someone by name: they can be in any channel.</p>';
    }
    return h;
  }
  function friends(S) {
    if (!S.myCh) return '<p class="so-empty">Friends are for the online game.</p>';
    if (!S.friends) {
      return '<p class="so-note">Friends are kept on an account. Log in (or make an account on the title screen) to add friends and see when they play.</p>';
    }
    const L = S.friends;
    const on = L.filter(f => f.on).length;
    let h = `<form class="so-inv"><input name="n" maxlength="20" placeholder="Add a friend: their character's name" autocomplete="off"><button class="so-btn">Add</button></form>`;
    h += L.length
      ? `<p class="so-foot">${on} of ${L.length} online</p><div class="so-list">${L.map(
          f => `<div class="so-mem${f.on ? '' : ' away'}">
        <b>${esc(f.name)}</b><span class="so-sub">${
            f.on
              ? `${CLS[f.cls] || ''} · level ${f.lv} · ${f.ch === S.myCh ? 'in your channel' : `channel ${f.ch}`}`
              : `offline${f.lv ? ` · last seen as a level ${f.lv} ${(CLS[f.cls] || '').toLowerCase()}` : ''}`
          }</span>
        <span class="so-acts">${
          f.on && f.ch !== S.myCh
            ? `<button class="so-btn sm" data-fjoin="${esc(f.user)}" title="Go to their channel">Join</button>`
            : ''
        }${
            f.on && !(S.party?.members || []).some(member => member.name === f.name)
              ? `<button class="so-btn sm" data-finv="${esc(f.name)}" title="Invite to your party">Invite</button>`
              : ''
          }${
            f.on
              ? `<button class="so-btn sm" data-fmsg="${esc(f.name)}" title="Send a private message">Message</button>`
              : ''
          }<button class="so-btn sm" data-fdel="${esc(f.user)}" data-fname="${esc(
            f.name,
          )}" title="Remove from your friends">${
            sure?.user === f.user && performance.now() < sure.until ? 'Remove?' : '\u2715'
          }</button></span></div>`,
        ).join('')}</div>`
      : '<p class="so-foot">No friends yet. Add someone who is online by their character\'s name; they accept, and you each keep the other on your list.</p>';
    return h;
  }
  function channels(S) {
    if (!S.myCh) {
      return '<p class="so-empty">Channels are for the online game. This one is running on its own, offline.</p>';
    }
    const rows = S.chList
      .map(([n, k]) => {
        const mine = n === S.myCh;
        const full = k >= S.chCap;
        const fill = Math.min(100, Math.round((k / S.chCap) * 100));
        return `<div class="so-ch${
          mine ? ' mine' : ''
        }"><b>Channel ${n}</b><span class="so-bar"><i style="width:${fill}%"></i></span><span class="so-n">${k} / ${
          S.chCap
        }</span>${
          mine
            ? '<em>You are here</em>'
            : full
            ? '<em class="full">Full</em>'
            : `<button class="so-btn" data-ch="${n}">Join</button>`
        }</div>`;
      })
      .join('');
    return `<p class="so-note">Each channel is its own copy of Ravenhold and the wilds: its own creatures, chests and players, up to ${S.chCap}. A party always plays in one channel together.</p>
      <div class="so-list">${rows}</div>
      <p class="so-foot">Change channel in Ravenhold or the wilds, out of a fight. Your character, bag and stash come with you.</p>`;
  }
  return {
    render(body) {
      // (it's redrawn once a second: keep what's being typed)
      const social = getSocial();
      const hadFocus = document.activeElement?.closest?.('.so-inv') != null;
      body.innerHTML = `<div class="so-tabs">${TABS.map(
        ([k, l]) => `<button class="so-tab${k === tab ? ' on' : ''}" data-tab="${k}">${l}</button>`,
      ).join('')}</div>
        <div class="so-body">${
          tab === 'channels' ? channels(social) : tab === 'friends' ? friends(social) : party(social)
        }</div>`;
      body.querySelectorAll('[data-tab]').forEach(
        element =>
          (element.onclick = () => {
            tab = element.dataset.tab;
            this.render(body);
          }),
      );
      body
        .querySelectorAll('[data-ch]')
        .forEach(element => (element.onclick = () => send({ t: 'channel', to: +element.dataset.ch })));
      body
        .querySelectorAll('[data-inv]')
        .forEach(element => (element.onclick = () => send({ t: 'party', op: 'invite', id: element.dataset.inv })));
      body
        .querySelectorAll('[data-kick]')
        .forEach(
          element =>
            (element.onclick = () =>
              send({ t: 'party', op: 'kick', id: element.dataset.kick || null, name: element.dataset.kname })),
        );
      body
        .querySelectorAll('[data-lead]')
        .forEach(element => (element.onclick = () => send({ t: 'party', op: 'lead', id: element.dataset.lead })));
      body.querySelector('[data-leave]')?.addEventListener('click', () => send({ t: 'party', op: 'leave' }));
      body
        .querySelectorAll('[data-fjoin]')
        .forEach(element => (element.onclick = () => send({ t: 'friend', op: 'join', user: element.dataset.fjoin })));
      body
        .querySelectorAll('[data-fmsg]')
        .forEach(
          element =>
            (element.onclick = () =>
              dispatchEvent(new CustomEvent('rh-whisper', { detail: { id: null, name: element.dataset.fmsg } }))),
        ); // (src/main.js opens the chat line to them)
      body
        .querySelectorAll('[data-finv]')
        .forEach(element => (element.onclick = () => send({ t: 'party', op: 'invite', name: element.dataset.finv })));
      body.querySelectorAll('[data-fdel]').forEach(
        element =>
          (element.onclick = () => {
            const fdel = element.dataset.fdel;
            if (sure?.user === fdel && performance.now() < sure.until) {
              sure = null;
              send({ t: 'friend', op: 'remove', user: fdel });
            } else {
              sure = { user: fdel, until: performance.now() + 4000 };
              element.textContent = 'Remove?';
            }
          }),
      );
      const element = body.querySelector('.so-inv');
      if (element) {
        const inp = element.querySelector('input');
        inp.value = typed;
        inp.oninput = () => {
          typed = inp.value;
        };
        if (hadFocus) {
          inp.focus();
          inp.setSelectionRange(typed.length, typed.length);
        }
        element.onsubmit = event => {
          event.preventDefault();
          const n = inp.value.trim();
          if (n) {
            send(tab === 'friends' ? { t: 'friend', op: 'add', name: n } : { t: 'party', op: 'invite', name: n });
          }
          typed = '';
          inp.value = '';
        };
      }
    },
    esc,
  };
}

// The party frames (on the left, a third of the way down) and an invitation's Accept / Decline box. update(party) when
// the party changes; tick every frame refreshes the health bars from what the world view has of each member.
export function createPartyUI({ send, viewOf, myId }) {
  const root = document.createElement('div');
  root.id = 'partyframes';
  document.body.appendChild(root);
  const box = document.createElement('div');
  box.id = 'pinvite';
  document.body.appendChild(box);
  let rows = [];
  let inviteT = 0;
  return {
    update(P) {
      root.innerHTML = '';
      rows = [];
      if (!P) return;
      for (const member of P.members) {
        if (member.id === myId()) continue;
        const element = document.createElement('div');
        element.className = 'pf' + (member.away ? ' away' : '');
        element.innerHTML = `<div class="pf-n">${member.id === P.lead ? '<i>\u2654</i>' : ''}${esc(member.name)}<span>${
          member.lv
        }</span></div><div class="pf-hp"><i></i></div><div class="pf-sub"></div>`;
        root.appendChild(element);
        rows.push({
          m: member,
          el: element,
          bar: element.querySelector('.pf-hp i'),
          sub: element.querySelector('.pf-sub'),
          last: '',
        });
      }
    },
    tick() {
      for (const row of rows) {
        const v = row.m.id && viewOf(row.m.id);
        const d = v?.d;
        const hp = d && d.mhp ? Math.max(0, Math.min(1, d.hp / d.mhp)) : null;
        let sub;
        if (row.m.away) {
          sub = 'away';
        } else if (!v) {
          if (row.m.ch) {
            sub = `channel ${row.m.ch}`;
          } else {
            sub = '';
          }
        } else if (d.hp <= 0) {
          sub = 'fallen';
        } else if (d.f) {
          sub = 'far away';
        } else {
          sub = '';
        }
        const key = `${hp?.toFixed(2)}|${sub}`;
        if (key === row.last) continue;
        row.last = key;
        row.bar.style.width = hp == null ? '0%' : (hp * 100).toFixed(1) + '%';
        row.sub.textContent = sub;
        row.el.classList.toggle('dead', !!d && d.hp <= 0);
      }
      if (inviteT && performance.now() > inviteT) {
        box.classList.remove('on');
        inviteT = 0;
      }
    },
    invite(m, kind = 'party') {
      // a party invitation, or a friend request (kind 'friend')
      box.innerHTML = `<div><b>${esc(m.from)}</b> ${
        kind === 'friend'
          ? 'would like to be your friend'
          : kind === 'trade'
          ? 'would like to trade with you'
          : 'invites you to their party'
      }</div><div class="pi-b"><button class="so-btn" data-a>Accept</button><button class="so-btn" data-d>Decline</button></div>`;
      box.classList.add('on');
      inviteT = performance.now() + (m.s || 30) * 1000;
      const done = op => {
        send({ t: kind, op });
        box.classList.remove('on');
        inviteT = 0;
      };
      box.querySelector('[data-a]').onclick = () => done('accept');
      box.querySelector('[data-d]').onclick = () => done('decline');
    },
  };
}

// The bar at the top of the screen for a player you clicked: their name, level and class, and Invite to party, Add
// friend and Trade. It stays until closed, or until they're out of sight (far away, another zone, gone).
export function createPlayerBar({ send, message, viewOf, getSocial }) {
  const bar = document.createElement('div');
  bar.id = 'pbar';
  document.body.appendChild(bar);
  let id = null;
  let key = '';
  const hide = () => {
    id = null;
    key = '';
    bar.classList.remove('on');
  };
  function draw() {
    const v = id && viewOf(id);
    const d = v?.d;
    if (!d || d.f) return hide();
    const social = getSocial();
    const inParty = (social.party?.members || []).some(member => member.id === id);
    const lead = !social.party || social.party.lead === social.myId;
    const friend = (social.friends || []).some(friend => friend.name === d.n);
    const k = [d.n, d.lv, d.cls, inParty, lead, friend, !!social.friends].join();
    if (k === key) return;
    key = k;
    bar.innerHTML = `<div class="pb-who"><b>${esc(d.n)}</b><small>level ${d.lv} ${CLS[d.cls] || ''}</small></div>
      <div class="pb-acts">${
        inParty
          ? '<span class="pb-tag">In your party</span>'
          : lead
          ? '<button data-a="party">Invite to party</button>'
          : ''
      }
      ${
        friend
          ? '<span class="pb-tag">Friend</span>'
          : social.friends
          ? '<button data-a="friend">Add friend</button>'
          : '<button data-a="friend" title="Friends are kept on an account">Add friend</button>'
      }
      <button data-a="msg">Message</button><button data-a="trade">Trade</button></div><button class="pb-x" title="Close">\u00d7</button>`;
    bar.querySelector('.pb-x').onclick = hide;
    bar.querySelectorAll('[data-a]').forEach(
      element =>
        (element.onclick = () => {
          const a = element.dataset.a;
          if (a === 'party') {
            send({ t: 'party', op: 'invite', id });
          } else if (a === 'friend') {
            send({ t: 'friend', op: 'add', name: d.n });
          } else if (a === 'msg') message({ id, name: d.n });
          else send({ t: 'trade', op: 'ask', id });
        }),
    );
  }
  return {
    show(pid) {
      id = pid;
      key = '';
      bar.classList.add('on');
      draw();
    },
    hide,
    tick() {
      if (id) draw();
    },
    get id() {
      return id;
    },
  };
}
