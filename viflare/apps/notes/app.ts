viflare.app('notes', async (root, phone) => {
  const { el } = phone;
  type Saved = { id: number; body: string };

  async function list() {
    const r = await phone.call('list');
    if (r.error) return phone.notice("Couldn't load notes");
    const add = el('button', 'New note', () => edit()); add.className = 'go';
    const card = el('div'); card.className = 'card';
    for (const n of (Array.isArray(r.notes) ? r.notes : []) as Saved[]) {
      const [title, ...rest] = n.body.split('\n');
      const row = el('button', undefined, () => edit(n)); row.className = 'row';
      const text = el('span'); text.className = 'grow'; text.append(el('span', title), el('span', rest.join(' ')));
      row.append(text);
      card.append(row);
    }
    root.replaceChildren(el('h1', 'Notes'), add, el('p'), card);
  }

  function edit(note?: Saved) {
    const body = el('textarea'); body.maxLength = 2000; body.placeholder = 'Write a note'; body.value = note?.body ?? '';
    const save = el('button', 'Save', async () => {
      if (!body.value.trim()) return phone.notice('The note is empty');
      const s = await phone.call('save', { id: note?.id, body: body.value });
      if (s.error) return phone.notice(s.error === 'full' ? 'No room for more notes' : "Couldn't save");
      await list();
    });
    save.className = 'go';
    const back = el('button', 'Back', () => void list()); back.className = 'quiet';
    const remove = el('button', 'Delete', async () => {
      const s = await phone.call('delete', { id: note!.id });
      if (s.error) return phone.notice("Couldn't delete");
      await list();
    });
    remove.className = 'quiet';
    root.replaceChildren(el('h1', note ? 'Note' : 'New note'), body, save, el('p'), back, ...(note ? [el('p'), remove] : []));
    body.focus();
  }

  await list();
});
