viflare.app('settings', async (root, phone) => {
  const { el } = phone;
  // What the last check or update said, kept across redraws of this screen.
  let update: { error?: string; version?: string; newer?: boolean; notes?: string; installed?: boolean; restarting?: boolean; byHand?: boolean; busy?: string } = {};
  let installed = ''; // the version running now
  let onUpdatePage = false;
  let sure = false; // Update takes two presses: it interrupts everyone
  let checked = false;
  const badge = el('span', '1'); badge.className = 'badge';
  let page = ''; // '' is the list; 'app:pulse' is one app's notifications

  // The coloured square beside each row, as on a real phone.
  const icons: Record<string, [string, string]> = {
    plane: ['#e9653f', 'M10 3.5a1.5 1.5 0 013 0V9l8 4.5v2l-8-2.5v5l2.5 2v1.5L12 20l-3.5 1.5V20l2.5-2v-5l-8 2.5v-2L11 9z'],
    bell: ['#e0486b', 'M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 22h4'],
    moon: ['#6a5acd', 'M20 14A8.5 8.5 0 0110 4a8.5 8.5 0 1010 10z'],
    sound: ['#d9436f', 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11'],
    gear: ['#6d7085', 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2'],
    sun: ['#3f7ee9', 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19'],
    picture: ['#1fa394', 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01'],
    phone: ['#b7791f', 'M8 3h8a2 2 0 012 2v14a2 2 0 01-2 2H8a2 2 0 01-2-2V5a2 2 0 012-2zM10 6h4'],
    hand: ['#3f6fd0', 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z'],
  };
  const icon = (name: string) => {
    const [colour, path] = icons[name];
    const box = el('span'); box.className = 'set-icon'; box.style.background = colour;
    box.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    return box;
  };
  // Apps that never send anything have no switches.
  const silentApps = ['settings', 'store', 'shop', 'camera', 'photos', 'notes', 'contacts', 'calculator',
    'snake', 'jobs', 'business', 'ads'];

  // What a new release added, and what the owner has picked for it so far on this screen.
  interface Question { key: string; label: string; app: boolean; kind?: string; items: unknown; answer?: string; price?: number }
  async function setupPage() {
    const r = await phone.call('extras');
    if (r.error) return phone.notice("Couldn't load that");
    const questions: Question[] = Array.isArray(r.groups) ? r.groups : [];
    const picked: Record<string, { answer: string; price?: number }> = {};
    for (const q of questions) picked[q.key] = { answer: q.answer ?? 'free', price: q.price || undefined };

    const head = el('div'); head.className = 'row';
    const back = el('button', '\u2039', () => void show()); back.className = 'back'; back.setAttribute('aria-label', 'Back to Settings');
    const title = el('span', 'New in ViFlare'); title.className = 'grow';
    head.append(back, title);
    const intro = el('p', 'Choose what your players get. Your config.lua is not changed.'); intro.className = 'soft';

    const cards = questions.map((q) => {
      const card = el('div'); card.className = 'card extra';
      const items = (Array.isArray(q.items) ? q.items : []) as Choice[];
      card.append(el('h2', q.label));
      if (items.length) {
        const peek = el('div'); peek.className = 'su-peek';
        for (const item of items) {
          const figure = el('figure');
          const drawn = phone.preview(q.kind!, item);
          // A sound is heard rather than seen.
          if (q.kind === 'sound') {
            const play = el('button', undefined, () => phone.ring(item.id));
            play.setAttribute('aria-label', `Play ${item.name}`); play.append(drawn); figure.append(play);
          } else figure.append(drawn);
          figure.append(el('figcaption', item.name));
          peek.append(figure);
        }
        card.append(peek);
      }
      const box = el('div'); box.className = 'choices';
      const price = el('input'); price.type = 'number'; price.min = '1'; price.placeholder = 'Price';
      price.value = String(picked[q.key].price ?? ''); price.setAttribute('aria-label', `Price for ${q.label}`);
      price.oninput = () => { picked[q.key].price = Math.floor(Number(price.value)) || undefined; };
      const options = q.app ? [['free', 'On'], ['off', 'Off']] : [['free', 'Free'], ['shop', 'Shop'], ['off', 'Off']];
      const mark = () => {
        for (const b of box.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.value === picked[q.key].answer));
        price.hidden = picked[q.key].answer !== 'shop';
      };
      for (const [value, label] of options) {
        const b = el('button', label, () => { picked[q.key].answer = value; mark(); });
        b.dataset.value = value;
        box.append(b);
      }
      mark();
      card.append(box, price);
      return card;
    });

    const apply = el('button', 'Apply', async () => {
      const unpriced = questions.find((q) => picked[q.key].answer === 'shop' && !(picked[q.key].price! > 0));
      if (unpriced) return phone.notice(`Give ${unpriced.label} a price`);
      const s = await phone.call('extras_save', { answers: picked });
      if (s.error) return phone.notice("Couldn't save");
      await show();
      phone.notice('Saved');
    });
    apply.className = 'go wide';
    const scroll = el('div'); scroll.className = 'su-scroll'; scroll.append(head, intro, ...cards);
    const foot = el('div'); foot.className = 'su-foot'; foot.append(apply);
    const page = el('div'); page.className = 'su'; page.append(scroll, foot);
    root.replaceChildren(page);
  }

  async function ask(name: 'update_check' | 'update_install', busy: string) {
    update = { busy };
    draw();
    const r = await phone.call(name);
    if (r.error) { update = { error: "Couldn't do that" }; draw(); }
  }

  // Its own screen, as a phone's software update is.
  function updatePage() {
    const say = (text: string, cls = 'soft') => { const p = el('p', text); p.className = cls; return p; };
    const head = el('div'); head.className = 'row';
    const back = el('button', '\u2039', () => { onUpdatePage = false; sure = false; void show(); });
    back.className = 'back'; back.setAttribute('aria-label', 'Back to Settings');
    const title = el('span', 'Software Update'); title.className = 'grow';
    head.append(back, title);

    const mark = el('img') as HTMLImageElement; mark.src = '../brand/mark.svg'; mark.alt = '';
    mark.className = 'update-mark';
    const name = el('h2', `ViFlare ${update.newer || update.installed ? update.version : installed}`);
    const box = el('div'); box.className = 'update';
    box.append(mark, name);
    const action = (label: string, run: () => void) => { const b = el('button', label, run); b.className = 'go wide'; return b; };

    if (update.busy || (update.installed && update.restarting)) {
      const bar = el('div'); bar.className = 'progress'; bar.append(el('span'));
      box.append(bar, say(update.busy ?? 'Restarting\u2026'));
    } else if (update.installed) {
      box.append(say('Installed. Restart the server to finish.'));
    } else if (update.newer) {
      if (update.notes) box.append(say(update.notes, 'notes card'));
      if (update.byHand) box.append(say(`You have ${installed}. Download the new version from ViFlare's releases page on GitHub, replace the viflare folder, keep your config.lua and restart the server.`));
      else box.append(say(`You have ${installed}. Updating restarts every player's phone and ends calls in progress.`),
        action(sure ? 'Confirm Update' : 'Update Now', () => {
          if (!sure) { sure = true; return updatePage(); }
          sure = false;
          void ask('update_install', 'Downloading and installing\u2026');
        }));
    } else {
      box.append(say(update.error ?? 'ViFlare is up to date'), action('Check Again', () => void ask('update_check', 'Checking for update\u2026')));
    }
    root.replaceChildren(head, box);
  }

  function draw() {
    badge.hidden = !update.newer;
    if (onUpdatePage) updatePage();
  }
  phone.on('update', (r: any) => { update = r; draw(); });

  // What this release added, a page at a time. The server says what this player has and can buy.
  interface Ware { kind: string; id: string; name: string; price: number; file?: string; ext?: string }
  async function newsPage() {
    const r = await phone.call('news');
    if (r.error) return show();
    const free: { kind: string; items: Ware[] }[] = Array.isArray(r.free) ? r.free : [];
    const shop: Ware[] = Array.isArray(r.shop) ? r.shop : [];

    const box = (className: string, ...children: Node[]) => { const n = el('div'); n.className = className; n.append(...children); return n; };
    const some = <T>(list: T[], most: number) => list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.floor(i * list.length / most)]);
    const skies = ['dunes', 'aurora', 'peaks', 'waves', 'bloom'];
    // The little phone for one thing. A case gets a picture behind it, so it does not sit on black.
    const drawn = (kind: string, item: Ware, n: number) => {
      const pv = phone.preview(kind, item);
      if (kind === 'case') pv.querySelector<HTMLElement>('.pv-screen')!.style.backgroundImage = `url("../wallpapers/${skies[n % 5]}.svg")`;
      return pv;
    };
    const mark = (stage: HTMLElement, host: HTMLElement, words: string) => {
      stage.querySelector('.wn-worn')?.remove();
      const note = el('span', words); note.className = 'wn-tag wn-worn'; host.append(note);
      host.querySelector('.pv')!.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(1)' }], { duration: 320 });
    };

    // Where each little phone goes, by how many there are: across, down, tilt, which is on top.
    const places = [[[0, 0, 0, 1]], [[-62, 0, -8, 1], [62, 0, 8, 2]], [[-96, 24, -13, 1], [96, 24, 13, 1], [0, -12, 0, 2]],
      [[-86, -108, -7, 1], [86, -84, 7, 2], [-86, 104, 5, 3], [86, 128, -5, 4]], [[-104, 40, -18, 1], [104, 40, 18, 1], [-60, 6, -9, 2], [60, 6, 9, 2], [0, -18, 0, 3]]];
    const fan = (kind: string, list: Ware[]) => () => {
      const stage = box('wn-stage');
      list.forEach((item, n) => {
        const [x, y, tilt, z] = places[list.length - 1][n];
        const f = el('button', undefined, () => {
          phone.setLook({ [kind === 'case' ? 'case' : kind]: item.id });
          phone.keepLook();
          if (kind === 'sound') phone.ring(item.id);
          if (kind === 'case') for (const o of stage.children) (o as HTMLElement).style.zIndex = o === f ? '9' : '1';
          mark(stage, f, '\u2713 Yours now');
        });
        f.className = 'wn-pick'; f.setAttribute('aria-label', item.name);
        f.style.cssText = `--x:${x}px;--y:${y}px;--r:${tilt}deg;z-index:${z};animation-delay:${0.1 + n * 0.08}s`;
        const pv = drawn(kind, item, n); pv.style.zoom = kind === 'case' ? '2.05' : '1.4';
        f.append(pv); stage.append(f);
      });
      return stage;
    };

    let wanted: string | undefined; // the Shop thing last tried on
    const rail = () => {
      const stage = box('wn-stage wn-rail');
      some(shop, 3).forEach((w, n) => {
        const h = el('button', undefined, () => {
          phone.tryOn(w.kind, w.id);
          if (w.kind === 'sound') phone.ring(w.id);
          wanted = `${w.kind}/${w.id}`;
          mark(stage, h, w.kind === 'case' || w.kind === 'theme' ? 'Trying it on' : 'Picked');
        });
        h.className = 'wn-hang'; h.setAttribute('aria-label', `${w.name}, ${r.currency}${w.price.toLocaleString('en-US')}`);
        h.style.animationDelay = `${0.1 + n * 0.1}s`;
        const string = el('i'); string.style.height = `${[28, 62, 38][n]}px`;
        const pv = drawn(w.kind, w, n + 2); pv.style.zoom = '1.4';
        const tag = el('span', `${r.currency}${w.price.toLocaleString('en-US')}`); tag.className = 'wn-price';
        h.append(string, pv, tag); stage.append(h);
      });
      return stage;
    };

    const chat = () => box('wn-stage wn-chat', ...[['Bea', 'Docks at 9?'], ['Sam', 'Bringing the boat'], ['', 'On my way'], ['Rio', 'Save me a seat']].map(([who, words], n) => {
      const bubble = box(who ? 'wn-bub' : 'wn-bub wn-me');
      bubble.style.animationDelay = `${0.2 + n * 0.3}s`;
      if (who) bubble.append(el('small', who));
      bubble.append(words);
      return bubble;
    }));
    // What this server's owner has set up, as this player may see it.
    const added = (Array.isArray(r.apps) ? r.apps : []).map((a: { id: string }) => phone.apps().find((x) => x.id === a.id)).filter(Boolean) as PhoneApp[];
    const grid = () => box('wn-stage wn-apps', ...added.map((app, n) => {
      const tile = box('wn-app', phone.icon(app), el('span', app.name));
      tile.style.animationDelay = `${0.1 + n * 0.08}s`;
      return tile;
    }));
    const words: Record<string, [string, string]> = {
      case: ['Fresh\ncases.', 'Tap one to wear it.'], wallpaper: ['New\nviews.', 'Tap one to put it on.'], theme: ['New\ncolours.', 'Tap one to use it.'],
      icons: ['New\nicons.', 'Tap one to use them.'], sound: ['New\nsounds.', 'Tap one to choose it.'],
    };
    const pages: { tone: string; title: string; sub: string; body: () => HTMLElement }[] = [
      ...free.map((g) => ({ tone: g.kind === 'case' ? 'wn-hot' : 'wn-night', title: words[g.kind][0], sub: words[g.kind][1], body: fan(g.kind, some(g.items, g.kind === 'case' ? 5 : 4)) })),
      ...(added.length ? [{ tone: 'wn-night', title: 'More\napps.', sub: added.every((a) => a.installed) ? 'Already on your phone.' : 'Get them in the App Store.', body: grid }] : []),
      ...(r.groups ? [{ tone: 'wn-night', title: 'Bring the\nwhole crew.', sub: 'Group chats, up to 16 of you.', body: chat }] : []),
      ...(shop.length ? [{ tone: 'wn-hot', title: 'Treat\nyourself.', sub: 'New in the Shop. Tap to try.', body: rail }] : []),
    ];
    if (!pages.length) return show();

    let at = 0;
    const turn = () => {
      const { tone, title, sub, body } = pages[at];
      const last = at === pages.length - 1;
      const bars = box('wn-bars', ...pages.map((_, n) => { const i = el('i'); if (n <= at) i.className = 'on'; return i; }));
      const next = el('button', !last ? 'Next' : shop.length ? 'Open Shop' : 'Done', () => {
        if (!last) { at++; turn(); }
        else if (shop.length) phone.open('shop', wanted);
        else void show();
      });
      next.className = 'wn-next';
      const close = el('button', '\u2715', () => phone.home()); close.className = 'wn-close'; close.setAttribute('aria-label', 'Close');
      const subline = el('p', sub); subline.className = 'wn-sub';
      root.replaceChildren(box(`wn ${tone}`, bars, el('h1', title), subline, body(), next, close));
    };
    turn();
  }

  async function show() {
    const r = await phone.call('get');
    if (r.error) return phone.notice("Couldn't load settings");
    const look: Look = phone.look();

    const save = async (change: Partial<Look>) => {
      // The look as it is now: the phone may have been dragged since this screen was drawn.
      const s = await phone.call('save', { ...phone.look(), ...change });
      if (s.error) return phone.notice("Couldn't save");
      phone.setLook(change);
      await show();
    };

    // A theme's two main colours, read from its own stylesheet, so an owner's theme needs nothing extra.
    const swatch = async (b: HTMLElement, id: string) => {
      const css = await (await fetch(id === 'default' ? '../html/phone.css' : `../themes/${encodeURIComponent(id)}.css`)).text();
      const colour = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{3,8})`))?.[1];
      const ground = colour('ground'), hot = colour('hot');
      if (!ground || !hot) return;
      const dot = el('span'); dot.className = 'swatch';
      dot.style.background = `linear-gradient(90deg, ${ground} 50%, ${hot} 50%)`;
      b.prepend(dot);
    };

    const picker = (title: string, key: 'theme' | 'wallpaper' | 'icons' | 'carrier' | 'sound' | 'ringtone' | 'corner' | 'case', list: unknown) => {
      const boxes = new Map<string, HTMLElement>();
      const boxFor = (group: string) => {
        let box = boxes.get(group);
        if (!box) { box = el('div'); box.className = 'choices'; boxes.set(group, box); }
        return box;
      };
      for (const c of (Array.isArray(list) ? list : []) as Choice[]) {
        const b = el('button', c.name, () => {
          if (key === 'sound' || key === 'ringtone') phone.ring(c.id || phone.look().sound);
          void save({ [key]: c.id });
        });
        b.setAttribute('aria-pressed', String((look[key] ?? '') === c.id));
        if (key === 'theme') void swatch(b, c.id);
        // A case is worn by a little phone, with the name underneath.
        if (key === 'case') { b.className = 'tile'; b.replaceChildren(phone.preview('case', c), el('span', c.name)); }
        // A wallpaper shows its picture, with the name underneath.
        if (key === 'wallpaper' && c.file) {
          b.className = 'paper';
          b.style.backgroundImage = `url("../wallpapers/${encodeURIComponent(c.file)}")`;
          b.replaceChildren(el('span', c.name));
        }
        boxFor(c.group ?? '').append(b);
      }
      // Grouped choices get a small heading each; the ones with no group come first, without one.
      return [el('h2', title), ...[...boxes].flatMap(([group, box]) => {
        if (!group) return [box];
        const heading = el('p', group); heading.className = 'soft group';
        return [heading, box];
      })];
    };

    const go = (to: string) => { page = to; void show().then(() => { if (root.parentElement) root.parentElement.scrollTop = 0; }); };
    const span = (text: string, className = '') => { const n = el('span', text); n.className = className; return n; };
    const card = (...rows: Node[]) => { const n = el('div'); n.className = 'card set'; n.append(...rows); return n; };
    const toggle = (name: string, on: boolean, change: Partial<Look>, lead?: Node) => {
      const row = el('button', undefined, () => void save(change));
      row.className = 'row';
      row.setAttribute('aria-pressed', String(on));
      const sw = span('', 'switch'); sw.append(el('span'));
      row.append(...(lead ? [lead] : []), span(name, 'grow'), sw);
      return row;
    };
    const link = (name: string, to: () => void, lead?: Node, ...tail: Node[]) => {
      const row = el('button', undefined, to); row.className = 'row';
      row.append(...(lead ? [lead] : []), span(name, 'grow'), ...tail, span('\u203a', 'soft'));
      return row;
    };
    const sub = (name: string, lead: string, id: string) => link(name, () => go(id), icon(lead));
    const places = () => phone.look().layout ? phone.look().layout.split(',') : ['0', '0', '0', '0', '1', '1'];
    const lock = (name: string, at: number) => {
      const row = toggle(name, places()[at] === '1', {});
      row.onclick = () => {
        const next = places();
        next[at] = next[at] === '1' ? '0' : '1';
        void save({ layout: next.join(',') });
      };
      return row;
    };

    installed = r.choices?.version ?? '';
    badge.hidden = !update.newer;
    const software = link('Software Update', () => { onUpdatePage = true; draw(); }, undefined, badge);
    const fresh = span('New', 'badge word');

    const back = (to: string, label: string) => phone.back(label, () => go(to));
    const show_ = (title: string, ...body: Node[]) => root.replaceChildren(back('', 'Settings'), el('h1', title), ...body);
    const off = (look.muted ?? '').split(',').filter(Boolean);
    const others = phone.apps().filter((a) => a.installed && !silentApps.includes(a.id));

    if (page.startsWith('app:')) {
      const app = others.find((a) => a.id === page.slice(4));
      if (!app) return go('notifications');
      // "pulse" is off altogether, "~pulse" arrives without a sound.
      const flip = (entry: string) => ({ muted: (off.includes(entry) ? off.filter((x) => x !== entry) : [...off, entry]).join(',') });
      const allowed = !off.includes(app.id);
      root.replaceChildren(back('notifications', 'Notifications'), el('h1', app.name), card(
        toggle('Allow notifications', allowed, flip(app.id)),
        ...(allowed ? [toggle('Sounds', !off.includes(`~${app.id}`), flip(`~${app.id}`))] : [])));
    } else if (page === 'notifications') {
      show_('Notifications',
        card(...others.map((a) => link(a.name, () => go(`app:${a.id}`), phone.icon(a), span(off.includes(a.id) ? 'Off' : off.includes(`~${a.id}`) ? 'Silent' : 'On', 'soft')))),
        ...picker('Pop-ups while closed', 'corner', [
          { id: '', name: 'Auto' }, { id: 'top-left', name: 'Top left' }, { id: 'top', name: 'Top' },
          { id: 'top-right', name: 'Top right' }, { id: 'bottom-left', name: 'Bottom left' }, { id: 'bottom-right', name: 'Bottom right' },
        ]));
    } else if (page === 'sounds') {
      show_('Sounds',
        ...picker('Message sound', 'sound', r.choices?.sounds),
        ...picker('Ringtone', 'ringtone', [{ id: '', name: 'Same' }, ...(r.choices?.sounds ?? [])]));
    } else if (page === 'display') {
      show_('Display',
        card(toggle('Dark mode', look.mode === 'dark', { mode: look.mode === 'dark' ? 'light' : 'dark' }),
          toggle('Frosted panels', look.frost, { frost: !look.frost })),
        ...picker('Theme', 'theme', r.choices?.themes),
        ...picker('Icons', 'icons', r.choices?.icons));
    } else if (page === 'wallpaper') {
      show_('Wallpaper', ...picker('Choose a wallpaper', 'wallpaper', r.choices?.wallpapers));
    } else if (page === 'case') {
      show_('Case', ...picker('Choose a case', 'case', r.choices?.cases));
    } else if (page === 'privacy') {
      show_('Privacy', card(
        toggle('Hide my number', !!look.hideid, { hideid: !look.hideid }),
        toggle('Show when online', !!look.online, { online: !look.online })));
    } else if (page === 'general') {
      const reset = el('button', 'Reset positions', () => void save({ layout: '' })); reset.className = 'row';
      const about = el('div'); about.className = 'about';
      const logo = el('img') as HTMLImageElement; logo.src = '../brand/logo.svg'; logo.alt = 'ViFlare';
      about.append(logo, ...(r.choices?.version ? [el('span', `Version ${r.choices.version}`)] : []));
      const updates = [
        ...(r.admin ? [software] : []),
        ...(r.setup ? [link('New in ViFlare', () => void setupPage())] : []),
        ...(r.news ? [link("What's new", () => void newsPage(), undefined, ...(r.news.fresh ? [fresh] : []))] : []),
      ];
      show_('General', card(...updates),
        card(lock('Lock phone position', 4), lock('Lock small view', 5), toggle('Swap side buttons', !!look.swap, { swap: !look.swap }), reset),
        ...picker('Carrier', 'carrier', r.choices?.carriers), about);
    } else {
      const mine = el('div'); mine.className = 'row';
      mine.append(span('My number', 'grow'), span(r.number, 'soft'));
      const old = el('div'); old.className = 'card set';
      if (r.stale) {
        old.append(el('h2', 'Optional apps need updating'), el('p', r.stale.join(', ')),
          el('p', 'Unzip the newest apps zip over the old folders, then restart the server. Update Now does not change them.'));
      }
      root.replaceChildren(
        el('h1', 'Settings'),
        card(mine),
        // Waiting things sit at the top, as a phone's update does.
        ...(r.stale ? [old] : []),
        ...(r.admin && update.newer ? [card(software)] : []),
        card(toggle('Airplane mode', !!look.airplane, { airplane: !look.airplane }, icon('plane'))),
        card(sub('Notifications', 'bell', 'notifications'), sub('Sounds', 'sound', 'sounds'), toggle('Do Not Disturb', !!look.dnd, { dnd: !look.dnd }, icon('moon'))),
        card(link('General', () => go('general'), icon('gear'), ...(r.news?.fresh ? [fresh] : [])), sub('Display', 'sun', 'display'),
          sub('Wallpaper', 'picture', 'wallpaper'), sub('Case', 'phone', 'case')),
        card(sub('Privacy', 'hand', 'privacy')));
    }
    // Looked for on the way in, so a new version shows as a badge without being asked.
    if (r.admin && !checked) { checked = true; void phone.call('update_check'); }
  }

  await (phone.data === 'new' ? setupPage() : phone.data === 'whatsnew' ? newsPage() : show());
});
