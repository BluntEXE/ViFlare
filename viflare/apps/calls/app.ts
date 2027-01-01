viflare.app('calls', async (root, phone) => {
  const { el } = phone;
  let typed = '';
  let clock = 0;

  const go = (label: string, onclick: () => void) => { const b = el('button', label, onclick); b.className = 'go'; return b; };
  const why: Record<string, string> = {
    busy: 'Line busy', unavailable: 'Unavailable', 'no such number': 'No phone has that number', airplane: 'Airplane mode is on', 'too fast': 'Wait a moment',
  };
  async function ask(name: string, data?: unknown) {
    const r = await phone.call(name, data);
    if (r.error) phone.notice(why[r.error] ?? "Couldn't do that");
  }

  const handset = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C11 21 3 13 3 5c0-1 1-2 3-2z"/></svg>';
  const mic = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3"/></svg>';
  const micOff = mic.replace('"/></svg>', 'M4 4l16 16"/></svg>');
  function round(kind: string, label: string, onclick: () => void, icon = handset) {
    const b = el('button', undefined, onclick); b.className = `call-button ${kind}`; b.innerHTML = icon;
    b.setAttribute('aria-label', label);
    const wrap = el('div'); wrap.className = 'call-action'; wrap.append(b, el('span', label));
    return wrap;
  }
  const face = phone.face;
  const page = (...nodes: Node[]) => { const box = el('div'); box.className = 'call-screen'; box.append(...nodes); root.replaceChildren(box); };

  let tab: 'keypad' | 'recent' | 'contacts' = 'keypad';
  async function recents(box: HTMLElement) {
    const r = await phone.call('recent');
    if (r.error) return phone.notice("Couldn't load your calls");
    const calls = (Array.isArray(r.recent) ? r.recent : []) as { number: string; name: string; at: number; incoming: boolean; answered: boolean }[];
    if (!calls.length) return box.replaceChildren(el('p', 'No calls yet.'));
    const list = el('div'); list.className = 'card';
    for (const c of calls) {
      // A hidden number cannot be rung back.
      const row = el('button', undefined, () => { if (/^\d{3}-\d{4}$/.test(c.number)) void ask('dial', { number: c.number }); }); row.className = 'row';
      const missed = c.incoming && !c.answered;
      if (missed) row.classList.add('missed');
      row.setAttribute('aria-label', `Call ${c.name}`);
      const kind = missed ? 'Missed' : c.incoming ? 'Incoming' : 'Outgoing';
      const when = new Date(c.at * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const who = el('span'); who.className = 'grow';
      who.append(el('span', c.name), el('span', `${kind}, ${when}`));
      row.append(face(c.name), who);
      if (!/^\d{3}-\d{4}$/.test(c.number) || !phone.apps().some((a) => a.id === 'messages')) { list.append(row); continue; }
      // Beside the row, not in it: tapping the row rings back.
      const write = el('button', undefined, () => phone.open('messages', c.number));
      write.className = 'write';
      write.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>';
      write.setAttribute('aria-label', `Message ${c.name}`);
      const line = el('div'); line.className = 'recent'; line.append(row, write);
      list.append(line);
    }
    const clear = el('button', 'Clear', async () => { if (clear.textContent !== 'Sure?') { clear.textContent = 'Sure?'; return; } await phone.call('clear'); void recents(box); });
    clear.className = 'quiet';
    box.replaceChildren(list, clear);
  }
  function idle(s: any) {
    const tabs = el('div'); tabs.className = 'call-tabs';
    for (const [id, label] of [['keypad', 'Keypad'], ['recent', 'Recent'], ['contacts', 'Contacts']] as const) {
      const b = el('button', label, () => { tab = id; idle(s); });
      b.setAttribute('aria-pressed', String(tab === id));
      tabs.append(b);
    }
    const message = el('p', s.message ?? `Your number is ${s.mine}`); message.className = 'soft';
    const dial = (to: string) => void ask('dial', { number: to });

    if (tab === 'recent') {
      const box = el('div'); box.className = 'call-recent';
      page(tabs, message, box);
      return void recents(box);
    }

    if (tab === 'contacts') {
      const list = el('div'); list.className = 'card';
      for (const c of (Array.isArray(s.contacts) ? s.contacts : []) as { number: string; name: string }[]) {
        const row = el('button', undefined, () => dial(c.number)); row.className = 'row';
        row.setAttribute('aria-label', `Call ${c.name}`);
        const who = el('span'); who.className = 'grow';
        who.append(el('span', c.name), el('span', c.number));
        row.append(face(c.name), who);
        list.append(row);
      }
      return page(tabs, message, list.childElementCount ? list : el('p', 'No contacts yet.'));
    }

    const number = el('div', typed); number.className = 'dialled';
    const press = (next: string) => {
      const d = next.replace(/\D/g, '').slice(0, 7);
      typed = d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;
      number.textContent = typed;
    };
    const pad = el('div'); pad.className = 'dialpad';
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '\u232b']) {
      if (!k) { pad.append(el('span')); continue; }
      const b = el('button', k, () => press(k === '\u232b' ? typed.replace(/\D/g, '').slice(0, -1) : typed + k));
      if (k === '\u232b') { b.className = 'erase'; b.setAttribute('aria-label', 'Delete'); }
      pad.append(b);
    }
    page(tabs, message, number, pad, round('green', 'Call', () => dial(typed)));
  }

  function inCall(s: any) {
    const name = String(s.name ?? s.number);
    const status = el('p'); status.className = 'soft';
    const hint = el('p'); hint.className = 'soft hint';
    const buttons = el('div'); buttons.className = 'call-buttons';
    if (s.state === 'active') {
      const mute = round('plain', s.muted ? 'Unmute' : 'Mute', async () => {
        const r = await phone.call('mute', { on: !s.muted });
        if (r.error) return phone.notice("Couldn't change that");
        show({ ...s, muted: r.muted });
      }, s.muted ? micOff : mic);
      mute.querySelector('button')!.setAttribute('aria-pressed', String(!!s.muted));
      buttons.append(mute);
    }
    buttons.append(round('red', s.state === 'incoming' ? 'Decline' : 'Hang up', () => void ask('hangup')));
    if (s.state === 'ringing') status.textContent = 'Calling\u2026';
    if (s.state === 'incoming') {
      status.textContent = 'Incoming call';
      buttons.append(round('green', 'Answer', () => void ask('answer')));
    }
    if (s.state === 'active') {
      hint.textContent = s.openMic ? '' : 'Hold N to talk (your push-to-talk key)';
      // Kept on the call, so a redraw does not set the timer back.
      const from = (s.from ??= Date.now() - (s.seconds ?? 0) * 1000) as number;
      const show = () => {
        const t = Math.floor((Date.now() - from) / 1000);
        status.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
        if (!status.isConnected) clearInterval(clock);
      };
      clock = window.setInterval(show, 1000);
      queueMicrotask(show);
    }
    const picture = face(name); picture.classList.add('big');
    const who = el('h2', name);
    page(picture, who, status, hint, buttons);
  }

  // How a call finished, with who it was and a way to ring them again.
  function ended(s: any) {
    const name = String(last.name ?? last.number);
    const picture = face(name); picture.classList.add('big');
    const status = el('p', s.message); status.className = 'soft';
    const buttons = el('div'); buttons.className = 'call-buttons';
    buttons.append(round('green', 'Call again', () => void ask('dial', { number: last.number })));
    const home = phone.back('Keypad', () => { last = null; tab = 'keypad'; idle({ ...book }); });
    page(home, picture, el('h2', name), status, buttons);
  }

  let last: any = null;
  let book: any = {};
  function show(s: any) {
    clearInterval(clock);
    if (s.state !== 'idle') { last = s; inCall(s); }
    else if (s.message && last) ended(s);
    else idle({ ...book, message: s.message });
  }

  async function load() {
    const r = await phone.call('state');
    if (r.error) return phone.notice("Couldn't load the phone");
    book = r;
    // Opened with a number: put it on the keypad. Calling is still the player's press.
    if (phone.data) { tab = 'keypad'; typed = phone.data; }
    show(r);
  }
  phone.on('call', show);
  await load();
});
