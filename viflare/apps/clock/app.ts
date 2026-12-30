// Timer and stopwatch. Both keep running while another app is open: the times live out here.
const clock = { tab: 'timer' as 'timer' | 'stopwatch', end: 0, alarm: 0, since: 0, held: 0 };

viflare.app('clock', (root, phone) => {
  const { el } = phone;
  const shown = el('div'); shown.className = 'sum clock-face';
  const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
  const text = (ms: number) => { const s = ms / 1000; return `${two(s / 60)}:${two(s % 60)}`; };
  const elapsed = () => clock.held + (clock.since ? Date.now() - clock.since : 0);

  function start(minutes: number) {
    clearTimeout(clock.alarm);
    clock.end = Date.now() + minutes * 60000;
    clock.alarm = setTimeout(() => {
      clock.end = 0;
      // The same message a server script sends, so it shows even with the phone put away.
      window.postMessage({ type: 'notify', app: 'clock', title: 'Timer', text: `${minutes === 1 ? 'Your 1 minute is' : `Your ${minutes} minutes are`} up` }, '*');
    }, minutes * 60000);
    draw();
  }
  function stop() { clearTimeout(clock.alarm); clock.end = 0; draw(); }

  function draw() {
    const tabs = el('div'); tabs.className = 'call-tabs';
    for (const [id, label] of [['timer', 'Timer'], ['stopwatch', 'Stopwatch']] as const) {
      const b = el('button', label, () => { clock.tab = id; draw(); });
      b.setAttribute('aria-pressed', String(clock.tab === id));
      tabs.append(b);
    }
    const keys = el('div'); keys.className = 'choices';
    if (clock.tab === 'timer') {
      if (clock.end) keys.append(el('button', 'Cancel', stop));
      else for (const m of [1, 3, 5, 10, 15, 30]) keys.append(el('button', `${m} min`, () => start(m)));
    } else {
      keys.append(el('button', clock.since ? 'Stop' : 'Start', () => {
        if (clock.since) { clock.held = elapsed(); clock.since = 0; } else clock.since = Date.now();
        draw();
      }), el('button', 'Reset', () => { clock.held = 0; clock.since = 0; draw(); }));
    }
    paint();
    root.replaceChildren(el('h1', 'Clock'), tabs, shown, keys);
  }
  function paint() {
    shown.textContent = clock.tab === 'timer' ? text(clock.end ? Math.ceil((clock.end - Date.now()) / 1000) * 1000 : 0) : text(elapsed());
  }
  draw();
  // Stops by itself once the app is left.
  const every = setInterval(() => {
    if (!shown.isConnected) return clearInterval(every);
    if (clock.tab === 'timer' && !clock.end && shown.textContent !== '00:00') draw(); else paint();
  }, 250);
});
