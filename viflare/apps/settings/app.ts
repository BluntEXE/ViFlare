viflare.app('settings', async (root, phone) => {
  const { el } = phone;
  // What the last check or update said, kept across redraws of this screen.
  let update: { error?: string; version?: string; newer?: boolean; notes?: string; installed?: boolean; restarting?: boolean; busy?: string } = {};
  let installed = ''; // the version running now
  let onUpdatePage = false;
  let checked = false;
  const badge = el('span', '1'); badge.className = 'badge';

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
    const back = el('button', '\u2039', () => { onUpdatePage = false; void show(); });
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
      box.append(say(`You have ${installed}. The phone restarts for everyone on the server.`),
        action('Update Now', () => void ask('update_install', 'Downloading and installing\u2026')));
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

    installed = r.choices?.version ?? '';
    const software = el('div'); software.className = 'card';
    const row = el('button', undefined, () => { onUpdatePage = true; draw(); }); row.className = 'row';
    const label = el('span', 'Software Update'); label.className = 'grow';
    const arrow = el('span', '\u203a'); arrow.className = 'soft';
    badge.hidden = !update.newer;
    row.append(label, badge, arrow);
    software.append(row);

    const about = el('div'); about.className = 'about';
    const logo = el('img') as HTMLImageElement; logo.src = '../brand/logo.svg'; logo.alt = 'ViFlare';
    about.append(logo, ...(r.choices?.version ? [el('span', `Version ${r.choices.version}`)] : []));

    root.replaceChildren(
      el('h1', 'Settings'), ...(r.admin ? [software, el('p')] : []), card,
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
    // Looked for on the way in, so a new version shows as a badge without being asked.
    if (r.admin && !checked) { checked = true; void phone.call('update_check'); }
  }

  await show();
});
