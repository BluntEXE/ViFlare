viflare.app('contacts', async (root, phone) => {
  const { el } = phone;

  // Pictures arrive one at a time, before or after the screen that shows them.
  const faces = new Map<string, string>(), thumbs = new Map<number, string>();
  const paint = (node: Element, data: string) => { (node as HTMLElement).style.background = `center / cover url("${data}")`; node.textContent = ''; };
  phone.on('face', (f) => {
    faces.set(f.number, f.data);
    const node = root.querySelector(`.face[data-number="${f.number}"]`);
    if (node) paint(node, f.data);
  });
  phone.on('thumb', (p) => {
    thumbs.set(p.id, p.data);
    const node = root.querySelector(`button[data-photo="${p.id}"]`);
    if (node) paint(node, p.data);
  });

  async function pick(number: string, name: string) {
    const r = await phone.call('pictures');
    const ids = (Array.isArray(r.ids) ? r.ids : []) as number[];
    const wear = async (photo?: number) => {
      const s = await phone.call('face', { number, photo });
      if (s.error) return phone.notice("Couldn't save");
      faces.delete(number);
      await show();
    };
    const roll = el('div'); roll.className = 'roll flush';
    for (const id of ids) {
      const b = el('button', undefined, () => void wear(id));
      b.dataset.photo = String(id);
      b.setAttribute('aria-label', 'Use this photo');
      const small = thumbs.get(id);
      if (small) paint(b, small);
      roll.append(b);
    }
    const none = el('p', ids.length ? '' : 'Take a photo first.'); none.className = 'soft';
    const clear = el('button', 'No photo', () => void wear()); clear.className = 'quiet';
    root.replaceChildren(phone.back('Back', () => void show()), el('h1', name), roll, none, clear);
  }

  const find = el('input'); find.placeholder = 'Search'; find.setAttribute('aria-label', 'Search contacts');
  type Contact = { name: string; number: string; fav?: number; online?: boolean };
  let opened = ''; // the number whose card is showing
  const has = (id: string) => phone.apps().some((a) => a.id === id);

  function face(c: Contact, kind: 'span' | 'button', onclick?: () => void) {
    const node = el(kind, c.name.slice(0, 1).toUpperCase(), onclick);
    node.className = 'face';
    node.dataset.number = c.number;
    const known = faces.get(c.number);
    if (known) paint(node, known);
    return node;
  }

  // Message then call, as a phone has them. Only with our apps: an owner who turned one off has their own.
  function reach(c: Contact) {
    const out: HTMLElement[] = [];
    if (has('messages')) {
      const write = el('button', undefined, () => phone.open('messages', c.number));
      write.className = 'write';
      write.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>';
      write.setAttribute('aria-label', `Message ${c.name}`);
      out.push(write);
    }
    if (has('calls')) {
      const ring = el('button', undefined, async () => {
        const s = await phone.call('call', { number: c.number });
        if (s.error) phone.notice(s.error === 'busy' ? 'Line busy' : s.error === 'unavailable' ? 'Unavailable' : "Couldn't call");
      });
      ring.className = 'ring';
      ring.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C11 21 3 13 3 5c0-1 1-2 3-2z"/></svg>';
      ring.setAttribute('aria-label', `Call ${c.name}`);
      out.push(ring);
    }
    return out;
  }

  function card(c: Contact) {
    const back = phone.back('Contacts', () => { opened = ''; void show(); });
    // With Photos on the phone, tapping the face gives it one of the player's photos.
    const photos = has('photos');
    const big = face(c, photos ? 'button' : 'span', photos ? () => void pick(c.number, c.name) : undefined);
    big.classList.add('big');
    if (photos) big.setAttribute('aria-label', `Photo for ${c.name}`);
    const number = el('p', c.online ? `${c.number} · Online` : c.number); number.className = 'soft';
    const acts = el('div'); acts.className = 'offer'; acts.append(...reach(c).map((button) => {
      const labelled = el('div');
      labelled.append(button, el('span', button.className === 'write' ? 'Message' : 'Call'));
      return labelled;
    }));
    const star = el('button', c.fav ? '★ Favourite' : '☆ Add to favourites', async () => {
      const s = await phone.call('favourite', { number: c.number, on: !c.fav });
      if (s.error) phone.notice("Couldn't save"); else await show();
    });
    star.className = 'quiet';
    star.setAttribute('aria-pressed', String(!!c.fav));
    // Two taps: there is no getting a contact back.
    const remove = el('button', 'Delete contact', async () => {
      if (remove.textContent !== 'Sure?') { remove.textContent = 'Sure?'; return; }
      const s = await phone.call('delete', { number: c.number });
      if (s.error) return phone.notice("Couldn't delete");
      opened = '';
      await show();
    });
    remove.className = 'quiet danger contact-remove';
    const body = el('div'); body.className = 'contact-card';
    body.append(back, big, el('h1', c.name), number, acts, star, remove);
    root.replaceChildren(body);
  }

  async function show() {
    const r = await phone.call('list');
    if (r.error) return phone.notice("Couldn't load contacts");
    const contacts = (Array.isArray(r.contacts) ? r.contacts : []) as Contact[];
    const chosen = contacts.find((c) => c.number === opened);
    if (chosen) return card(chosen);
    const name = el('input'); name.placeholder = 'Name'; name.maxLength = 32;
    const number = el('input'); number.placeholder = 'Number, e.g. 555-1234';
    const add = el('button', 'Save', async () => {
      const s = await phone.call('save', { name: name.value, number: number.value });
      if (s.error) phone.notice("Couldn't save"); else await show();
    });
    add.className = 'go';
    const list = el('div'); list.className = 'card';
    for (const c of contacts) {
      const row = el('div'); row.className = 'row person';
      const who = el('span'); who.className = 'grow'; who.append(el('span', c.fav ? `${c.name} ★` : c.name), el('span', c.number));
      const open = el('button', undefined, () => { opened = c.number; void show(); });
      open.className = 'contact-open';
      open.append(face(c, 'span'), who);
      row.append(open);
      if (c.online) { const dot = el('span'); dot.className = 'online'; dot.setAttribute('role', 'img'); dot.setAttribute('aria-label', 'Online'); row.append(dot); }
      row.append(...reach(c));
      list.append(row);
    }
    const mine = el('p', `Your number is ${r.number}`); mine.className = 'soft';
    const rows = [...list.children] as HTMLElement[];
    const narrow = () => {
      const want = find.value.trim().toLowerCase();
      for (const row of rows) row.style.display = (row.querySelector('.grow')?.textContent ?? '').toLowerCase().includes(want) ? '' : 'none';
    };
    find.oninput = narrow;
    const many = rows.length > 5;
    if (!many) find.value = '';
    root.replaceChildren(el('h1', 'Contacts'), mine, ...(many ? [find] : []), list, el('p'), name, number, add);
    narrow();
  }

  await show();
});
