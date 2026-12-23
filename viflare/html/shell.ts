(() => {
  type App = PhoneApp;
  interface Note { app: string; title: string; text: string; time: string }
  const inGame = typeof GetParentResourceName === 'function';
  const $ = (id: string) => document.getElementById(id)!;
  const mounts = new Map<string, Mount>();
  const listeners = new Map<string, (data: any) => void>();
  const drawn: Record<string, string> = {
    contacts: 'M12 11a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
    messages: 'M4 5h16v11H10l-5 4v-4H4z',
    store: 'M5 8h14l-1 12H6zM9 8V6a3 3 0 016 0v2',
    settings: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
    notes: 'M6 3h9l4 4v14H6zM9 10h7M9 14h7M9 18h4',
    calculator: 'M6 3h12v18H6zM9 7h6M9 12h0M12 12h0M15 12h0M9 16h0M12 16h0M15 16h0',
  };
  let apps: App[] = [];
  let notes: Note[] = [];
  let current: App | null = null;
  let look: Look = { mode: 'dark', theme: 'default', wallpaper: 'sunset', icons: 'default', carrier: 'flare', frost: false, dnd: false, layout: '', sound: 'chime', corner: '', volume: 100, swap: false };
  let serverCorner = 'top-right';
  const placeToasts = () => { $('toasts').dataset.corner = look.corner || serverCorner; };
  let choices: { wallpapers: Choice[]; icons: Choice[]; carriers: Choice[]; sounds: Choice[] } = { wallpapers: [], icons: [], carriers: [], sounds: [] };
  let quiet = false;

  window.viflare = { app: (id, mount) => { mounts.set(id, mount); } };

  async function native(name: string, body: unknown): Promise<any> {
    if (!inGame) return mock(body as { app: string; name: string });
    const r = await fetch(`https://${GetParentResourceName()}/${name}`, { method: 'POST', body: JSON.stringify(body) });
    return r.json();
  }

  function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, onclick?: () => void) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (onclick) node.addEventListener('click', onclick);
    return node;
  }

  function flash(parent: HTMLElement, node: HTMLElement, ms: number) {
    parent.append(node);
    setTimeout(() => node.remove(), ms);
  }

  // Themes, wallpapers and icon packs are files in this resource; the owner lists them in config.lua.
  function setLook(change: Partial<Look>) {
    look = { ...look, ...change };
    document.documentElement.dataset.mode = look.mode;
    document.documentElement.classList.toggle('frost', look.frost);
    readLayout();
    place();
    placeToasts();
    $('phone').classList.toggle('swap', !!look.swap);
    $('mini').classList.toggle('swap', !!look.swap);
    const css = $('theme') as HTMLLinkElement;
    if (look.theme === 'default') css.removeAttribute('href');
    else css.href = `../themes/${encodeURIComponent(look.theme)}.css`;
    const file = choices.wallpapers.find((w) => w.id === look.wallpaper)?.file ?? 'sunset.svg';
    $('wallpaper').style.backgroundImage = `url("../wallpapers/${encodeURIComponent(file)}")`;
    $('miniWallpaper').style.backgroundImage = `url("../wallpapers/${encodeURIComponent(file)}")`;
    $('carrier').textContent = choices.carriers.find((c) => c.id === look.carrier)?.name ?? '';
    render();
  }

  // One audio player for the life of the page. The browser may hold it "suspended" until the player has
  // clicked in the phone; a chime that cannot play then is skipped, not saved up.
  let audio: AudioContext | null = null;
  const player = () => (audio ??= new AudioContext());
  document.addEventListener('pointerdown', () => void player().resume());

  // A short two-note chime, made here so no sound file is needed.
  const loudness = () => (look.volume ?? 100) / 100;
  function chime() {
    const out = player();
    if (out.state !== 'running') return;
    const tone = out.createOscillator(), volume = out.createGain();
    tone.frequency.setValueAtTime(880, out.currentTime);
    tone.frequency.setValueAtTime(1320, out.currentTime + 0.12);
    volume.gain.setValueAtTime(0.08 * loudness() + 0.0001, out.currentTime);
    volume.gain.exponentialRampToValueAtTime(0.00005, out.currentTime + 0.35);
    tone.connect(volume).connect(out.destination);
    tone.start();
    tone.stop(out.currentTime + 0.35);
  }

  // The player's pop-up sound: a file the owner listed, or the built-in chime (also if the file won't play).
  function ring(id = look.sound) {
    if (!loudness()) return;
    if (id === 'none') return;
    const file = choices.sounds.find((s) => s.id === id)?.file;
    if (!file) return chime();
    void playFile(file).catch((e) => { console.log(`viflare: ${file} did not play: ${e}`); chime(); });
  }

  // Fetched and played like the chime: an <audio> element cannot read a resource's files in every game browser.
  async function playFile(file: string) {
    const out = player();
    if (out.state !== 'running') return;
    const res = await fetch(`../sounds/${encodeURIComponent(file)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const source = out.createBufferSource();
    source.buffer = await out.decodeAudioData(await res.arrayBuffer());
    const gain = out.createGain();
    gain.gain.value = loudness();
    source.connect(gain).connect(out.destination);
    source.start();
  }

  // While a text box has the cursor, the keys are for typing, not walking.
  const typing = (on: boolean) => { if (inGame) void native('typing', { on }).catch(() => {}); };
  const box = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
  document.addEventListener('focusin', (e) => { if (box(e.target)) typing(true); });
  document.addEventListener('focusout', (e) => { if (box(e.target)) typing(false); });

  function home() {
    thumb.className = '';
    typing(false);
    current = null;
    listeners.clear();
    $('app').replaceChildren();
    $('app').hidden = true;
    $('home').hidden = false;
    $('glass').classList.add('home');
  }

  const load = (id: string) => new Promise<void>((done, fail) => {
    const s = el('script');
    s.src = `../apps/${id}/app.js`;
    s.onload = () => done();
    s.onerror = () => { s.remove(); fail(new Error('not found')); };
    document.head.append(s);
  });

  const phoneFor = (app: App): Phone => ({
    call: (name, data) => native('app', { app: app.id, name, data: data ?? {} }).catch(() => ({ error: 'failed' })),
    on: (event, fn) => { if (current === app) listeners.set(event, fn); },
    home,
    open: (id) => void openApp(id),
    apps: () => apps,
    icon,
    setInstalled: (id, installed) => {
      apps = apps.map((a) => a.id === id ? { ...a, installed } : a);
      render();
    },
    look: () => look,
    setLook,
    ring,
    el,
    notice: (text) => {
      const node = el('div', text);
      node.className = 'notice';
      flash($('app'), node, 3000);
    },
  });

  async function openApp(id: string) {
    const app = apps.find((a) => a.id === id);
    if (!app) return;
    $('tray').hidden = true;
    current = app;
    // Opening Messages clears its notifications; its own list still marks what is unread.
    if (id === 'messages') { notes = notes.filter((n) => n.app !== 'messages'); showNotes(); }
    listeners.clear();
    const root = el('div');
    $('app').replaceChildren(root);
    $('home').hidden = true;
    $('app').hidden = false;
    $('glass').classList.remove('home');
    try {
      if (!mounts.has(id)) await load(id);
      if (current === app && root.isConnected) await mounts.get(id)!(root, phoneFor(app));
    } catch (e) {
      console.error(e);
      root.textContent = "This app didn't load.";
    }
  }

  function icon(app: App) {
    const box = el('span');
    box.className = `icon ${app.id}`;
    const usual = () => {
      if (drawn[app.id]) {
        box.innerHTML = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${drawn[app.id]}"/></svg>`;
      } else if (app.icon.includes('.')) box.replaceChildren(picture(`../${app.icon}`));
      else box.textContent = app.icon;
    };
    const pack = choices.icons.find((c) => c.id === look.icons);
    if (!pack || pack.id === 'default') usual();
    else {
      // A pack need not cover every app: a missing picture falls back to the usual icon.
      const img = picture(`../icons/${encodeURIComponent(pack.id)}/${encodeURIComponent(app.id)}.${pack.ext ?? 'png'}`);
      img.onerror = () => { img.remove(); usual(); };
      box.append(img);
    }
    return box;
  }

  function picture(src: string) {
    const img = el('img');
    img.alt = '';
    img.src = src;
    return img;
  }

  function render() {
    const button = (app: App, label: boolean) => {
      const b = el('button', undefined, () => void openApp(app.id));
      b.setAttribute('aria-label', app.name);
      b.append(icon(app), ...(label ? [el('span', app.name)] : []));
      return b;
    };
    const docked = (a: App) => a.builtin && ['messages', 'contacts', 'store', 'settings'].includes(a.id);
    $('dock').replaceChildren(...apps.filter(docked).map((a) => button(a, false)));
    $('grid').replaceChildren(...apps.filter((a) => !docked(a) && a.installed).map((a) => button(a, true)));
  }

  function card(n: Note) {
    const b = el('button', undefined, () => {
      notes = notes.filter((other) => other !== n);
      showNotes();
      void openApp(n.app);
    });
    b.className = 'note';
    const head = el('b', n.title);
    head.append(el('small', n.time));
    b.append(head, el('span', n.text));
    return b;
  }

  function showNotes() {
    $('dot').hidden = !notes.length;
    const newest = quiet ? undefined : notes[0];
    $('miniNote').replaceChildren(...(newest ? [el('b', newest.title), el('span', newest.text)] : []));
    // Do not disturb keeps them off the home screen; the tray still has them.
    $('peek').replaceChildren(...(quiet ? [] : notes.slice(0, 1)).map(card));
    $('notes').replaceChildren(...(notes.length ? notes.map(card) : [el('p', 'No notifications')]));
  }

  // The game's clock once the client has sent it; the PC's in the browser preview.
  let game: { hours: number; minutes: number; day: number } | null = null;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const two = (n: number) => String(n).padStart(2, '0');
  const now = () => game ? `${two(game.hours)}:${two(game.minutes)}` : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  function tick() {
    $('date').textContent = days[game?.day ?? new Date().getDay()];
    $('time').textContent = now();
    $('clock').textContent = now();
    $('miniClock').textContent = now();
    $('miniDate').textContent = $('date').textContent;
  }

  // Signal bars come from the server's ping; timing the round trip is the fallback.
  async function ping() {
    if ($('phone').hidden) return;
    const start = performance.now();
    const r = await native('app', { app: 'phone', name: 'hello', data: {} }).catch(() => ({ error: 'failed' }));
    const timed = Math.round(performance.now() - start);
    const ms = Math.max(1, typeof r.ping === 'number' && r.ping > 0 ? r.ping : timed);
    const bars = r.error ? 0 : ms < 80 ? 3 : ms < 180 ? 2 : 1;
    $('signal').querySelectorAll('rect').forEach((bar, i) => bar.classList.toggle('off', i >= bars));
    // Words, not milliseconds: the game's own ping readout measures differently and would disagree.
    $('network').textContent = `${$('carrier').textContent} · ${['No signal', 'Weak signal', 'Fair signal', 'Good signal'][bars]}`;
  }


  // Where the phone and its small view sit: offsets from their usual corners, kept on screen.
  let spot = { px: 0, py: 0, mx: 0, my: 0, lockPhone: true, lockMini: true };
  let mini = false;     // minimised: the small view stays while you play
  let covered = false;  // the game says: pause menu, map, dead or switched off

  function readLayout() {
    const [px, py, mx, my, a, b] = look.layout.split(',').map(Number);
    spot = look.layout ? { px, py, mx, my, lockPhone: a === 1, lockMini: b === 1 }
      : { px: 0, py: 0, mx: 0, my: 0, lockPhone: true, lockMini: true };
  }

  const clamp = (v: number, low: number, high: number) => Math.round(Math.min(Math.max(v, low), Math.max(low, high)));

  function place() {
    const size = Math.min(0.85, (innerHeight - 60) / 844);
    spot.px = clamp(spot.px, 390 * size + 40 - innerWidth, 40);
    spot.py = clamp(spot.py, 844 * size + 30 - innerHeight, 30);
    spot.mx = clamp(spot.mx, 190 - innerWidth, 40);
    spot.my = clamp(spot.my, -30, innerHeight - 330);
    $('phone').style.transform = `translate(${spot.px}px, ${spot.py}px) scale(${size})`;
    $('mini').style.transform = `translate(${spot.mx}px, ${spot.my}px)`;
    $('phone').classList.toggle('movable', !spot.lockPhone);
    $('mini').classList.toggle('movable', !spot.lockMini);
    showMini();
  }

  // Shown while minimised, and beside the open phone while it is unlocked so it can be dragged.
  function showMini() {
    const open = !$('phone').hidden;
    $('mini').hidden = open ? spot.lockMini : !mini || covered;
    if (!open && !$('mini').hidden) boot($('mini').firstElementChild!, 'mark');
  }

  let dragged = false;
  function draggable(node: HTMLElement, x: 'px' | 'mx', y: 'py' | 'my', locked: () => boolean) {
    node.addEventListener('pointerdown', (e) => {
      dragged = false;
      const on = e.target as Element;
      // The status bar is a button too, and the usual thing to drag by.
      if (locked() || (on.closest('button, input') && !on.closest('#status'))) return;
      const from = { x: e.clientX - spot[x], y: e.clientY - spot[y] };
      const move = (m: PointerEvent) => {
        if (!dragged && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 6) return;
        dragged = true;
        spot[x] = m.clientX - from.x;
        spot[y] = m.clientY - from.y;
        place();
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        if (dragged) saveLayout();
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
  }

  const saveLook = () => void native('app', { app: 'settings', name: 'save', data: look }).catch(() => {});

  function saveLayout() {
    look.layout = [spot.px, spot.py, spot.mx, spot.my, +spot.lockPhone, +spot.lockMini].join(',');
    saveLook();
  }

  draggable($('phone'), 'px', 'py', () => spot.lockPhone);
  draggable($('mini'), 'mx', 'my', () => spot.lockMini);

  // A phone-style scroll indicator: shows while a list moves, lingers, then fades. Draggable.
  const thumb = el('div');
  thumb.id = 'thumb';
  $('glass').append(thumb);
  let scrolled: HTMLElement | null = null;
  let fade = 0;
  let held = false;

  function showThumb() {
    const list = scrolled;
    const room = list ? list.scrollHeight - list.clientHeight : 0;
    if (!list || room <= 0 || !list.offsetParent) { thumb.className = ''; return; }
    // Layout sizes, so the phone's own scaling does not come into it.
    const height = Math.max(24, list.clientHeight * list.clientHeight / list.scrollHeight);
    let top = 0;
    for (let n: HTMLElement | null = list; n && n !== $('glass'); n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
    thumb.style.height = `${height}px`;
    thumb.style.top = `${top + (list.clientHeight - height) * list.scrollTop / room}px`;
    thumb.className = 'shown';
    clearTimeout(fade);
    fade = setTimeout(() => { if (held || thumb.matches(':hover')) showThumb(); else thumb.className = ''; }, 800);
  }

  // Scroll events do not bubble, so listen on the way down: this covers app lists and the tray.
  $('glass').addEventListener('scroll', (e) => { scrolled = e.target as HTMLElement; showThumb(); }, true);

  thumb.addEventListener('pointerdown', (e) => {
    const list = scrolled;
    if (!list) return;
    e.preventDefault();
    e.stopPropagation(); // not a drag of the phone
    held = true;
    const size = $('phone').getBoundingClientRect().height / $('phone').offsetHeight;
    const perPixel = (list.scrollHeight - list.clientHeight) / Math.max(1, list.clientHeight - thumb.offsetHeight);
    const from = e.clientY, start = list.scrollTop;
    const move = (m: PointerEvent) => { list.scrollTop = start + (m.clientY - from) / size * perPixel; };
    const up = () => {
      held = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  });

  // The side buttons, as on a real phone. Pressing one is not a drag of the phone.
  $('keys').onpointerdown = (e) => e.stopPropagation();
  $('lock').onclick = () => putAway(true);
  $('mute').onclick = () => {
    setQuiet(!quiet);
    saveLook();
    hud(quiet ? 'Do not disturb on' : 'Do not disturb off');
  };
  const volume = (step: number) => {
    look.volume = Math.min(100, Math.max(0, (look.volume ?? 100) + step));
    saveLook();
    hud(look.volume ? 'Volume' : 'Silent', look.volume);
    ring();
  };
  $('louder').onclick = () => volume(20);
  $('quieter').onclick = () => volume(-20);
  function hud(words: string, level?: number) {
    const showing = document.getElementById('level-hud');
    showing?.remove();
    const box = el('div');
    box.id = 'level-hud';
    // Pressed again while it shows: skip the fade in, so it does not blink.
    if (showing) box.style.animationDelay = '-0.3s';
    if (level === undefined) box.append(el('span', words));
    else {
      // Upright, on the screen edge beside the volume buttons.
      box.className = 'level';
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', `${words} ${level}%`);
      const fill = el('i');
      fill.style.height = `${level}%`;
      box.append(fill);
    }
    flash($('glass'), box, 2150);
  }

  // The logo, the first time the phone is opened since the player joined. It never takes a click.
  let booted = false;
  // Wherever the phone first appears: the small view (icon alone) or the full phone.
  function boot(on: Element = $('glass'), art = 'logo') {
    if (booted) return;
    booted = true;
    if ((choices as { boot?: boolean }).boot === false) return;
    const screen = el('div');
    screen.id = 'boot';
    screen.append(picture(`../brand/${art}.svg`));
    on.append(screen);
    setTimeout(() => screen.remove(), 1200);
  }

  function hide() {
    $('phone').hidden = true;
    $('tray').hidden = true;
    home();
    showMini();
  }

  window.addEventListener('message', ({ data: d }) => {
    if (!d) return;
    if (d.type === 'open') {
      apps = Array.isArray(d.apps) ? d.apps : [];
      choices = d.choices;
      setLook(d.look);
      setQuiet(look.dnd);
      tick();
      $('phone').hidden = false;
      boot();
      mini = false;
      showMini();
      if (!current) home();
      else if (!apps.some((a) => a.id === current!.id)) home();
      void ping();
    } else if (d.type === 'close') { mini = d.mini === true; hide(); }
    else if (d.type === 'look') { choices = d.choices; setLook(d.look); }
    else if (d.type === 'quiet') setQuiet(d.on === true);
    else if (d.type === 'time') { ownKey = String(d.key ?? '').toUpperCase(); serverCorner = d.corner ?? 'top-right'; placeToasts(); game = d; covered = d.blocked === true; tick(); showMini(); }
    else if (d.type === 'notify') {
      // Nothing from an app the player hasn't got.
      if (apps.some((a) => a.id === d.app && !a.installed)) return;
      const n: Note = { app: d.app, title: d.title, text: d.text, time: now() };
      // Nothing to keep for a text that arrives with Messages already open.
      if (!(d.app === 'messages' && current?.id === 'messages')) notes = [n, ...notes].slice(0, 30);
      showNotes();
      if (!quiet) ring();
      // In an app: a banner on the phone, as a real one does. The home screen already shows the newest.
      // Put away: the small view shows it, so a pop-up only when the phone is closed altogether.
      if (quiet) return;
      if (!$('phone').hidden) {
        if (!current) return;
        const banner = card(n);
        banner.classList.add('banner');
        banner.addEventListener('click', () => banner.remove());
        $('glass').querySelector('.banner')?.remove();
        flash($('glass'), banner, 5000);
      } else if ($('mini').hidden && !covered) {
        const node = el('div');
        node.className = 'note';
        node.append(el('b', d.title), el('span', d.text));
        flash($('toasts'), node, 5000);
      }
    } else if (d.type === 'event' && current?.id === d.app) listeners.get(d.event)?.(d.data);
  });

  let pulledFrom: number | null = null;
  $('status').onclick = () => { if (!dragged) $('tray').hidden = false; };
  $('status').onpointerdown = (e) => { pulledFrom = e.clientY; };
  window.addEventListener('pointerup', (e) => {
    if (pulledFrom !== null && spot.lockPhone && e.clientY - pulledFrom > 30) $('tray').hidden = false;
    pulledFrom = null;
  });
  $('shut').onclick = () => { $('tray').hidden = true; };
  $('clear').onclick = () => { notes = []; showNotes(); };
  // Remembered with the player's other settings.
  function setQuiet(on: boolean) {
    quiet = on;
    look.dnd = on;
    $('dnd').setAttribute('aria-pressed', String(on));
    $('moon').toggleAttribute('hidden', !on);
    $('mini').classList.toggle('quiet', on);
    $('miniMoon').toggleAttribute('hidden', !on);
    showNotes();
  }
  $('dnd').onclick = () => {
    setQuiet(!quiet);
    saveLook();
  };
  $('bar').onclick = home;
  // One press minimises, two quick ones close: the game's side of this is deaf while the page has the keyboard.
  let ownKey = '';
  let pressed = 0;
  function putAway(minimise: boolean) {
    clearTimeout(pressed);
    pressed = 0;
    mini = minimise;
    hide();
    void native('close', { mini: minimise });
  }
  window.addEventListener('keydown', (e) => {
    const wanted = ownKey.length > 1 && !/^F\d+$/.test(ownKey) ? `ARROW${ownKey}` : ownKey;
    if (!ownKey || e.repeat || e.key.toUpperCase() !== wanted || (e.target as Element).closest?.('input, textarea')) return;
    // Not on screen yet: this is the second press, straight after the one that opened it.
    if ($('phone').hidden || pressed) return putAway(false);
    pressed = setTimeout(() => putAway(true), 200);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || $('phone').hidden) return;
    if (!$('tray').hidden) { $('tray').hidden = true; return; }
    hide();
    void native('close', {});
  });
  // The player's own battery, where the game's browser can read it (WebKit cannot).
  (navigator as Navigator & { getBattery?: () => Promise<EventTarget & { level: number; charging: boolean }> }).getBattery?.().then((b) => {
    const show = () => {
      const percent = Math.round(b.level * 100);
      $('level').textContent = `${b.charging ? '⚡' : ''}${percent}%`;
      $('fill').style.width = `${percent}%`;
      $('battery').hidden = false;
    };
    b.addEventListener('levelchange', show);
    b.addEventListener('chargingchange', show);
    show();
  }).catch(() => {});
  window.addEventListener('resize', place);
  setInterval(tick, 5000);
  setInterval(() => void ping(), 10000);
  place();
  tick();

  // Browser preview only: fake server answers.
  const mockChoices = {
    themes: [{ id: 'default', name: 'Flare' }, { id: 'neon', name: 'Neon' }],
    wallpapers: [{ id: 'sunset', name: 'Sunset', file: 'sunset.svg' }, { id: 'grid', name: 'Grid', file: 'grid.svg' }, { id: 'flare', name: 'Flare', file: 'flare.svg' }],
    icons: [{ id: 'default', name: 'Colour' }, { id: 'mono', name: 'Mono', ext: 'svg' }],
    carriers: [{ id: 'flare', name: 'FlareCell' }, { id: 'tide', name: 'Tide' }],
    version: '0.2.0',
    sounds: [{ id: 'chime', name: 'Chime' }, { id: 'bell', name: 'Bell', file: 'bell.ogg' }, { id: 'none', name: 'None' }],
  };
  function mock({ app, name }: { app: string; name: string }) {
    const answers: Record<string, unknown> = {
      'contacts/list': { number: '555-0001', contacts: [{ number: '555-0002', name: 'Bea' }] },
      'messages/threads': { threads: [{ number: '555-0002', body: 'You still on for the docks tonight?', at: 0, unread: 1 }], contacts: [{ number: '555-0002', name: 'Bea' }] },
      'messages/open': { number: '555-0001', blocked: false, messages: [{ sender: '555-0002', body: 'You still on for the docks tonight?' }, { sender: '555-0001', body: 'Yeah, one new scratch' }, { sender: '555-0002', body: 'Did you get the bike back?' }] },
      'messages/send': { message: {} },
      'settings/get': { look, choices: mockChoices, number: '555-0001' },
      'notes/list': { notes: [{ id: 1, body: 'Garage code 4412\nAsk Bea about the bike' }, { id: 2, body: 'Docks, 9pm' }] },
      'notes/save': { id: 3 },
    };
    return answers[`${app}/${name}`] ?? {};
  }

  if (!inGame) {
    window.postMessage({ type: 'open', number: '555-0001', look, choices: mockChoices, apps: [
      ...[['messages', 'Messages'], ['contacts', 'Contacts'], ['store', 'App Store'], ['settings', 'Settings'], ['notes', 'Notes'], ['calculator', 'Calculator']]
        .map(([id, name]) => ({ id, name, icon: '•', description: '', builtin: true, preinstalled: false, installed: true })),
      { id: 'taxi', name: 'Taxi', icon: '🚕', description: 'Call a cab to where you are', builtin: false, preinstalled: false, installed: false },
      { id: 'garage', name: 'Garage', icon: '🚗', description: 'Find your parked cars', builtin: false, preinstalled: false, installed: false },
      { id: 'news', name: 'News', icon: '📰', description: 'Server announcements', builtin: false, preinstalled: true, installed: true },
    ] }, '*');
    setTimeout(() => window.postMessage({ type: 'notify', app: 'messages', title: 'Bea', text: 'You still on for the docks tonight?' }, '*'), 800);
  }
})();
