// The town paper: a masthead, the lead story big, older ones in columns.
const NEWS_CSS = `
#glass:has(#app:not([hidden]) .news){background:#efe9da;color:#1b1a17}
#app:has(.news){padding:0;overflow:hidden}#app > div.news{flex:1 1 0;min-height:0;background:#efe9da;color:#1b1a17}
.news-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:12px 18px 20px}
.news-mast{margin:0;text-align:center;font:800 40px/1 Bricolage,system-ui,sans-serif;letter-spacing:-1px;text-transform:uppercase}
.news-rule{display:flex;justify-content:space-between;margin:8px 0 14px;padding:4px 0;border-top:3px double #1b1a17;border-bottom:1px solid #1b1a17;font-size:11px;letter-spacing:1.5px;text-transform:uppercase}
.news-lead h2{margin:0 0 8px;text-align:center;font:800 29px/1.05 Bricolage,system-ui,sans-serif}
.news-lead p{margin:0;font-size:15px;line-height:1.45;text-align:justify;hyphens:auto}
.news-lead p::first-letter{font:800 42px/1 Bricolage,system-ui,sans-serif;margin-right:2px}
.news-stamp{display:block;margin:8px 0 0;font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#6b675c}
.news-more{columns:2;column-gap:14px;column-rule:1px solid #b9b29f;margin-top:14px;padding-top:12px;border-top:1px solid #1b1a17}
.news-more article{break-inside:avoid;margin-bottom:14px}
.news-more h3{margin:0 0 4px;font:700 16px/1.15 Bricolage,system-ui,sans-serif}
.news-more p{margin:0;font-size:12.5px;line-height:1.4}
.news .news-pull{min-height:30px;margin-top:6px;padding:0 10px;border:1px solid #1b1a17;border-radius:4px;background:none;color:#1b1a17;font-size:11px;text-transform:uppercase;letter-spacing:1px}
.news-empty{margin:50px 0;text-align:center;font:700 22px Bricolage,system-ui,sans-serif}
.news-empty span{display:block;margin-top:8px;font:400 13px system-ui,sans-serif;color:#6b675c}
.news-desk{flex:none;padding:8px 14px;border-top:3px double #1b1a17;display:flex;flex-direction:column;gap:4px}
.news .news-desk input{margin:0;background:#fbf7ec;color:#1b1a17;border-color:#b9b29f}
.news .news-desk button{min-height:40px;border-radius:99px;background:#1b1a17;color:#efe9da;font-weight:700}
.news .news-desk .news-later{background:none;color:#1b1a17}
`;

viflare.app('gazette', (root, phone) => {
  const { el } = phone;
  const box = (tag, className, ...children) => { const n = el(tag); n.className = className; n.append(...children); return n; };
  const headline = el('input'); headline.placeholder = 'Headline'; headline.maxLength = 60; headline.setAttribute('aria-label', 'Headline');
  const words = el('input'); words.placeholder = 'The story (optional)'; words.maxLength = 400; words.setAttribute('aria-label', 'The story');
  let posting = false;
  const print = el('button', 'Print it', () => { posting = true; phone.call('post', { headline: headline.value, body: words.value }); });
  // Folded away until wanted, so the paper has the page.
  const fold = (open) => desk.replaceChildren(...(open ? [headline, words, print, later] : [write]));
  const write = el('button', 'Write a story', () => fold(true));
  const later = el('button', 'Not now', () => fold(false)); later.className = 'news-later';
  const desk = box('div', 'news-desk'); desk.hidden = true; desk.style.display = 'none';
  fold(false);
  const page = el('div');
  const day = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });

  const when = (at) => new Date(at * 1000).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  function story(s, big, writer) {
    const parts = [el(big ? 'h2' : 'h3', s.headline)];
    if (s.body) parts.push(el('p', s.body));
    const stamp = el('span', when(s.at)); stamp.className = 'news-stamp';
    parts.push(stamp);
    if (writer) {
      const pull = el('button', 'Pull story', () => {
        if (pull.textContent === 'Pull story') { pull.textContent = 'Sure?'; return; }
        phone.call('remove', { id: s.id });
      });
      pull.className = 'news-pull';
      parts.push(pull);
    }
    return box('article', big ? 'news-lead' : '', ...parts);
  }

  phone.on('list', (d) => {
    if (d.problem) phone.notice(d.problem);
    else if (posting) { headline.value = words.value = ''; fold(false); }
    posting = false;
    desk.hidden = !d.writer;
    desk.style.display = d.writer ? '' : 'none';
    const [lead, ...rest] = Array.isArray(d.stories) ? d.stories : [];
    if (!lead) {
      const none = box('p', 'news-empty', 'Slow news day');
      none.append(el('span', 'Nothing has been printed yet.'));
      return page.replaceChildren(none);
    }
    page.replaceChildren(story(lead, true, d.writer), ...(rest.length ? [box('div', 'news-more', ...rest.map((s) => story(s, false, d.writer)))] : []));
  });
  root.className = 'news';
  root.replaceChildren(el('style', NEWS_CSS),
    box('div', 'news-scroll', box('h1', 'news-mast', 'The Flare'), box('div', 'news-rule', el('span', 'Town edition'), el('span', day)), page), desk);
  phone.call('list');
});
