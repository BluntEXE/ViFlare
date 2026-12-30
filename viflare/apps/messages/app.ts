viflare.app('messages', async (root, phone) => {
  const { el } = phone;
  let openNumber = '';
  let draft = '';
  let writing = false; // on the new message screen
  let openGroup = 0;
  const names = new Map<string, string>();

  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : []);
  const face = (name: string) => { const f = el('span', name.slice(0, 1).toUpperCase()); f.className = 'face'; return f; };

  type Thread = { number: string; body: string; at: number; unread: number };
  type Person = { number: string; name: string };
  type Group = { id: number; name: string; body: string; at: number; unread: number };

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

  async function threads() {
    writing = false;
    const r = await load();
    if (!r) return;
    const unread = (row: HTMLElement, n: number) => {
      if (n) { const b = el('span', String(n)); b.className = 'badge'; row.append(b); }
      return row;
    };
    // People and groups in one list, newest first.
    const rows: HTMLElement[] = [
      ...list<Thread>(r.threads).map((t) => ({ at: t.at, row: unread(person(t.number, names.get(t.number) ?? t.number, t.body), t.unread) })),
      ...list<Group>(r.groups).map((g) => ({ at: g.at, row: unread(person('', g.name, g.body, () => void group(g.id)), g.unread) })),
    ].sort((x, y) => y.at - x.at).map((x) => x.row);
    if (!rows.length) { const none = el('p', 'No messages yet'); none.className = 'soft'; rows.push(none); }
    const write = el('button', 'New message', () => void newMessage()); write.className = 'go';
    const foot = el('div'); foot.className = 'compose end'; foot.append(write);
    root.replaceChildren(el('h1', 'Messages'), ...rows, foot);
  }

  // Who to write to: saved contacts, scripts that take messages (a taxi firm), or any number.
  async function newMessage() {
    writing = true;
    const r = await load();
    if (!r) return;
    const head = el('div'); head.className = 'row';
    const back = el('button', '‹', () => void threads()); back.setAttribute('aria-label', 'Back to messages'); back.className = 'back';
    const title = el('span', 'New message'); title.className = 'grow';
    head.append(back, title);
    const people = [
      ...list<Person>(r.contacts).map((c) => person(c.number, c.name, c.number)),
      ...list<string>(r.services).map((n) => person(n, n)),
    ];
    const to = el('input'); to.placeholder = 'Or type a number';
    const go = el('button', 'Write', () => void conversation(to.value.trim())); go.className = 'go';
    const start = el('div'); start.className = 'compose'; start.append(to, go);
    const crew = el('button', 'New group', () => void newGroup()); crew.className = 'quiet';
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
    if (openGroup !== id) draft = '';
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
    leave.className = 'quiet';
    const options = el('div'); options.hidden = true; options.append(inIt, by, leave);
    let last = '';
    const bubbles = list<{ sender: string; body: string }>(r.messages).reverse().flatMap((m) => {
      const p = el('div', m.body);
      p.className = m.sender === r.number ? 'bubble mine' : 'bubble';
      // Who said it, once for each run of their messages.
      const named = m.sender !== r.number && m.sender !== last;
      last = m.sender;
      if (!named) return [p];
      const from = el('span', called(m.sender)); from.className = 'soft';
      return [from, p];
    });
    const text = el('input'); text.placeholder = 'Message'; text.maxLength = 500; text.value = draft;
    text.oninput = () => { draft = text.value; };
    const send = async () => {
      const s = await phone.call('group_send', { id, body: text.value });
      if (s.error) return phone.notice("Couldn't send");
      draft = '';
      await group(id);
    };
    text.onkeydown = (e) => { if (e.key === 'Enter') void send(); };
    const button = el('button', '↑', () => void send()); button.className = 'go'; button.setAttribute('aria-label', 'Send');
    const compose = el('div'); compose.className = 'compose'; compose.append(text, button);
    const thread = el('div'); thread.className = 'thread'; thread.append(...bubbles);
    root.replaceChildren(head, options, thread, compose);
    compose.scrollIntoView();
  }

  async function conversation(number: string) {
    const r = await phone.call('open', { number });
    if (r.error) return phone.notice('Not a valid number');
    writing = false;
    if (openNumber !== number) draft = '';
    openNumber = number;
    openGroup = 0;
    const name = names.get(number) ?? number;
    const head = el('div'); head.className = 'row';
    const back = el('button', '‹', () => void threads()); back.setAttribute('aria-label', 'Back to messages'); back.className = 'back';
    // As on a real phone, the name opens what you can do with this conversation.
    const who = el('button', `${name} ›`, () => {
      const open = block.hidden;
      block.hidden = remove.hidden = !open;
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
    // Deleting asks twice, and only clears your own copy.
    const remove = el('button', 'Delete', async () => {
      if (remove.textContent === 'Delete') { remove.textContent = 'Sure?'; return; }
      const s = await phone.call('delete', { number });
      if (s.error) return phone.notice("Couldn't delete");
      await threads();
    });
    remove.className = 'quiet';
    head.append(back, face(name), who);
    // A number not in contacts can be saved from here, so its row always shows.
    const unsaved = /^\d{3}-\d{4}$/.test(number) && !names.has(number);
    const options = el('div'); options.className = 'offer'; options.hidden = !unsaved;
    block.hidden = remove.hidden = true;
    options.append(block, remove);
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
    const bubbles = list<{ sender: string; body: string }>(r.messages).reverse().map((m) => {
      const p = el('div', m.body);
      p.className = m.sender === r.number ? 'bubble mine' : 'bubble';
      // A number in a message opens a chat with it, where it can be saved.
      for (const found of new Set(m.body.match(/(?<![\d-])\d{3}-\d{4}(?![\d-])/g))) {
        if (found === number || found === r.number) continue;
        const to = el('button', `Message ${names.get(found) ?? found}`, () => void conversation(found)); to.style.cssText = 'text-decoration: underline; padding: 6px 0';
        p.append(el('br'), to);
      }
      return p;
    });
    const text = el('input'); text.placeholder = 'Message'; text.maxLength = 500; text.value = draft;
    text.oninput = () => { draft = text.value; };
    const send = async () => {
      const s = await phone.call('send', { number, body: text.value });
      if (s.error) return phone.notice(s.error === 'no such number' ? 'No phone has that number' : "Couldn't send");
      draft = '';
      await conversation(number);
    };
    text.onkeydown = (e) => { if (e.key === 'Enter') void send(); };
    const button = el('button', '↑', () => void send()); button.className = 'go'; button.setAttribute('aria-label', 'Send');
    const compose = el('div'); compose.className = 'compose'; compose.append(text, button);
    if (r.noReply) {
      const note = el('p', "You can't reply to this sender."); note.className = 'soft';
      compose.replaceChildren(note);
    }
    const thread = el('div'); thread.className = 'thread'; thread.append(...bubbles);
    root.replaceChildren(head, options, thread, compose);
    compose.scrollIntoView();
  }

  phone.on('message', (m: { sender: string }) => {
    if (m.sender === openNumber) void conversation(openNumber);
    else if (!openNumber && !writing) void threads();
  });
  phone.on('group', (g: { id: number }) => {
    if (g.id === openGroup) void group(openGroup);
    else if (!openNumber && !writing) void threads();
  });
  // Opened on a contact: straight into that conversation.
  if (phone.data && await load()) await conversation(phone.data);
  else await threads();
});
