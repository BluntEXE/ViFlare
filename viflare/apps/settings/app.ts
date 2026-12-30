viflare.app('settings', async (root, phone) => {
  const { el } = phone;
  // What the last check or update said, kept across redraws of this screen.
  let update: { error?: string; version?: string; newer?: boolean; notes?: string; installed?: boolean; restarting?: boolean; busy?: string } = {};
  let installed = ''; // the version running now
  let onUpdatePage = false;
  let sure = false; // Update takes two presses: it interrupts everyone
  let checked = false;
  const badge = el('span', '1'); badge.className = 'badge';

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
      box.append(say(`You have ${installed}. Updating restarts every player's phone and ends calls in progress.`),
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

    const toggle = (name: string, on: boolean, change: Partial<Look>) => {
      const row = el('button', undefined, () => void save(change));
      row.className = 'row';
      row.setAttribute('aria-pressed', String(on));
      const label = el('span', name); label.className = 'grow';
      const sw = el('span'); sw.className = 'switch'; sw.append(el('span'));
      row.append(label, sw);
      return row;
    };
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
    const reset = el('button', 'Reset positions', () => void save({ layout: '' })); reset.className = 'row';
    const mine = el('div'); mine.className = 'row';
    const what = el('span', 'Your number'); what.className = 'grow';
    mine.append(what, el('span', r.number));
    const card = el('div'); card.className = 'card'; card.append(
      toggle('Dark mode', look.mode === 'dark', { mode: look.mode === 'dark' ? 'light' : 'dark' }),
      toggle('Frosted panels', look.frost, { frost: !look.frost }),
      lock('Lock phone position', 4),
      lock('Lock small view', 5), toggle('Swap side buttons', !!look.swap, { swap: !look.swap }), reset, mine);

    installed = r.choices?.version ?? '';
    const software = el('div'); software.className = 'card';
    const row = el('button', undefined, () => { onUpdatePage = true; draw(); }); row.className = 'row';
    const label = el('span', 'Software Update'); label.className = 'grow';
    const arrow = el('span', '\u203a'); arrow.className = 'soft';
    badge.hidden = !update.newer;
    row.append(label, badge, arrow);
    software.append(row);

    const setup = el('div'); setup.className = 'card';
    const open = el('button', undefined, () => void setupPage()); open.className = 'row';
    const what2 = el('span', 'New in ViFlare'); what2.className = 'grow';
    const arrow2 = el('span', '\u203a'); arrow2.className = 'soft';
    open.append(what2, arrow2);
    setup.append(open);

    const news = el('div'); news.className = 'card';
    const again = el('button', undefined, () => void newsPage()); again.className = 'row';
    const what3 = el('span', "What's new"); what3.className = 'grow';
    const arrow3 = el('span', '\u203a'); arrow3.className = 'soft';
    const fresh = el('span', 'New'); fresh.className = 'badge word';
    again.append(what3, ...(r.news?.fresh ? [fresh] : []), arrow3);
    news.append(again);

    const old = el('div'); old.className = 'card';
    if (r.stale) {
      old.append(el('h2', 'Optional apps need updating'), el('p', r.stale.join(', ')),
        el('p', 'Unzip the newest apps zip over the old folders, then restart the server. Update Now does not change them.'));
    }

    const about = el('div'); about.className = 'about';
    const logo = el('img') as HTMLImageElement; logo.src = '../brand/logo.svg'; logo.alt = 'ViFlare';
    about.append(logo, ...(r.choices?.version ? [el('span', `Version ${r.choices.version}`)] : []));

    root.replaceChildren(
      el('h1', 'Settings'), ...(r.stale ? [old, el('p')] : []), ...(r.news ? [news, el('p')] : []), ...(r.setup ? [setup, el('p')] : []), ...(r.admin ? [software, el('p')] : []), card,
      ...picker('Theme', 'theme', r.choices?.themes),
      ...picker('Wallpaper', 'wallpaper', r.choices?.wallpapers),
      ...picker('Case', 'case', r.choices?.cases),
      ...picker('Icons', 'icons', r.choices?.icons),
      ...picker('Carrier', 'carrier', r.choices?.carriers),
      ...picker('Message sound', 'sound', r.choices?.sounds),
      ...picker('Ringtone', 'ringtone', [{ id: '', name: 'Same' }, ...(r.choices?.sounds ?? [])]),
      ...picker('Pop-ups while closed', 'corner', [
        { id: '', name: 'Auto' }, { id: 'top-left', name: 'Top left' }, { id: 'top', name: 'Top' },
        { id: 'top-right', name: 'Top right' }, { id: 'bottom-left', name: 'Bottom left' }, { id: 'bottom-right', name: 'Bottom right' },
      ]),
      about,
    );
    // Looked for on the way in, so a new version shows as a badge without being asked.
    if (r.admin && !checked) { checked = true; void phone.call('update_check'); }
  }

  await (phone.data === 'new' ? setupPage() : phone.data === 'whatsnew' ? newsPage() : show());
});
