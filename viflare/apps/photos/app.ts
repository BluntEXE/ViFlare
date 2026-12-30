viflare.app('photos', async (root, phone) => {
  const { el } = phone;
  const thumbs = new Map<number, string>();
  let info: { photos: { id: number; at: number }[]; pings: string[]; share: boolean };
  let full: { id: number; img: HTMLImageElement } | null = null;

  phone.on('thumb', (p) => {
    thumbs.set(p.id, p.data);
    const img = root.querySelector<HTMLImageElement>(`img[data-id="${p.id}"]`);
    if (img && !img.getAttribute('src')) img.src = p.data;
  });
  phone.on('photo', (p) => { if (full && full.id === p.id) full.img.src = p.data; });
  phone.on('shared', (r) => {
    phone.notice(!r.error ? 'Shared' : r.error === 'too fast' ? 'Wait a moment before sharing again' : "Couldn't share it");
  });

  const paths = {
    back: 'M15 4l-8 8 8 8',
    share: 'M12 15V4M8 8l4-4 4 4M7 11H5v9h14v-9h-2',
    wallpaper: 'M7 3h10v18H7zM7 16l3-3 3 3 2-2 2 2M11 18h2',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  };
  const button = (name: string, label: string, onclick: () => void) => {
    const b = el('button', label, onclick); b.className = name; return b;
  };
  const symbol = (name: keyof typeof paths, label: string, onclick: () => void) => {
    const b = el('button', undefined, onclick);
    b.className = `symbol ${name}`;
    b.setAttribute('aria-label', label);
    b.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
    return b;
  };
  const box = (name: string, ...nodes: Node[]) => { const d = el('div'); d.className = name; d.append(...nodes); return d; };

  function picture(id: number) {
    const img = el('img');
    img.alt = 'Photo';
    img.dataset.id = String(id);
    const small = thumbs.get(id);
    if (small) img.src = small;
    return img;
  }

  async function grid() {
    full = null;
    const r = await phone.call('list');
    if (r.error) return root.replaceChildren(el('p', "Photos isn't available"));
    info = r;
    const roll = box('roll');
    for (const p of info.photos) {
      const b = el('button', undefined, () => show(p.id));
      b.append(picture(p.id));
      roll.append(b);
    }
    const count = info.photos.length;
    const under = el('p', count === 1 ? '1 Photo' : `${count} Photos`);
    root.replaceChildren(box('library', el('h1', 'Photos'), count ? roll : box('empty', el('p', 'No Photos')), ...(count ? [under] : [])));
  }

  // One photo, full width: back at the top, share and delete along the bottom.
  function viewer(id: number) {
    const taken = new Date((info.photos.find((p) => p.id === id)?.at ?? 0) * 1000);
    const title = box('title',
      el('b', taken.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })),
      el('small', taken.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })));
    const img = picture(id);
    full = { id, img };
    // The small copy shows at once; the full picture replaces it when it arrives.
    void phone.call('get', { id });
    const share = info.share ? symbol('share', 'Share', () => compose(id)) : el('span');
    return box('viewer',
      box('top', symbol('back', 'Back', () => void grid()), title, el('span')),
      box('stage', img),
      box('tools', share, symbol('wallpaper', 'Use as wallpaper', () => wear(`photo:${id}`, 'Wallpaper set')),
        symbol('trash', 'Delete', () => confirmDelete(id))));
  }

  function wear(wallpaper: string, said?: string) {
    phone.setLook({ wallpaper });
    phone.keepLook();
    if (said) phone.notice(said);
  }

  function show(id: number) { root.replaceChildren(viewer(id)); }

  function confirmDelete(id: number) {
    const veil = box('veil', box('menu', el('p', 'This photo will be deleted.'), box('card',
      button('row delete', 'Delete Photo', async () => {
        const r = await phone.call('delete', { id });
        if (r.error) { veil.remove(); return phone.notice("Couldn't delete it"); }
        thumbs.delete(id);
        // A later photo can be given this one's number.
        if (phone.look().wallpaper === `photo:${id}`) wear('sunset');
        void grid();
      }),
      button('row cancel', 'Cancel', () => veil.remove()))));
    root.querySelector('.viewer')!.append(veil);
  }

  // A sheet that rises over the photo, like a phone's share screen.
  function compose(id: number) {
    const text = el('textarea');
    text.maxLength = 200;
    text.placeholder = 'Add a message';
    text.setAttribute('aria-label', 'Message');
    const thumb = el('img'); thumb.alt = ''; thumb.src = thumbs.get(id) ?? '';
    const ticked = new Set<string>();
    const roles = box('card');
    for (const name of info.pings) {
      const b = button('row', name, () => {
        if (!ticked.delete(name)) ticked.add(name);
        b.setAttribute('aria-pressed', String(ticked.has(name)));
      });
      b.setAttribute('aria-pressed', 'false');
      roles.append(b);
    }
    const veil = box('veil');
    const send = button('send', 'Send', () => {
      void phone.call('share', { id, message: text.value, pings: Array.from(ticked) });
      veil.remove();
    });
    veil.append(box('sheet',
      box('head', button('cancel', 'Cancel', () => veil.remove()), el('b', 'Discord'), send),
      box('message', text, thumb),
      ...(info.pings.length ? [el('h3', 'Notify'), roles] : [])));
    root.querySelector('.viewer')!.append(veil);
  }

  await grid();
});
