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

    const picker = (title: string, key: 'theme' | 'wallpaper' | 'icons' | 'carrier', list: unknown) => {
      const box = el('div'); box.className = 'choices';
      for (const c of (Array.isArray(list) ? list : []) as Choice[]) {
        const b = el('button', c.name, () => void save({ [key]: c.id }));
        b.setAttribute('aria-pressed', String(look[key] === c.id));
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
      lock('Lock small view', 5), reset, mine);

    root.replaceChildren(
      el('h1', 'Settings'), card,
      ...picker('Theme', 'theme', r.choices?.themes),
      ...picker('Wallpaper', 'wallpaper', r.choices?.wallpapers),
      ...picker('Icons', 'icons', r.choices?.icons),
      ...picker('Carrier', 'carrier', r.choices?.carriers),
    );
  }

  await show();
});
