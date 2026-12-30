viflare.app('shop', async (root, phone) => {
  const { el } = phone;
  interface Ware { kind: string; id: string; name: string; price: number; group?: string; file?: string; ext?: string; owned: boolean }
  const titles: Record<string, string> = { case: 'Cases', theme: 'Themes', wallpaper: 'Wallpapers', icons: 'Icons', sound: 'Sounds' };
  const use: Record<string, string> = { case: 'Wear it', theme: 'Use it', wallpaper: 'Use it', icons: 'Use them', sound: 'Use it' };

  const box = (className: string, ...children: Node[]) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const text = <K extends keyof HTMLElementTagNameMap>(tag: K, words: string, className = '') => { const n = el(tag, words); n.className = className; return n; };
  const scroll = box('sh-scroll');
  const foot = box('sh-foot');
  const view = box('sh', scroll, foot);
  let wares: Ware[] = [], currency = '$', kind = '', picked = '', sure = false, paying = '';
  const price = (w: Ware) => `${currency}${w.price.toLocaleString('en-US')}`;

  // Each thing is built once, so picking one does not fetch and redraw the rail.
  const hangers = new Map<string, HTMLButtonElement>();
  const key = (w: Ware) => `${w.kind}/${w.id}`;
  function hanger(w: Ware) {
    let b = hangers.get(key(w));
    if (b) return b;
    b = el('button', undefined, () => {
      picked = key(w); sure = false;
      phone.tryOn(w.kind, w.id);
      if (w.kind === 'sound') phone.ring(w.id);
      mark();
    });
    b.className = 'sh-hang';
    const tag = box(w.owned ? 'sh-tag sh-yours' : 'sh-tag', text('b', w.owned ? 'Yours' : price(w)));
    b.append(phone.preview(w.kind, w), tag);
    b.setAttribute('aria-label', `${w.name}, ${w.owned ? 'yours' : price(w)}`);
    hangers.set(key(w), b);
    return b;
  }

  // The bar at the bottom: what is picked, and the one button for it.
  function mark() {
    for (const [k, b] of hangers) b.setAttribute('aria-pressed', String(k === picked));
    const w = wares.find((x) => key(x) === picked && x.kind === kind);
    if (!w) return foot.replaceChildren();
    const about = box('sh-what', text('b', w.name), text('span', w.group ?? titles[w.kind]));
    const act = el('button', w.owned ? use[w.kind] : sure ? `Confirm ${price(w)}` : `Buy for ${price(w)}`, async () => {
      if (w.owned) {
        phone.setLook({ [w.kind]: w.id });
        phone.keepLook();
        return phone.notice("Done. It's on your phone.");
      }
      // Money takes two presses.
      if (!sure) { sure = true; return mark(); }
      act.disabled = true;
      paying = key(w);
      const s = await phone.call('buy', { kind: w.kind, id: w.id });
      if (s.error) { sure = false; mark(); phone.notice(s.error === 'waiting' ? 'Still waiting for that payment' : "Couldn't buy it"); }
    });
    act.className = 'go';
    foot.replaceChildren(about, act);
  }

  // Empty hooks fill the last row, so the rail always reaches across.
  function rail() {
    const items: HTMLElement[] = wares.filter((w) => w.kind === kind).map(hanger);
    while (items.length % 3) items.push(box('sh-hang'));
    return items;
  }

  function draw() {
    const kinds = [...new Set(wares.map((w) => w.kind))];
    if (!kinds.includes(kind)) kind = kinds[0] ?? '';
    const tabs = box('call-tabs', ...kinds.map((k) => {
      const b = el('button', titles[k], () => { kind = k; scroll.scrollTop = 0; draw(); });
      b.setAttribute('aria-pressed', String(k === kind));
      return b;
    }));
    scroll.replaceChildren(el('h1', 'Shop'),
      text('p', wares.length ? 'Tap anything to try it on' : 'Nothing is for sale yet.', 'sh-sub'),
      ...(kinds.length > 1 ? [tabs] : []),
      box('sh-rail', ...rail()));
    mark();
  }

  async function show() {
    const r = await phone.call('list');
    if (r.error) return phone.notice("Couldn't open the Shop");
    wares = Array.isArray(r.wares) ? r.wares : [];
    currency = r.currency;
    hangers.clear();
    root.replaceChildren(view);
    draw();
  }

  // What was just paid for goes straight on. Anything else unlocked, say a gift, is only announced.
  phone.on('unlocked', (d: { kind: string; id: string }) => {
    sure = false;
    const worn = paying === `${d.kind}/${d.id}`;
    if (worn) { paying = ''; phone.setLook({ [d.kind]: d.id }); phone.keepLook(); }
    phone.notice(worn ? "It's yours, and on your phone." : "It's yours.");
    void show();
  });
  // Another app may send the player here with something picked, as 'kind/id'.
  if (phone.data) { picked = phone.data; kind = picked.split('/')[0]; }
  await show();
  const sent = wares.find((w) => key(w) === picked);
  if (sent) phone.tryOn(sent.kind, sent.id);
});
