viflare.app('messages', async (root, phone) => {
  const { el } = phone;
  let openNumber = '';
  let draft = '';
  let forwarding = ''; // words waiting for someone to be picked
  let writing = false; // on the new message screen
  let openGroup = 0;
  const names = new Map<string, string>();
  // Kept across redraws, so a message arriving does not wipe what is being typed.
  const find = el('input'); find.placeholder = 'Search'; find.setAttribute('aria-label', 'Search messages');

  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : []);
  const face = phone.face;

  type Thread = { number: string; body: string; at: number; unread: number; muted?: boolean; photo?: boolean };
  type Person = { number: string; name: string };
  type Group = { id: number; name: string; body: string; at: number; unread: number; muted?: boolean; photo?: boolean };

  async function load() {
    openNumber = '';
    openGroup = 0;
    const r = await phone.call('threads');
    if (r.error) { phone.notice("Couldn't load messages"); return null; }
    for (const c of list<Person>(r.contacts)) names.set(c.number, c.name);
    return r;
  }

  function person(number: string, name: string, under?: string, open = () => void conversation(number)) {
    const row = el('button', undefined, open); row.className = 'row';
    const who = el('span'); who.className = 'grow'; who.append(el('span', name));
    if (under) who.append(el('span', under));
    row.append(face(name), who);
    return row;
  }

  const preview = (t: Thread | Group) => {
    const body = t.body || (t.photo ? 'Photo' : '');
    return t.muted ? `Muted · ${body}` : body;
  };

  // Pictures arrive one at a time, after the conversation is drawn.
  const thumbs = new Map<string, string>();
  let viewing = ''; // the picture asked for at full size
  let attached: { id: number; thumb: string } | null = null;
  const paint = (node: HTMLElement, data: string) => {
    const img = el('img'); img.src = data; img.alt = 'Photo'; img.style.cssText = 'display: block; width: 100%; border-radius: 12px';
    node.replaceChildren(img);
    return img;
  };
  phone.on('picture', (p: { kind: string; id: number; full: boolean; data: string }) => {
    const key = `${p.kind}${p.id}`;
    if (!p.full) {
      thumbs.set(key, p.data);
      const node = root.querySelector<HTMLElement>(`[data-picture="${key}"]`);
      if (!node) return;
      // A picture makes the chat taller; someone reading the latest stays there.
      const app = root.parentElement!;
      const low = app.scrollHeight - app.scrollTop - app.clientHeight < 80;
      // Its height is only known once it has been read.
      paint(node, p.data).onload = () => { if (low) app.scrollTop = app.scrollHeight; };
      return;
    }
    if (viewing !== key) return;
    // The same full screen Photos uses.
    const view = el('div'); view.className = 'viewer';
    const back = el('button', '‹', () => { viewing = ''; void reopen(); }); back.className = 'back'; back.setAttribute('aria-label', 'Close photo');
    back.style.cssText = 'align-self: flex-start; margin: 12px; color: #fff';
    const img = el('img'); img.src = p.data; img.alt = 'Photo'; img.style.cssText = 'width: 100%; margin: auto 0; object-fit: contain';
    view.append(back, img);
    root.replaceChildren(view);
  });
  const reopen = () => (openGroup ? group(openGroup) : conversation(openNumber));

  type Sent = { id: number; sender: string; body: string; photo?: number; marks?: { number: string; mark: string }[] };
  const glyph = (path: string) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${path}</svg>`;
  const thumb = 'M2 10h4v11H2zM8 10l4-8c2 0 3 1 3 3l-1 4h6c1 0 2 1 2 2l-2 8c0 1-1 2-2 2H8z';
  const MARKS: Record<string, [string, string]> = {
    heart: ['Love', glyph('<path d="M12 21C5 16 2 12 2 8.500A5.500 5.500 0 0112 5a5.500 5.500 0 0110 3.500c0 3.500-3 7.500-10 12.500z"/>')],
    up: ['Like', glyph(`<path d="${thumb}"/>`)],
    down: ['Dislike', glyph(`<path d="${thumb}" transform="rotate(180 12 12)"/>`)],
    ha: ['Laugh', '<b>Ha</b>'],
    wow: ['Surprise', '<b>!!</b>'],
  };

  // Marks hang under a message. Tapping the message offers them; tapping yours again takes it off.
  function marked(p: HTMLElement, m: Sent, mine: string, react: (mark?: string) => void) {
    const nodes: HTMLElement[] = [p];
    const own = m.marks?.find((x) => x.number === mine)?.mark;
    const side = m.sender === mine ? 'marks mine' : 'marks';
    if (m.marks?.length) {
      const chips = el('div'); chips.className = side;
      for (const [name, [label, icon]] of Object.entries(MARKS)) {
        const n = m.marks.filter((x) => x.mark === name).length;
        if (!n) continue;
        const chip = el('span'); chip.className = name; chip.innerHTML = icon; chip.setAttribute('aria-label', `${label}: ${n}`);
        if (n > 1) chip.append(String(n));
        chips.append(chip);
      }
      nodes.push(chips);
    }
    const bar = el('div'); bar.className = `${side} pick`; bar.hidden = true;
    for (const [name, [label, icon]] of Object.entries(MARKS)) {
      const b = el('button', undefined, () => react(own === name ? undefined : name));
      b.className = name; b.innerHTML = icon; b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', String(own === name));
      bar.append(b);
    }
    if (m.body) {
      const on = el('button', '↪', () => { forwarding = m.body; void newMessage(); });
      on.setAttribute('aria-label', 'Forward');
      bar.append(on);
    }
    p.addEventListener('click', (e) => { if (!(e.target as Element).closest('button')) bar.hidden = !bar.hidden; });
    return [...nodes, bar];
  }
  // A message's picture above its words. Tapping it opens it big.
  function picture(p: HTMLElement, m: Sent, kind: 'd' | 'g', where: object) {
    if (!m.photo) return;
    const key = `${kind}${m.id}`;
    const shot = el('button', 'Photo', () => { viewing = key; void phone.call('pictures', { ...where, ids: [m.id], full: true }); });
    shot.dataset.picture = key;
    shot.style.cssText = 'display: block; width: 180px; max-width: 100%; min-height: 44px; padding: 0';
    const known = thumbs.get(key);
    if (known) paint(shot, known);
    p.prepend(shot);
  }
  function fetchPictures(messages: Sent[], kind: 'd' | 'g', where: object) {
    const ids = messages.filter((m) => m.photo && !thumbs.has(`${kind}${m.id}`)).map((m) => m.id);
    if (ids.length) void phone.call('pictures', { ...where, ids });
  }

  // The line under a conversation: what is being typed, a photo to go with it, and Send.
  function composer(send: (body: string, photo?: number) => Promise<boolean>, photos: boolean, redraw: () => Promise<unknown>) {
    const text = el('input'); text.placeholder = 'Message'; text.maxLength = 500; text.value = draft;
    text.oninput = () => { draft = text.value; };
    const go = async () => {
      if (!(await send(text.value, attached?.id))) return;
      draft = '';
      attached = null;
      await redraw();
    };
    text.onkeydown = (e) => { if (e.key === 'Enter') void go(); };
    const button = el('button', '↑', () => void go()); button.className = 'go'; button.setAttribute('aria-label', 'Send');
    const compose = el('div'); compose.className = 'compose'; compose.append(text, button);
    if (!photos || !phone.apps().some((a) => a.id === 'photos')) return compose;
    const add = el('button', attached ? '✕' : '+', async () => {
      attached = attached ? null : await phone.pickPhoto();
      await redraw();
    });
    add.className = 'quiet';
    add.setAttribute('aria-label', attached ? 'Remove the photo' : 'Add a photo');
    compose.prepend(add);
    if (attached) {
      const chip = el('img'); chip.src = attached.thumb; chip.alt = 'Photo to send';
      chip.style.cssText = 'width: 44px; height: 44px; object-fit: cover; border-radius: 12px';
      compose.prepend(chip);
    }
    return compose;
  }

  async function threads() {
    writing = false;
    forwarding = '';
    const r = await load();
    if (!r) return;
    const unread = (row: HTMLElement, n: number) => {
      if (n) { const b = el('span', String(n)); b.className = 'badge'; row.append(b); }
      return row;
    };
    // People and groups in one list, newest first.
    const rows: HTMLElement[] = [
      ...list<Thread>(r.threads).map((t) => ({ at: t.at, row: unread(person(t.number, names.get(t.number) ?? t.number, preview(t)), t.unread) })),
      ...list<Group>(r.groups).map((g) => ({ at: g.at, row: unread(person('', g.name, preview(g), () => void group(g.id)), g.unread) })),
    ].sort((x, y) => y.at - x.at).map((x) => x.row);
    if (!rows.length) { const none = el('p', 'No messages yet'); none.className = 'soft'; rows.push(none); }
    const write = el('button', 'New message', () => void newMessage()); write.className = 'go';
    const foot = el('div'); foot.className = 'compose end'; foot.append(write);
    // Matches the name, the number and the last message.
    const narrow = () => {
      const want = find.value.trim().toLowerCase();
      for (const row of rows) row.style.display = (row.textContent ?? '').toLowerCase().includes(want) ? '' : 'none';
    };
    find.oninput = narrow;
    // A short list needs no search.
    const many = rows.length > 5;
    if (!many) find.value = '';
    const typing = document.activeElement === find;
    root.replaceChildren(el('h1', 'Messages'), ...(many ? [find] : []), ...rows, foot);
    narrow();
    if (typing) find.focus();
  }

  // Who to write to: saved contacts, scripts that take messages (a taxi firm), or any number.
  async function newMessage() {
    writing = true;
    const r = await load();
    if (!r) return;
    const head = el('div'); head.className = 'row';
    const back = el('button', '‹', () => void threads()); back.setAttribute('aria-label', 'Back to messages'); back.className = 'back';
    const title = el('span', forwarding ? 'Forward to' : 'New message'); title.className = 'grow';
    head.append(back, title);
    const people = [
      ...list<Person>(r.contacts).map((c) => person(c.number, c.name, c.number)),
      ...list<string>(r.services).map((n) => person(n, n)),
    ];
    const to = el('input'); to.placeholder = 'Or type a number';
    const go = el('button', 'Write', () => void conversation(to.value.trim())); go.className = 'go';
    const start = el('div'); start.className = 'compose'; start.append(to, go);
    const crew = el('button', 'New group', () => void newGroup()); crew.className = 'quiet'; crew.style.margin = '12px 0 4px';
    root.replaceChildren(head, crew, ...people, start);
  }

  async function newGroup() {
    writing = true;
    const r = await load();
    if (!r) return;
    const head = el('div'); head.className = 'row';
    const back = el('button', '‹', () => void newMessage()); back.setAttribute('aria-label', 'Back'); back.className = 'back';
    const title = el('span', 'New group'); title.className = 'grow';
    head.append(back, title);
    const name = el('input'); name.placeholder = 'Group name'; name.maxLength = 32;
    const picked = new Set<string>();
    const people = el('div');
    // Tap to tick. A typed number joins the list already ticked.
    const offer = (number: string, label: string) => {
      const row = el('button', undefined, () => { if (!picked.delete(number)) picked.add(number); mark(); }); row.className = 'row';
      const who = el('span', label); who.className = 'grow';
      const tick = el('span');
      const mark = () => { tick.textContent = picked.has(number) ? '✓' : '○'; row.setAttribute('aria-pressed', String(picked.has(number))); };
      row.append(face(label), who, tick); mark();
      people.append(row);
    };
    for (const c of list<Person>(r.contacts)) offer(c.number, c.name);
    const other = el('input'); other.placeholder = 'Add a number';
    const add = el('button', 'Add', () => {
      const number = other.value.trim();
      if (!/^\d{3}-\d{4}$/.test(number)) return phone.notice('Not a valid number');
      if (!picked.has(number)) { picked.add(number); if (!list<Person>(r.contacts).some((c) => c.number === number)) offer(number, number); }
      other.value = '';
    });
    add.className = 'quiet';
    const by = el('div'); by.className = 'compose'; by.append(other, add);
    const make = el('button', 'Create group', async () => {
      if (!name.value.trim()) return phone.notice('Name the group');
      if (!picked.size) return phone.notice('Pick someone');
      const s = await phone.call('group_new', { name: name.value, numbers: [...picked] });
      if (s.error) return phone.notice(s.error === 'nobody' ? "Couldn't add anyone" : s.error === 'too many' ? "You're in too many groups" : "Couldn't make the group");
      draft = '';
      await group(s.id);
    });
    make.className = 'go';
    const foot = el('div'); foot.className = 'compose end'; foot.append(make);
    root.replaceChildren(head, name, people, by, foot);
  }

  async function group(id: number) {
    const r = await phone.call('group_open', { id });
    if (r.error) return threads();
    writing = false;
    if (openGroup !== id) { draft = ''; attached = null; }
    if (forwarding) { draft = forwarding; forwarding = ''; }
    openGroup = id;
    openNumber = 'group';
    for (const c of list<Person>(r.contacts)) names.set(c.number, c.name);
    const called = (number: string) => (number === r.number ? 'You' : names.get(number) ?? number);
    const members = list<string>(r.members);
    const head = el('div'); head.className = 'row';
    const back = el('button', '‹', () => void threads()); back.setAttribute('aria-label', 'Back to messages'); back.className = 'back';
    const who = el('button', `${r.name} ›`, () => {
      options.hidden = !options.hidden;
      who.setAttribute('aria-expanded', String(!options.hidden));
    });
    who.className = 'grow who'; who.setAttribute('aria-expanded', 'false');
    head.append(back, face(String(r.name)), who);
    const inIt = el('p', members.map(called).join(', ')); inIt.className = 'soft';
    const to = el('input'); to.placeholder = 'Add a number';
    const add = el('button', 'Add', async () => {
      const s = await phone.call('group_add', { id, number: to.value.trim() });
      if (s.error) return phone.notice(s.error === 'full' ? 'The group is full' : "Couldn't add that number");
      await group(id);
    });
    add.className = 'quiet';
    const by = el('div'); by.className = 'compose'; by.append(to, add);
    const leave = el('button', 'Leave group', async () => {
      if (leave.textContent === 'Leave group') { leave.textContent = 'Sure?'; return; }
      const s = await phone.call('group_leave', { id });
      if (s.error) return phone.notice("Couldn't leave");
      await threads();
    });
    leave.className = 'quiet danger';
    const mute = el('button', r.muted ? 'Unmute' : 'Mute', async () => {
      const s = await phone.call('group_mute', { id, on: !r.muted });
      if (s.error) return phone.notice("Couldn't change that");
      await group(id);
    });
    mute.className = 'quiet';
    const options = el('div'); options.hidden = true;
    const acts = el('div'); acts.className = 'offer'; acts.append(mute, leave);
    options.append(inIt, by, acts);
    let last = '';
    const messages = list<Sent>(r.messages).reverse();
    const bubbles = messages.flatMap((m) => {
      const p = el('div', m.body);
      p.className = m.sender === r.number ? 'bubble mine' : 'bubble';
      picture(p, m, 'g', { group: id });
      const all = marked(p, m, String(r.number), async (mark) => { await phone.call('group_react', { id, message: m.id, mark }); await group(id); });
      // Who said it, once for each run of their messages.
      const named = m.sender !== r.number && m.sender !== last;
      last = m.sender;
      if (!named) return all;
      const from = el('span', called(m.sender)); from.className = 'soft';
      return [from, ...all];
    });
    const compose = composer(async (body, photo) => {
      const s = await phone.call('group_send', { id, body, photo });
      if (s.error) phone.notice(s.error === 'airplane' ? 'Airplane mode is on' : "Couldn't send");
      return !s.error;
    }, true, () => group(id));
    const thread = el('div'); thread.className = 'thread'; thread.append(...bubbles);
    root.replaceChildren(head, options, thread, compose);
    root.parentElement!.scrollTop = root.parentElement!.scrollHeight;
    fetchPictures(messages, 'g', { group: id });
  }

  async function conversation(number: string) {
    const r = await phone.call('open', { number });
    if (r.error) return phone.notice('Not a valid number');
    writing = false;
    if (openNumber !== number) { draft = ''; attached = null; }
    if (forwarding) { draft = forwarding; forwarding = ''; }
    openNumber = number;
    openGroup = 0;
    const name = names.get(number) ?? number;
    const head = el('div'); head.className = 'row';
    const back = el('button', '‹', () => void threads()); back.setAttribute('aria-label', 'Back to messages'); back.className = 'back';
    // As on a real phone, the name opens what you can do with this conversation.
    const who = el('button', `${name} ›`, () => {
      const open = block.hidden;
      block.hidden = remove.hidden = mute.hidden = !open;
      options.hidden = !open && !unsaved;
      who.setAttribute('aria-expanded', String(open));
    });
    who.className = 'grow who'; who.setAttribute('aria-expanded', 'false');
    const block = el('button', r.blocked ? 'Unblock' : 'Block', async () => {
      const s = await phone.call('block', { number, on: !r.blocked });
      if (s.error) return phone.notice("Couldn't change that");
      await conversation(number);
    });
    block.className = 'quiet';
    const mute = el('button', r.muted ? 'Unmute' : 'Mute', async () => {
      const s = await phone.call('mute', { number, on: !r.muted });
      if (s.error) return phone.notice("Couldn't change that");
      await conversation(number);
    });
    mute.className = 'quiet';
    // Deleting asks twice, and only clears your own copy.
    const remove = el('button', 'Delete', async () => {
      if (remove.textContent === 'Delete') { remove.textContent = 'Sure?'; return; }
      const s = await phone.call('delete', { number });
      if (s.error) return phone.notice("Couldn't delete");
      await threads();
    });
    remove.className = 'quiet danger';
    head.append(back, face(name), who);
    if (/^\d{3}-\d{4}$/.test(number) && phone.apps().some((a) => a.id === 'calls')) {
      const ring = el('button', undefined, async () => {
        const s = await phone.call('call', { number });
        if (s.error) phone.notice(s.error === 'airplane' ? 'Airplane mode is on' : s.error === 'busy' ? 'Line busy' : s.error === 'unavailable' ? 'Unavailable' : "Couldn't call");
      });
      ring.className = 'ring';
      ring.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C11 21 3 13 3 5c0-1 1-2 3-2z"/></svg>';
      ring.setAttribute('aria-label', `Call ${name}`);
      head.append(ring);
    }
    // A number not in contacts can be saved from here, so its row always shows.
    const unsaved = /^\d{3}-\d{4}$/.test(number) && !names.has(number);
    const options = el('div'); options.className = 'offer'; options.hidden = !unsaved;
    block.hidden = remove.hidden = mute.hidden = true;
    options.append(mute, block, remove);
    if (unsaved) {
      const start = el('button', 'Save to contacts', () => {
        const as = el('input'); as.placeholder = 'Name'; as.maxLength = 32;
        const keep = el('button', 'Save', async () => {
          const s = await phone.call('save', { number, name: as.value });
          if (s.error) return phone.notice("Couldn't save");
          names.set(number, as.value.trim());
          await conversation(number);
        });
        keep.className = 'go';
        options.replaceChildren(as, keep);
        as.focus();
      });
      start.className = 'quiet';
      options.append(start);
    }
    const messages = list<Sent>(r.messages).reverse();
    const bubbles = messages.flatMap((m) => {
      const p = el('div', m.body);
      p.className = m.sender === r.number ? 'bubble mine' : 'bubble';
      picture(p, m, 'd', { number });
      // A number in a message opens a chat with it, where it can be saved.
      for (const found of new Set(m.body.match(/(?<![\d-])\d{3}-\d{4}(?![\d-])/g))) {
        if (found === number || found === r.number) continue;
        const to = el('button', `Message ${names.get(found) ?? found}`, () => void conversation(found)); to.style.cssText = 'text-decoration: underline; padding: 6px 0';
        p.append(el('br'), to);
      }
      return marked(p, m, String(r.number), async (mark) => { await phone.call('react', { number, id: m.id, mark }); await conversation(number); });
    });
    // A script cannot be sent a photo, only a number can.
    const compose = composer(async (body, photo) => {
      const s = await phone.call('send', { number, body, photo });
      if (s.error) phone.notice(s.error === 'airplane' ? 'Airplane mode is on' : s.error === 'no such number' ? 'No phone has that number' : "Couldn't send");
      return !s.error;
    }, /^\d{3}-\d{4}$/.test(number), () => conversation(number));
    if (r.noReply) {
      const note = el('p', "You can't reply to this sender."); note.className = 'soft';
      compose.replaceChildren(note);
    }
    const thread = el('div'); thread.className = 'thread'; thread.append(...bubbles);
    root.replaceChildren(head, options, thread, compose);
    root.parentElement!.scrollTop = root.parentElement!.scrollHeight;
    fetchPictures(messages, 'd', { number });
  }

  phone.on('message', (m: { sender: string }) => {
    if (viewing) return; // closing the photo draws the conversation again
    if (m.sender === openNumber) void conversation(openNumber);
    else if (!openNumber && !writing) void threads();
  });
  phone.on('group', (g: { id: number }) => {
    if (viewing) return;
    if (g.id === openGroup) void group(openGroup);
    else if (!openNumber && !writing) void threads();
  });
  // Opened on a contact: straight into that conversation.
  if (phone.data && await load()) await conversation(phone.data);
  else await threads();
});
