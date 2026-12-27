viflare.app('contacts', async (root, phone) => {
  const { el } = phone;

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
    for (const c of (Array.isArray(r.contacts) ? r.contacts : []) as { name: string; number: string }[]) {
      const row = el('div'); row.className = 'row';
      const face = el('span', c.name.slice(0, 1).toUpperCase()); face.className = 'face';
      const who = el('span'); who.className = 'grow'; who.append(el('span', c.name), el('span', c.number));
      const remove = el('button', '✕', async () => {
        const s = await phone.call('delete', { number: c.number });
        if (s.error) phone.notice("Couldn't delete"); else await show();
      });
      remove.setAttribute('aria-label', `Delete ${c.name}`);
      row.append(face, who);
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
