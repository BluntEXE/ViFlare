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
      row.append(face, who, remove);
      list.append(row);
    }
    const mine = el('p', `Your number is ${r.number}`); mine.className = 'soft';
    root.replaceChildren(el('h1', 'Contacts'), mine, list, el('p'), name, number, add);
  }

  await show();
});
