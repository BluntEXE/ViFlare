// A noticeboard: each ad is a paper note with the number on its tear-off strip.
const ADS_CSS = `
#app:has(.ads){padding:0;overflow:hidden}#app > div.ads{flex:1 1 0;min-height:0}
.ads-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:14px 18px 20px}
.ads h1{margin:0}.ads-sub{margin:4px 0 18px;font-size:13px;color:var(--soft)}
.ads-board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 12px;align-items:start}
.ads-note{position:relative;background:#f4f3fb;color:#161935;border-radius:6px;box-shadow:0 8px 16px #00000059;transform:rotate(-1.4deg)}
.ads-note:nth-child(even){transform:rotate(1.3deg)}
.ads-note::before{content:'';position:absolute;top:-7px;left:calc(50% - 7px);width:14px;height:14px;border-radius:50%;background:var(--hot);box-shadow:0 3px 6px #0006}
.ads-note.mine{transform:none;box-shadow:0 0 0 2px var(--hot),0 8px 16px #00000059}
.ads-text{margin:0;padding:18px 10px 12px;min-height:58px;text-align:center;font:600 17px/1.2 Bricolage,system-ui,sans-serif}
.ads .ads-snap{display:block;width:calc(100% - 16px);margin:16px 8px 0;padding:0;min-height:0;aspect-ratio:4/3;border-radius:3px;background:#c9c7d6 center/cover}
.ads-snap+.ads-text{padding-top:10px;min-height:0}
.ads-strip{border-top:2px dashed #c9c7d6;padding:7px 8px 9px;text-align:center}
.ads-number{display:block;font:600 13px ui-monospace,monospace;letter-spacing:1px;color:#55576e;margin-bottom:6px}
.ads-acts{display:flex;justify-content:center;gap:6px}
.ads .ads-acts button{flex:1;min-height:32px;border-radius:99px;background:#e2e0ee;color:#161935;font-size:13px;font-weight:600}
.ads .ads-acts .ads-down{background:var(--hot);color:#1d0c05}
.ads-empty{margin:40px auto 0;width:220px;padding:34px 18px;border:2px dashed var(--line);border-radius:6px;text-align:center;color:var(--soft);transform:rotate(-1.4deg)}
.ads-empty b{display:block;margin-bottom:6px;color:var(--ink);font:600 20px Bricolage,system-ui,sans-serif}
.ads-foot{flex:none;display:flex;align-items:center;gap:8px;padding:8px 14px}.ads-foot input{flex:1;min-width:0;margin:0}.ads-foot .go{margin:0}
.ads .ads-add{flex:none;width:42px;height:42px;padding:0;border-radius:12px;background:var(--bubble) center/cover}
`;

viflare.app('ads', (root, phone) => {
  const { el } = phone;
  const box = (className, ...children) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const text = el('input');
  text.placeholder = 'Selling a bike, call me';
  text.maxLength = 120;
  text.setAttribute('aria-label', 'Your ad');
  let posting = false, chosen = null, board_data = { ads: [] };
  const pictures = new Map(); // ad id -> data
  const send = () => { posting = true; phone.call('post', { text: text.value, photo: chosen?.id }); };
  // A snapshot from your Photos, pinned on the note.
  const add = el('button', '+', async () => {
    attach(chosen ? null : await phone.pickPhoto());
  });
  add.className = 'ads-add';
  function attach(photo) {
    chosen = photo;
    add.textContent = photo ? '✕' : '+';
    add.style.backgroundImage = photo ? `url("${photo.thumb}")` : '';
    add.setAttribute('aria-label', photo ? 'Remove the photo' : 'Add a photo');
  }
  attach(null);
  text.onkeydown = (e) => { if (e.key === 'Enter') send(); };
  const pin = el('button', 'Pin it', send);
  pin.className = 'go';
  const sub = el('p'); sub.className = 'ads-sub';
  const board = el('div');
  // Only our own Phone and Messages apps take a number: an owner who turned one off has their own.
  const has = (id) => phone.apps().some((a) => a.id === id);

  const paint = (node, data) => { node.style.backgroundImage = `url("${data}")`; };
  function look(data) {
    const back = el('button', '‹', () => draw(board_data));
    back.className = 'back'; back.setAttribute('aria-label', 'Close photo');
    back.style.cssText = 'align-self: flex-start; margin: 12px; color: #fff';
    const img = el('img'); img.src = data; img.alt = 'Photo'; img.style.cssText = 'width: 100%; margin: auto 0; object-fit: contain';
    root.replaceChildren(style, box('viewer', back, img));
  }
  function snap(ad) {
    const b = el('button', undefined, () => { const data = pictures.get(ad.id); if (data) look(data); });
    b.className = 'ads-snap'; b.dataset.ad = String(ad.id); b.setAttribute('aria-label', 'Look at the photo');
    if (pictures.has(ad.id)) paint(b, pictures.get(ad.id));
    else phone.call('photo', { id: ad.id });
    return b;
  }

  function note(ad, mine) {
    const number = el('span', ad.number); number.className = 'ads-number';
    const acts = box('ads-acts');
    if (ad.number === mine) {
      const down = el('button', 'Take down', () => {
        if (down.textContent !== 'Sure?') { down.textContent = 'Sure?'; return; }
        phone.call('remove');
      });
      down.className = 'ads-down';
      acts.append(down);
    } else {
      for (const [id, label] of [['calls', 'Call'], ['messages', 'Text']]) {
        if (!has(id)) continue;
        const b = el('button', label, () => phone.open(id, ad.number));
        b.setAttribute('aria-label', `${label} ${ad.number}`);
        acts.append(b);
      }
    }
    const words = el('p', ad.text); words.className = 'ads-text';
    return box(ad.number === mine ? 'ads-note mine' : 'ads-note', ...(ad.photo ? [snap(ad)] : []), words, box('ads-strip', number, acts));
  }

  phone.on('photo', (p) => {
    pictures.set(p.id, p.data);
    const node = root.querySelector(`[data-ad="${p.id}"]`);
    if (node) paint(node, p.data);
  });
  phone.on('list', (d) => {
    if (d.problem) phone.notice(d.problem);
    else if (posting) { text.value = ''; attach(null); }
    posting = false;
    board_data = d;
    draw(d);
  });
  function draw(d) {
    const ads = Array.isArray(d.ads) ? d.ads : [];
    sub.textContent = ads.length ? `${ads.length} ${ads.length === 1 ? 'note' : 'notes'} on the board` : 'The board is empty';
    text.placeholder = ads.some((ad) => ad.number === d.mine) ? 'A new ad replaces yours' : 'Selling a bike, call me';
    board.className = ads.length ? 'ads-board' : '';
    if (ads.length) board.replaceChildren(...ads.map((ad) => note(ad, d.mine)));
    else board.replaceChildren(box('ads-empty', el('b', 'Nothing pinned yet'), el('span', 'Write an ad below and be the first.')));
    if (!scroll.isConnected) root.replaceChildren(style, scroll, foot);
  }
  root.className = 'ads';
  const style = el('style', ADS_CSS);
  const scroll = box('ads-scroll', el('h1', 'Classifieds'), sub, board);
  const foot = box('ads-foot', ...(has('photos') ? [add] : []), text, pin);
  root.replaceChildren(style, scroll, foot);
  phone.call('list');
});
