// A street of storefronts: open ones are lit, closed ones have the shutter down.
const PLACES_CSS = `
#app:has(.pc){padding:0;overflow:hidden}#app > div.pc{flex:1 1 0;min-height:0}
.pc-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:14px 18px 20px}
.pc h1{margin:0}.pc-sub{margin:4px 0 16px;font-size:13px;color:var(--soft)}
.pc .pc-shop{display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;gap:6px;width:100%;margin-bottom:12px;padding:16px;border-radius:22px;border:1px solid var(--line);text-align:left;overflow:hidden}
.pc .pc-lit{min-height:230px;border-color:var(--hot);background:radial-gradient(120% 80% at 50% 100%,color-mix(in srgb,var(--hot) 28%,transparent),transparent 70%),var(--card);box-shadow:0 0 22px color-mix(in srgb,var(--hot) 25%,transparent)}
.pc .pc-shut{color:var(--soft);background:var(--card)}
.pc-awning,.pc-shutter{flex:none;width:calc(100% + 32px);margin:-16px -16px 6px}
.pc-awning{display:flex;height:36px}.pc-awning i{flex:1;margin-right:-1px;background:var(--hot);border-radius:0 0 99px 99px}.pc-awning i:nth-child(even){background:#f4f3fb}
.pc-shutter{height:34px;border-bottom:4px solid var(--bubble);background:repeating-linear-gradient(var(--bubble) 0 6px,var(--ground) 6px 9px)}
.pc-tag{border-radius:99px;padding:4px 11px;font-weight:600;font-size:12px;background:var(--bubble);color:var(--ink)}
.pc-lit .pc-tag,.pc-tag.pc-on{background:var(--hot);color:#0d0f20}.pc-lit .pc-tag{margin-bottom:auto}
.pc-name{font:600 24px/1.05 Bricolage,system-ui,sans-serif}.pc-lit .pc-name{font-size:36px;letter-spacing:-1px}
.pc-info{font-size:13px;color:var(--soft)}
.pc-deals{display:flex;gap:8px;width:100%;margin-top:6px}.pc-deals span{display:flex;flex-direction:column;flex:1;min-width:0;padding:9px;border-radius:14px;background:var(--bubble);font-size:12px;line-height:1.25}
.pc-deals b{margin-top:auto;padding-top:3px;font:600 20px Bricolage,system-ui,sans-serif;color:var(--hot-ink,var(--hot))}
.pc-head{display:flex;flex-direction:column;align-items:flex-start;gap:8px;margin-bottom:16px}.pc-head h1{font-size:36px}
.pc-menu{padding:6px 16px;border-radius:22px;background:var(--card)}
.pc-item{display:flex;align-items:center;gap:8px;min-height:48px;border-bottom:1px solid var(--line)}.pc-item:last-child{border:0}
.pc-what{min-width:0}.pc-dots{flex:1;min-width:12px;border-bottom:2px dotted var(--line)}
.pc-price{font:600 18px Bricolage,system-ui,sans-serif;color:var(--hot-ink,var(--hot));white-space:nowrap}
.pc .pc-item button{flex:none;width:32px;height:32px;border-radius:50%;background:var(--bubble)}
.pc-none{margin:0;padding:14px 0;color:var(--soft)}
.pc-empty{margin-top:24px;padding:34px 20px;border-radius:22px;text-align:center;color:var(--soft);border:2px dashed var(--line)}
.pc-empty b{display:block;margin-bottom:6px;color:var(--ink);font:600 24px Bricolage,system-ui,sans-serif}
.pc-owner{display:flex;flex-direction:column;gap:12px;margin-top:12px}
.pc-card{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:22px;border:1px solid var(--line)}.pc-card h2{margin:0;font-size:18px}
.pc-row{display:flex;gap:8px}.pc-row button{flex:1}
.pc-down{flex:none;display:flex;align-items:flex-end;justify-content:center;height:220px;margin-top:12px;padding-bottom:14px;border-radius:22px;border-bottom:8px solid var(--bubble);background:repeating-linear-gradient(var(--bubble) 0 12px,var(--ground) 12px 17px)}
.pc-down span{border-radius:99px;padding:6px 14px;background:var(--card);font-weight:600}
.pc .pc-edit{align-self:flex-end;margin-top:-36px}
.pc-foot{flex:none;display:flex;flex-direction:column;padding:8px 14px}.pc-foot:empty{display:none}
`;

viflare.app('business', (root, phone) => {
  const { el } = phone;
  const box = (className, ...children) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const text = (tag, className, words) => { const n = el(tag, words); n.className = className; return n; };
  const button = (className, label, onclick) => { const b = el('button', label, onclick); b.className = className; return b; };
  // ViFlare 0.5.0 has no phone.back: draw the same button there.
  const back = phone.back || ((label, run) => { const b = button('quiet', `‹ ${label}`, run); b.style.cssText = 'align-self:flex-start;margin-bottom:12px'; return b; });
  const field = (placeholder, value) => { const i = el('input'); i.placeholder = placeholder; i.value = value; i.maxLength = 60; i.setAttribute('aria-label', placeholder); return i; };
  const scroll = box('pc-scroll');
  const foot = box('pc-foot');
  let shown = '';
  let places = [];
  let editing = false;
  let typed = {}, adding = false; // what is in the owner's boxes, kept over a redraw

  // "Classic burger $12" is a name and a price. Anything without a price at the end is just a name.
  const priced = (line) => { const m = /^(.*\S)[\s:–-]+(\$\s?\d[\d.,]*)$/.exec(line); return m ? [m[1], m[2]] : [line, '']; };
  const menuOf = (p) => (Array.isArray(p.menu) ? p.menu : []);
  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const hoursOf = (p) => (p.from == null || p.to == null ? '' : p.from === p.to ? 'Open all day' : `${clock(p.from)} to ${clock(p.to)}`);

  function shop(p) {
    const b = button(p.open ? 'pc-shop pc-lit' : 'pc-shop pc-shut', undefined, () => { shown = p.id; typed = {}; editing = false; scroll.scrollTop = 0; draw(); });
    const top = el('span'); top.className = p.open ? 'pc-awning' : 'pc-shutter';
    if (p.open) top.append(...Array.from({ length: 14 }, () => el('i')));
    b.append(top, text('span', 'pc-tag', p.open ? 'Open now' : 'Closed'), text('span', 'pc-name', p.name));
    if (p.open) {
      b.append(text('span', 'pc-info', [hoursOf(p), 'tap for the menu'].filter(Boolean).join(' · ')));
      const deals = menuOf(p).slice(0, 3).map((line) => {
        const [what, price] = priced(line);
        const deal = el('span', what);
        if (price) deal.append(el('b', price));
        return deal;
      });
      if (deals.length) b.append(box('pc-deals', ...deals));
    }
    return b;
  }

  function street() {
    const open = places.filter((p) => p.open).length;
    // Open places first.
    const sorted = [...places].sort((a, b) => b.open - a.open);
    scroll.replaceChildren(el('h1', 'Places'), text('p', 'pc-sub', !places.length ? 'An empty street' : open ? `${open} of ${places.length} open now` : 'Everywhere is closed right now'), ...sorted.map(shop),
      ...(places.length ? [] : [box('pc-empty', el('b', 'No shops yet'), el('span', 'Places the town adds will show up here.'))]));
    foot.replaceChildren();
  }

  function page(p) {
    const send = (name, more) => phone.call(name, { id: p.id, ...more });
    const items = menuOf(p).map((line, i) => {
      const [what, price] = priced(line);
      const row = box('pc-item', text('span', 'pc-what', what), text('span', 'pc-dots', ''), text('span', 'pc-price', price));
      if (p.mine && editing) {
        const gone = button('', '✕', () => send('remove', { index: i + 1 }));
        gone.setAttribute('aria-label', `Remove ${line}`);
        row.append(gone);
      }
      return row;
    });
    const head = box('pc-head', el('h1', p.name), text('span', p.open ? 'pc-tag pc-on' : 'pc-tag', p.open ? 'Open now' : 'Closed'));
    if (hoursOf(p)) head.append(text('span', 'pc-info', hoursOf(p)));
    if (p.mine && p.manual && hoursOf(p)) head.append(text('span', 'pc-info', `Set by hand until ${clock(p.open ? p.from : p.to)}`));
    const parts = [
      back('Places', () => { shown = ''; scroll.scrollTop = 0; draw(); }),
      head,
      box('pc-menu', ...(items.length ? items : [text('p', 'pc-none', 'No menu yet')])),
    ];
    if (!p.open && !(p.mine && editing)) parts.push(box('pc-down', el('span', 'Shutter down')));
    foot.replaceChildren();
    if (p.mine) {
      // In the head, where a long menu can't push it off the screen.
      head.append(button('quiet pc-edit', editing ? 'Done' : 'Edit menu', () => { editing = !editing; draw(); }));
      // Opening and closing is the thing an owner does most, so it stays in reach.
      foot.append(button('go', p.open ? 'Close up' : 'Open for business', () => send('open', { open: !p.open })));
    }
    if (p.mine && editing) {
      const opens = phone.timePicker('Opens', typed.from ?? p.from ?? null, (m) => { typed.from = m; });
      const closes = phone.timePicker('Closes', typed.to ?? p.to ?? null, (m) => { typed.to = m; });
      const item = field('New menu item, with price', typed.item ?? '');
      item.oninput = () => { typed.item = item.value; };
      parts.push(box('pc-owner',
        box('pc-card', el('h2', 'Opening hours'), opens, closes, box('pc-row',
          button('quiet', 'Save hours', () => send('hours', { from: typed.from ?? p.from, to: typed.to ?? p.to })),
          ...(hoursOf(p) ? [button('quiet', 'No set hours', () => { delete typed.from; delete typed.to; send('hours', {}); })] : []))),
        box('pc-card', el('h2', 'Add to the menu'), item, button('quiet', 'Add to menu', () => { adding = true; send('add', { text: item.value }); })),
      ));
    }
    scroll.replaceChildren(...parts);
  }

  function draw() {
    const p = places.find((x) => x.id === shown);
    if (p) page(p); else street();
  }

  phone.on('list', (d) => {
    if (d.note) phone.notice(d.note); else if (adding) typed.item = '';
    adding = false;
    places = Array.isArray(d.places) ? d.places : [];
    draw();
  });
  root.className = 'pc';
  root.replaceChildren(el('style', PLACES_CSS), scroll, foot);
  phone.call('list');
});
