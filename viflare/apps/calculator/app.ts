viflare.app('calculator', (root, phone) => {
  const { el } = phone;
  let sum: string[] = [''];  // numbers and operators in turn
  let done = false;          // the screen shows a result: a digit starts again
  const screen = el('div'); screen.className = 'sum';
  const show = () => {
    screen.textContent = sum.join(' ').trim() || '0';
    // Shrinks to fit, since a figure with its end cut off reads as a different number.
    screen.style.fontSize = '';
    for (let size = 48; size >= 20 && screen.scrollWidth > screen.clientWidth; size -= 4) screen.style.fontSize = `${size}px`;
    screen.scrollLeft = screen.scrollWidth;
  };

  // Times and divide before plus and minus, as phone calculators do.
  function total(parts: string[]) {
    const terms = [Number(parts[0])];
    for (let i = 1; i + 1 < parts.length; i += 2) {
      const op = parts[i], n = Number(parts[i + 1]);
      if (op === '×') terms[terms.length - 1] *= n;
      else if (op === '÷') terms[terms.length - 1] /= n;
      else terms.push(op === '−' ? -n : n);
    }
    const t = terms.reduce((a, b) => a + b);
    return Number.isFinite(t) ? String(Number(t.toPrecision(12))) : 'Error';
  }

  function press(key: string) {
    if (sum[0] === 'Error') sum = [''];
    const last = sum.length - 1;
    if (key === 'C') sum = [''];
    else if (key === '⌫') {
      if (sum[last]) sum[last] = sum[last].slice(0, -1); else sum.splice(last - 1, 2);
    } else if (key === '=') {
      sum = [total(sum[last] ? sum : sum.slice(0, -2))];
    } else if ('÷×−+'.includes(key)) {
      if (sum[last]) sum.push(key, ''); else if (last) sum[last - 1] = key;
    } else {
      if (done) sum = [''];
      const at = sum.length - 1;
      if (key === '±') sum[at] = sum[at].startsWith('-') ? sum[at].slice(1) : `-${sum[at]}`;
      else if ((key !== '.' || !sum[at].includes('.')) && sum[at].length < 14) sum[at] += key;
    }
    done = key === '=';
    show();
  }

  const keys = el('div'); keys.className = 'keys';
  for (const k of ['C', '⌫', '±', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '=']) {
    const b = el('button', k, () => press(k));
    if ('÷×−+='.includes(k)) b.className = 'op';
    if (k === '0') b.className = 'wide';
    keys.append(b);
  }
  show();
  root.replaceChildren(screen, keys);
});
