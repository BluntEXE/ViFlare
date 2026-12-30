// A till receipt: what you owe in total, a Pay button on each line, and billing on its own screen.
const teeth = 22;
const TORN = ['0 0', '100% 0', ...Array.from({ length: teeth * 2 + 1 }, (_, i) =>
  `${100 - (i * 100) / (teeth * 2)}% ${i % 2 ? '100%' : 'calc(100% - 9px)'}`)].join(',');
const INVOICES_CSS = `
#app:has(.iv){padding:0;overflow:hidden}#app > div.iv{flex:1 1 0;min-height:0}
.iv-scroll{flex:1 1 0;min-height:0;overflow:auto;padding:14px 18px 20px}
.iv h1{margin:0}.iv-sub{margin:4px 0 16px;font-size:13px;color:var(--soft)}
:root[data-mode=light] .iv-paper{filter:drop-shadow(0 3px 9px #0000001f)}
.iv-slip{padding:18px 18px 26px;border-radius:18px 18px 0 0;background:#f4f3fb;color:#161935;clip-path:polygon(${TORN})}
.iv-label{text-align:center;font-size:13px;color:#55576e}
.iv-total{margin:4px 0;text-align:center;font:600 64px/1 Bricolage,system-ui,sans-serif;letter-spacing:-2px;white-space:nowrap}.iv-total.iv-big{font-size:44px}
.iv-line{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:2px dashed #c9c7d6}
.iv-what{flex:1;min-width:0;overflow-wrap:anywhere}.iv-what b{display:block;font-size:15px}
.iv-from{font:12px ui-monospace,monospace;color:#55576e}
.iv .iv-what button{padding:0;margin:0;min-height:0;background:none;border:0;color:inherit;font:inherit;text-decoration:underline}
.iv-money{flex:none;text-align:right;font:600 22px Bricolage,system-ui,sans-serif}
.iv .iv-money button{display:block;margin:6px 0 0 auto;min-height:32px;padding:0 18px;border-radius:99px;background:var(--hot);color:#0d0f20;font:600 13px Figtree,sans-serif}
.iv-code{height:40px;margin:14px 30px 0;background:repeating-linear-gradient(90deg,#161935 0 2px,#0000 2px 5px,#161935 5px 9px,#0000 9px 11px,#161935 11px 12px,#0000 12px 17px)}
.iv-foot{flex:none;display:flex;flex-direction:column;padding:8px 14px}.iv-foot:empty{display:none}
.iv-back{margin-bottom:12px}
`;

viflare.app('invoices', (root, phone) => {
  const { el } = phone;
  const box = (className, ...children) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const text = (tag, className, words) => { const n = el(tag, words); n.className = className; return n; };
  const button = (className, label, onclick) => { const b = el('button', label, onclick); b.className = className; return b; };
  const field = (placeholder, max) => { const i = el('input'); i.placeholder = placeholder; i.maxLength = max; i.setAttribute('aria-label', placeholder); return i; };
  const money = (n) => `$${Number(n).toLocaleString('en-US')}`;
  const scroll = box('iv-scroll');
  const foot = box('iv-foot');
  let bills = [], sender = false, form = false;

  // The form is made once, so what was typed is still there after a look at the bills.
  const number = field('Their number, e.g. 555-1234', 8);
  const amount = field('Amount', 7); amount.inputMode = 'numeric';
  const reason = field('What it is for', 60);
  const submit = button('go', 'Send bill', () =>
    phone.call('send', { number: number.value.trim(), amount: Number(amount.value), reason: reason.value }));

  // A bill from a person can be queried by text; one from a shop or a script is just a name.
  function from(who) {
    const line = el('span', 'from '); line.className = 'iv-from';
    const canText = /^\d{3}-\d{4}$/.test(who) && phone.apps().some((a) => a.id === 'messages');
    line.append(canText ? el('button', who, () => phone.open('messages', who)) : who || 'unknown');
    return line;
  }

  function line(b) {
    const pay = el('button', 'Pay', () => phone.call('pay', { id: b.id }));
    pay.setAttribute('aria-label', `Pay ${money(b.amount)}, ${b.reason}`);
    return box('iv-line', box('iv-what', el('b', b.reason), from(b.from)), box('iv-money', el('div', money(b.amount)), pay));
  }

  function draw() {
    if (form) {
      scroll.replaceChildren(
        button('quiet iv-back', '‹ Invoices', () => { form = false; draw(); }),
        el('h1', 'Bill someone'), el('p'), number, amount, reason,
      );
      foot.replaceChildren(submit);
      return;
    }
    const total = bills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
    scroll.replaceChildren(
      el('h1', 'Invoices'),
      text('p', 'iv-sub', bills.length ? `${bills.length} unpaid` : 'All paid up'),
      box('iv-paper', box('iv-slip',
        text('div', 'iv-label', bills.length ? 'You owe' : 'Nothing to pay'),
        text('div', money(total).length > 8 ? 'iv-total iv-big' : 'iv-total', money(total)),
        ...bills.map(line),
        box('iv-line'),
        box('iv-code'),
      )),
    );
    foot.replaceChildren(...(sender ? [button('go', 'Bill someone', () => { form = true; scroll.scrollTop = 0; draw(); })] : []));
  }

  phone.on('list', (d) => {
    if (d.note) phone.notice(d.note);
    if (d.note === 'Invoice sent') { number.value = amount.value = reason.value = ''; form = false; }
    bills = Array.isArray(d.bills) ? d.bills : [];
    sender = !!d.sender;
    // An update while you are filling in the form must not take the cursor out of it.
    const leaving = form && !sender;
    if (leaving) form = false;
    if (!form) draw();
  });

  root.className = 'iv';
  root.replaceChildren(el('style', INVOICES_CSS), scroll, foot);
  phone.call('list');
});
