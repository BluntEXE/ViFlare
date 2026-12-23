viflare.app('settings', async (root, phone) => {
  const { el } = phone;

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

    const picker = (title: string, key: 'theme' | 'wallpaper' | 'icons' | 'carrier' | 'sound' | 'corner', list: unknown) => {
      const box = el('div'); box.className = 'choices';
      for (const c of (Array.isArray(list) ? list : []) as Choice[]) {
        const b = el('button', c.name, () => {
          if (key === 'sound') phone.ring(c.id);
          void save({ [key]: c.id });
        });
        b.setAttribute('aria-pressed', String((look[key] ?? '') === c.id));
        if (key === 'theme') void swatch(b, c.id);
        // A wallpaper shows its picture, with the name underneath.
        if (key === 'wallpaper' && c.file) {
          b.className = 'paper';
          b.style.backgroundImage = `url("../wallpapers/${encodeURIComponent(c.file)}")`;
          b.replaceChildren(el('span', c.name));
        }
        box.append(b);
      }
      return [el('h2', title), box];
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

    const about = el('div'); about.className = 'about';
    const logo = el('img') as HTMLImageElement; logo.src = '../brand/logo.svg'; logo.alt = 'ViFlare';
    about.append(logo, ...(r.choices?.version ? [el('span', `Version ${r.choices.version}`)] : []));

    root.replaceChildren(
      el('h1', 'Settings'), card,
      ...picker('Theme', 'theme', r.choices?.themes),
      ...picker('Wallpaper', 'wallpaper', r.choices?.wallpapers),
      ...picker('Icons', 'icons', r.choices?.icons),
      ...picker('Carrier', 'carrier', r.choices?.carriers),
      ...picker('Sound', 'sound', r.choices?.sounds),
      ...picker('Pop-ups while closed', 'corner', [
        { id: '', name: 'Auto' }, { id: 'top-left', name: 'Top left' }, { id: 'top', name: 'Top' },
        { id: 'top-right', name: 'Top right' }, { id: 'bottom-left', name: 'Bottom left' }, { id: 'bottom-right', name: 'Bottom right' },
      ]),
      about,
    );
  }

  await show();
});
