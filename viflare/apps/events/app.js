// A gig poster: the next event counts down, the rest follow, and you add one by filling in a blank one.
const EVENTS_CSS = `
#app:has(.ev){padding:0;overflow:hidden}#app > div.ev{flex:1 1 0;min-height:0}
.ev-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:14px 18px 20px}
.ev h1{margin:0}.ev-sub{margin:4px 0 16px;font-size:13px;color:var(--soft)}
.ev-hero{border-radius:26px;padding:16px 18px 18px;color:#0d0f20;background:linear-gradient(150deg,#0000 30%,#00000030),var(--hot)}
.ev-eyebrow{font-weight:600;font-size:13px}
.ev-count{font:600 92px/.95 Bricolage,system-ui,sans-serif;letter-spacing:-4px;margin-top:4px}.ev-count small{font-size:26px;letter-spacing:0;margin-left:6px}
.ev-hero h2{margin:4px 0 0;font:600 30px/1.05 Bricolage,system-ui,sans-serif;letter-spacing:-.5px}.ev-hero p{margin:5px 0 0;font-weight:600}
.ev-hero .ev-acts{margin-top:12px;justify-content:flex-start}
.ev-row{display:flex;align-items:center;gap:12px;padding:13px 2px;border-bottom:1px solid var(--line)}
.ev-when{width:66px;flex:none;white-space:nowrap;font:600 22px/1 Bricolage,system-ui,sans-serif;color:var(--hot-ink,var(--hot))}.ev-when small{display:block;margin-top:4px;font:500 11px Figtree,sans-serif;color:var(--soft)}
.ev-what{flex:1;min-width:0}.ev-what b{display:block;font-size:16px}.ev-what span{font-size:13px;color:var(--soft)}
.ev-acts{display:flex;gap:6px;justify-content:flex-end}
.ev .ev-acts button{min-height:36px;padding:0 13px;border-radius:99px;font-size:12px;font-weight:600;background:var(--bubble);color:var(--ink)}
.ev .ev-acts button[aria-pressed=true]{background:var(--hot);color:#0d0f20}
.ev .ev-hero .ev-acts button{background:#ffffff59;color:#0d0f20}.ev .ev-hero .ev-acts button[aria-pressed=true]{background:#0d0f20;color:#f4f3fb}
.ev-empty{margin-top:40px;padding:34px 20px;border-radius:26px;text-align:center;color:var(--soft);border:2px dashed var(--line)}
.ev-empty b{display:block;margin-bottom:6px;color:var(--ink);font:600 24px Bricolage,system-ui,sans-serif}
.ev-foot{flex:none;display:flex;flex-direction:column;padding:8px 14px}
.ev-blank input:focus-visible,.ev-blank textarea:focus-visible{outline:none;border-bottom:2px solid #0d0f20}
.ev-clock{margin:12px 0 0;font-size:13px;color:var(--soft)}
.ev-blank{display:flex;flex-direction:column;align-items:stretch}
.ev-blank input,.ev-blank textarea{background:none;border:0;border-bottom:2px dashed #0d0f2066;border-radius:0;padding:0;color:#0d0f20;height:auto}
.ev-blank input::placeholder,.ev-blank textarea::placeholder{color:#0d0f2080}
.ev-blank textarea.ev-t{box-sizing:content-box;flex:none;width:100%;min-height:0;resize:none;overflow:hidden;font:600 32px/1.3 Bricolage,system-ui,sans-serif;letter-spacing:-.5px;margin:6px 0 4px}
.ev-blank input.ev-p{font-weight:600;padding:4px 0}
.ev-blank .time{margin:4px 0 0}
.ev-blank .time-head{flex-direction:column;align-items:flex-start;justify-content:center;background:none;border:0;border-radius:0;padding:0;color:#0d0f20;font-size:13px;font-weight:600}
.ev-blank .time-head b{font:600 92px/.95 Bricolage,system-ui,sans-serif;letter-spacing:-4px}
.ev-blank .time .choices button{background:#ffffff59;color:#0d0f20}
`;

viflare.app('events', (root, phone) => {
  const { el } = phone;
  const box = (className, ...children) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const button = (className, label, onclick) => { const b = el('button', label, onclick); b.className = className; return b; };
  // ViFlare 0.5.0 has no phone.back: draw the same button there.
  const back = phone.back || ((label, run) => { const b = button('quiet', `‹ ${label}`, run); b.style.cssText = 'align-self:flex-start;margin-bottom:12px'; return b; });
  const field = (placeholder) => { const i = el('input'); i.placeholder = placeholder; i.maxLength = 40; i.setAttribute('aria-label', placeholder); return i; };
  const scroll = box('ev-scroll');
  const foot = box('ev-foot');
  let events = [], staff = false, adding = false, form = false, notice = 0;

  // The form is made once, so what was typed is still there after a look at the list.
  const title = el('textarea'); title.className = 'ev-t'; title.rows = 1; title.maxLength = 40; title.placeholder = "What's on"; title.setAttribute('aria-label', "What's on");
  // One line until the words need more, so the whole title shows as it will on the poster.
  title.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };
  title.oninput = () => { title.value = title.value.replace(/\n/g, ' '); title.style.height = 'auto'; title.style.height = `${title.scrollHeight}px`; };
  const place = field('Where'); place.className = 'ev-p';
  let at = null;
  const when = phone.timePicker('Starts at', at, (m) => { at = m; });
  const clockNote = el('p', 'By the game clock, within the next game day.'); clockNote.className = 'ev-clock';
  const submit = button('go', 'Put it on', () => { adding = true; phone.call('add', { title: title.value, place: place.value, at: at ?? undefined }); });

  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  // How long to go, in game time.
  const until = (e) => (e.started ? 'On now' : e.left < 60 ? `in ${e.left} min` : `in ${Math.round(e.left / 60)} h`);

  function actions(e) {
    const remind = button('', e.reminded ? 'Reminder set' : 'Remind me', () => phone.call('remind', { id: e.id }));
    remind.setAttribute('aria-pressed', String(!!e.reminded));
    remind.setAttribute('aria-label', `Remind me about ${e.title}`);
    const acts = box('ev-acts', remind);
    if (e.mine || staff) {
      const gone = button('', '✕', () => {
        if (gone.textContent !== 'Sure?') { gone.textContent = 'Sure?'; return; }
        phone.call('remove', { id: e.id });
      });
      gone.setAttribute('aria-label', `Remove ${e.title}`);
      acts.append(gone);
    }
    return acts;
  }

  function hero(e) {
    const count = el('div', clock(e.at)); count.className = 'ev-count';
    const eyebrow = el('div', e.started ? 'On now' : `Next up · ${until(e)}`); eyebrow.className = 'ev-eyebrow';
    const acts = actions(e);
    // The server tells you this long ahead, so say so while that is still to come.
    if (e.reminded && !e.started && e.left > notice) acts.firstChild.textContent = `Reminding you ${notice / 60} h before`;
    return box('ev-hero', eyebrow, count, el('h2', e.title), el('p', e.place), acts);
  }

  function row(e) {
    const time = el('div', clock(e.at)); time.className = 'ev-when'; time.append(el('small', until(e)));
    // A short button here: the row also holds the name.
    const acts = actions(e);
    acts.firstChild.textContent = e.reminded ? 'Set ✓' : 'Remind';
    return box('ev-row', time, box('ev-what', el('b', e.title), el('span', e.place)), acts);
  }

  function draw() {
    if (form) {
      scroll.replaceChildren(
        back('Events', () => { form = false; draw(); }),
        el('h1', 'New event'), el('p'), box('ev-hero ev-blank', when, title, place), clockNote,
      );
      foot.replaceChildren(submit);
      return;
    }
    const sub = el('p', events.length ? `${events.length} coming up` : 'Nothing planned yet'); sub.className = 'ev-sub';
    const rest = events.length
      ? [hero(events[0]), ...events.slice(1).map(row)]
      : [box('ev-empty', el('b', 'A quiet night'), el('span', 'Put something on and others can set a reminder.'))];
    scroll.replaceChildren(el('h1', 'Events'), sub, ...rest);
    foot.replaceChildren(button('go', 'Add an event', () => { form = true; scroll.scrollTop = 0; draw(); }));
  }

  phone.on('list', (d) => {
    if (d.note) phone.notice(d.note);
    else if (adding) { title.value = place.value = title.style.height = ''; form = false; }
    adding = false;
    events = Array.isArray(d.events) ? d.events : [];
    staff = !!d.staff;
    notice = d.notice || 0;
    draw();
  });

  root.className = 'ev';
  root.replaceChildren(el('style', EVENTS_CSS), scroll, foot);
  phone.call('list');
});
