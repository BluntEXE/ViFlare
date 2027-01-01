// A board of tear-off tickets: the pay is what you read first, the stub is what you tap.
const JOBS_CSS = `
#app:has(.jb){padding:0;overflow:hidden}#app > div.jb{flex:1 1 0;min-height:0}
.jb-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:14px 18px 20px}
.jb h1{margin:0}.jb-sub{margin:4px 0 16px;font-size:13px;color:var(--soft)}
.jb-ticket{position:relative;display:flex;min-height:112px;margin-bottom:14px;border-radius:18px;border:1px solid var(--line);background:var(--card)}
.jb-main{flex:1;min-width:0;padding:12px 16px}
.jb-no{font:600 11px ui-monospace,monospace;letter-spacing:2px;color:var(--soft)}
.jb-pay{margin:6px 0 2px;font:600 38px/1 Bricolage,system-ui,sans-serif;color:var(--hot-ink,var(--hot));overflow-wrap:anywhere;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 6px}.jb-pay.jb-words{font-size:24px}.jb-pay small{white-space:nowrap;font:500 13px Figtree,sans-serif;color:var(--soft)}
.jb-title{font-weight:600;font-size:15px;overflow-wrap:anywhere}
.jb .jb-stub{flex:none;width:76px;margin:0;padding:0;border:0;border-left:2px dashed var(--line);border-radius:0 17px 17px 0;background:transparent;color:var(--ink);display:flex;align-items:center;justify-content:center;font:600 16px Bricolage,system-ui,sans-serif;letter-spacing:3px;text-transform:uppercase}
.jb-stub span{writing-mode:vertical-rl}
.jb-ticket::before,.jb-ticket::after{content:'';position:absolute;right:69px;width:14px;height:7px;background:var(--ground);border:1px solid var(--line)}
.jb-ticket::before{top:-1px;border-top:0;border-radius:0 0 99px 99px}.jb-ticket::after{bottom:-1px;border-bottom:0;border-radius:99px 99px 0 0}
.jb .jb-best{border-color:var(--hot)}.jb .jb-best::before,.jb .jb-best::after{border-color:var(--hot)}.jb .jb-best .jb-stub{background:var(--hot);color:#0d0f20}
.jb-empty{margin-top:40px;padding:34px 20px;border-radius:26px;text-align:center;color:var(--soft);border:2px dashed var(--line)}
.jb-empty b{display:block;margin-bottom:6px;color:var(--ink);font:600 24px Bricolage,system-ui,sans-serif}
`;

viflare.app('jobs', (root, phone) => {
  const { el } = phone;
  const box = (className, ...children) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const text = (tag, className, words) => { const n = el(tag, words); n.className = className; return n; };
  const scroll = box('jb-scroll');

  // "$180 a run" is the amount and what it is for. Without a number it all reads as the pay.
  const split = (pay) => { const m = /^(\$?\s?\d[\d.,]*k?)\s*(.*)$/i.exec(pay || ''); return m ? [m[1], m[2]] : [pay || '', '']; };
  // ponytail: ranks by the number alone, so "$150 an hour" sits below "$180 a run"; a rate field on the server would fix it.
  const worth = (job) => { const m = /\d[\d,]*(\.\d+)?(k)?/i.exec(job.pay || ''); return m ? parseFloat(m[0].replace(/,/g, '')) * (m[2] ? 1000 : 1) : 0; };

  function ticket(job, best, held) {
    const [amount, unit] = split(job.pay);
    // Pay written out in words is a sentence, not a figure.
    const pay = text('div', /\d/.test(amount) ? 'jb-pay' : 'jb-pay jb-words', amount || 'Ask');
    if (unit) pay.append(el('small', unit));
    const word = el('span', held ? 'Give up' : 'Take');
    const take = el('button', undefined, () => {
      // Taking is one tap, first come first served; only giving up asks.
      if (held && word.textContent !== 'Sure?') { word.textContent = 'Sure?'; return; }
      phone.call(held ? 'drop' : 'take', { id: job.id });
    });
    take.className = 'jb-stub';
    take.append(word);
    take.setAttribute('aria-label', `${held ? 'Give up' : 'Take'} ${job.title}`);
    const main = box('jb-main', text('div', 'jb-no', `TICKET ${String(job.id).padStart(3, '0')}`), pay, text('div', 'jb-title', job.title));
    return box(best ? 'jb-ticket jb-best' : 'jb-ticket', main, take);
  }

  phone.on('list', (d) => {
    if (d.note) phone.notice(d.note);
    // Newest first.
    const jobs = Array.isArray(d.jobs) ? [...d.jobs].reverse() : [];
    const top = jobs.reduce((a, b) => (worth(b) > worth(a || {}) ? b : a), null);
    const rest = jobs.length
      ? jobs.map((job) => ticket(job, job === top))
      : [box('jb-empty', el('b', 'No work tonight'), el('span', 'New jobs show up here as they come in.'))];
    const mine = Array.isArray(d.mine) ? d.mine : [];
    const yours = mine.length ? [text('p', 'jb-sub', 'Your jobs'), ...mine.map((job) => ticket(job, false, true))] : [];
    const count = jobs.length ? `${jobs.length} open · first to take it gets it` : 'Nothing open';
    const sub = text('p', 'jb-sub', mine.length ? `On the board · ${count}` : count);
    scroll.replaceChildren(el('h1', 'Jobs'), ...yours, sub, ...rest);
  });

  root.className = 'jb';
  root.replaceChildren(el('style', JOBS_CSS), scroll);
  phone.call('list');
});
