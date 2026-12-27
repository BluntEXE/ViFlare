viflare.app('messages', async (root, phone) => {
  const { el } = phone;
  let openNumber = '';
  let draft = '';
  let writing = false; // on the new message screen
  const names = new Map<string, string>();

  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : []);
  const face = (name: string) => { const f = el('span', name.slice(0, 1).toUpperCase()); f.className = 'face'; return f; };

  type Thread = { number: string; body: string; unread: number };
  type Person = { number: string; name: string };

  async function load() {
    openNumber = '';
    const r = await phone.call('threads');
    if (r.error) { phone.notice("Couldn't load messages"); return null; }
    for (const c of list<Person>(r.contacts)) names.set(c.number, c.name);
    return r;
  }

  function person(number: string, name: string, under?: string) {
    const row = el('button', undefined, () => void conversation(number)); row.className = 'row';
    const who = el('span'); who.className = 'grow'; who.append(el('span', name));
    if (under) who.append(el('span', under));
    row.append(face(name), who);
    return row;
  }

  async function threads() {
    writing = false;
    const r = await load();
    if (!r) return;
    const rows: HTMLElement[] = list<Thread>(r.threads).map((t) => {
      const row = person(t.number, names.get(t.number) ?? t.number, t.body);
      if (t.unread) { const b = el('span', String(t.unread)); b.className = 'badge'; row.append(b); }
      return row;
    });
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
    root.replaceChildren(head, ...people, start);
  }

  async function conversation(number: string) {
    const r = await phone.call('open', { number });
    if (r.error) return phone.notice('Not a valid number');
    writing = false;
    if (openNumber !== number) draft = '';
    openNumber = number;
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
  // Opened on a contact: straight into that conversation.
  if (phone.data && await load()) await conversation(phone.data);
  else await threads();
});
