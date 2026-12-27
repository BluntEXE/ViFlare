viflare.app('camera', async (root, phone) => {
  const { el } = phone;
  const icon = (path: string) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const button = (name: string, label: string, onclick: () => void) => {
    const b = el('button', undefined, onclick); b.className = name; b.setAttribute('aria-label', label); return b;
  };
  const screen = el('div'); screen.className = 'camera-screen';
  // The window is see-through: the game behind it is the viewfinder.
  const finder = el('div'); finder.className = 'finder';
  const mode = el('span', 'PHOTO'); mode.className = 'mode';
  const controls = el('div'); controls.className = 'controls';
  const album = button('album', 'Photos', () => phone.open('photos'));
  album.innerHTML = icon('M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01');
  const shutter = button('shutter', 'Take photo', () => void snap());
  // Nothing on the right yet: it keeps the shutter in the middle.
  const spare = el('span'); spare.className = 'spare';
  controls.append(album, shutter, spare);
  // As on a phone: one button a lens, the one in use showing the zoom.
  const steps = [0.5, 1, 2];
  const lenses = el('div'); lenses.className = 'lenses';
  const buttons = steps.map((to) => button('lens', `Zoom ${to}×`, () => setZoom(to)));
  lenses.append(...buttons);
  const hint = el('span', 'Drag to turn the camera, scroll to zoom'); hint.className = 'hint';
  finder.append(hint, lenses);
  screen.append(finder, mode, controls);
  root.append(screen);

  let zoom = 1;
  function showZoom(to: number) {
    zoom = to;
    const used = steps.filter((s) => s <= to).pop() ?? steps[0];
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(steps[i] === used));
      b.textContent = steps[i] === used ? `${Math.round(to * 10) / 10}×` : String(steps[i]).replace('0.', '.');
    });
  }
  function setZoom(to: number) {
    // The wheel's steps do not land on 1 exactly, and 1x is the game's own view.
    showZoom(Math.abs(to - 1) < 0.07 ? 1 : Math.min(4, Math.max(0.5, to)));
    void phone.call('zoom', { zoom });
  }
  screen.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
  // Dragging the viewfinder turns the game's camera, with either button.
  screen.addEventListener('contextmenu', (e) => e.preventDefault());
  let from: [number, number] | null = null;
  finder.addEventListener('mousedown', (e) => { if (!(e.target as Element).closest('button')) { e.preventDefault(); from = [e.clientX, e.clientY]; } });
  const move = (e: MouseEvent) => {
    if (!from || !e.buttons) { from = null; return; }
    void phone.call('turn', { x: e.clientX - from[0], y: e.clientY - from[1] });
    from = [e.clientX, e.clientY];
  };
  const release = () => { from = null; };
  addEventListener('mousemove', move);
  addEventListener('mouseup', release);
  showZoom(1);

  // The game's camera runs only while this screen can be seen.
  void phone.call('open');
  let seen = true;
  const watch = setInterval(() => {
    const now = finder.isConnected && finder.offsetParent !== null;
    if (seen && !now) void phone.call('close');
    // Back on screen, for one that was minimised.
    if (!seen && now) { void phone.call('open'); showZoom(1); }
    seen = now;
    if (!finder.isConnected) { clearInterval(watch); removeEventListener('mousemove', move); removeEventListener('mouseup', release); }
  }, 300);

  // What is behind the window, out of the picture of the whole screen.
  function crop(img: HTMLImageElement, window_: DOMRect, most: number) {
    const x = img.width / innerWidth, y = img.height / innerHeight;
    const canvas = el('canvas');
    canvas.width = Math.round(Math.min(most, window_.width * x));
    canvas.height = Math.round(canvas.width * window_.height / window_.width);
    canvas.getContext('2d')!.drawImage(img, window_.left * x, window_.top * y, window_.width * x, window_.height * y, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  }

  let last = '';

  async function snap() {
    shutter.disabled = true;
    const behind = finder.getBoundingClientRect();
    const r = await phone.call('snap');
    if (!r.data) {
      shutter.disabled = false;
      return phone.notice("Couldn't take the photo");
    }
    const img = new Image();
    img.src = r.data;
    await img.decode();
    // A phone blinks its viewfinder. The picture is already taken, so the blink is not in it.
    finder.classList.remove('blink');
    void finder.offsetWidth;
    finder.classList.add('blink');
    last = crop(img, behind, 180);
    void phone.call('save', { data: crop(img, behind, 810), thumb: last });
  }

  phone.on('saved', (r) => {
    shutter.disabled = false;
    // The newest photo sits in the corner, as on a phone.
    if (!r.error && last) { const img = el('img'); img.src = last; img.alt = ''; album.replaceChildren(img); }
    // Saved: the thumbnail says so. Only a failure needs words.
    if (r.error) phone.notice(r.error === 'full' ? 'Photos is full. Delete one first.' : "Couldn't save it");
  });
});
