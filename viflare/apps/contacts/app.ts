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
    const roll = el('div'); roll.className = 'roll';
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
    const back = el('button', 'Cancel', () => void show()); back.className = 'quiet';
    root.replaceChildren(el('h1', name), roll, none, clear, el('p'), back);
  }

  async function show() {
    const r = await phone.call('list');
    if (r.error) return phone.notice("Couldn't load contacts");
    const name = el('input'); name.placeholder = 'Name'; name.maxLength = 32;
    const number = el('input'); number.placeholder = 'Number, e.g. 555-1234';
    const add = el('button', 'Save', async () => {
      const s = await phone.call('save', { name: name.value, number: number.value });
      if (s.error) phone.notice("Couldn't save"); else await show();
    });
    add.className = 'go';
    const list = el('div'); list.className = 'card';
    for (const c of (Array.isArray(r.contacts) ? r.contacts : []) as { name: string; number: string; fav?: number }[]) {
      const row = el('div'); row.className = 'row';
      // With Photos on the phone, tapping the face gives it one of the player's photos.
      const photos = phone.apps().some((a) => a.id === 'photos');
      const face = el(photos ? 'button' : 'span', c.name.slice(0, 1).toUpperCase(), photos ? () => void pick(c.number, c.name) : undefined);
      face.className = 'face';
      face.dataset.number = c.number;
      if (photos) face.setAttribute('aria-label', `Photo for ${c.name}`);
      const known = faces.get(c.number);
      if (known) paint(face, known);
      const who = el('span'); who.className = 'grow'; who.append(el('span', c.name), el('span', c.number));
      const remove = el('button', '✕', async () => {
        const s = await phone.call('delete', { number: c.number });
        if (s.error) phone.notice("Couldn't delete"); else await show();
      });
      remove.setAttribute('aria-label', `Delete ${c.name}`);
      const star = el('button', c.fav ? '★' : '☆', async () => {
        const s = await phone.call('favourite', { number: c.number, on: !c.fav });
        if (s.error) phone.notice("Couldn't save"); else await show();
      });
      star.setAttribute('aria-label', `Favourite ${c.name}`);
      star.setAttribute('aria-pressed', String(!!c.fav));
      row.append(face, who, star);
      if (phone.apps().some((a) => a.id === 'messages')) {
        const write = el('button', undefined, () => phone.open('messages', c.number));
        write.className = 'write';
        write.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>';
        write.setAttribute('aria-label', `Message ${c.name}`);
        row.append(write);
      }
      // Only with our Phone app: an owner who turned it off has their own.
      if (phone.apps().some((a) => a.id === 'calls')) {
        const ring = el('button', undefined, async () => {
          const s = await phone.call('call', { number: c.number });
          if (s.error) phone.notice(s.error === 'busy' ? 'Line busy' : s.error === 'unavailable' ? 'Unavailable' : "Couldn't call");
        });
        ring.className = 'ring';
        ring.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C11 21 3 13 3 5c0-1 1-2 3-2z"/></svg>';
        ring.setAttribute('aria-label', `Call ${c.name}`);
        row.append(ring);
      }
      row.append(remove);
      list.append(row);
    }
    const mine = el('p', `Your number is ${r.number}`); mine.className = 'soft';
    root.replaceChildren(el('h1', 'Contacts'), mine, list, el('p'), name, number, add);
  }

  await show();
});
