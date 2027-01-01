// An old handheld: a green screen, four keys and a high score table.
const SNAKE_CSS = `
#app:has(.snake){padding:0;overflow:hidden}#app > div.snake{flex:1 1 0;min-height:0;align-items:center;justify-content:center;gap:18px;outline:none}
.snake-lcd{position:relative;box-sizing:border-box;width:332px;padding:10px 10px 8px;border-radius:14px 14px 34px 14px;background:#2a2d47;box-shadow:inset 0 0 0 1px #ffffff1f}
.snake canvas{display:block;width:312px;height:347px;background:#9bb06a;border-radius:6px}
.snake-score{display:flex;justify-content:space-between;margin-top:5px;font:700 13px ui-monospace,monospace;letter-spacing:2px;color:#cfe08f}
.snake-over{position:absolute;top:10px;left:10px;width:312px;height:347px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:6px;background:#9bb06af2;color:#1f2a12;font:700 13px ui-monospace,monospace;letter-spacing:1px}
.snake-over[hidden]{display:none}.snake-over b{font-size:22px;letter-spacing:3px}
.snake-over ol{margin:4px 0;padding:0;list-style:none;width:170px}.snake-over li{display:flex;justify-content:space-between}.snake-over li.mine{background:#1f2a12;color:#9bb06a}
.snake .snake-over input{width:110px;height:34px;margin:0;text-align:center;text-transform:uppercase;letter-spacing:6px;background:#b7c98c;color:#1f2a12;border-color:#1f2a12}
.snake .snake-over button{min-height:34px;padding:0 18px;border-radius:99px;background:#1f2a12;color:#cfe08f;font:inherit}
.snake-pad{display:grid;grid-template-columns:repeat(3,76px);grid-template-rows:repeat(3,58px);gap:3px}
.snake .snake-pad button{border-radius:14px;background:#2a2d47;color:#f4f3fb;font-size:18px;box-shadow:0 4px 0 #00000066}
.snake .snake-pad button:active{transform:translateY(3px);box-shadow:0 1px 0 #00000066}
`;
const W = 18, H = 20;
// Kept while the phone is in use, so opening the app again keeps your letters.
let snakeTag = '';

viflare.app('snake', (root, phone) => {
  const { el } = phone;
  const box = (className, ...children) => { const n = el('div'); n.className = className; n.append(...children); return n; };
  const canvas = el('canvas'); canvas.width = W * 10; canvas.height = H * 10; canvas.setAttribute('aria-label', 'Game screen');
  const ink = canvas.getContext('2d');
  const now = el('span'), best = el('span');
  const over = box('snake-over');
  let body, way, turned, food, score = 0, timer = 0, scores = [], sent = true;

  function draw() {
    ink.clearRect(0, 0, canvas.width, canvas.height);
    // The faint dots of an unlit LCD.
    ink.fillStyle = '#00000012';
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) ink.fillRect(x * 10 + 1, y * 10 + 1, 8, 8);
    ink.fillStyle = '#1f2a12';
    for (const [x, y] of body) ink.fillRect(x * 10 + 1, y * 10 + 1, 8, 8);
    ink.fillRect(food[0] * 10 + 3, food[1] * 10 + 1, 4, 8);
    ink.fillRect(food[0] * 10 + 1, food[1] * 10 + 3, 8, 4);
    now.textContent = `SCORE ${String(score).padStart(3, '0')}`;
    best.textContent = `TOP ${String(scores[0]?.score ?? 0).padStart(3, '0')}`;
  }
  const taken = (x, y) => body.some(([a, b]) => a === x && b === y);
  function drop() {
    do food = [Math.floor(Math.random() * W), Math.floor(Math.random() * H)]; while (taken(food[0], food[1]));
  }
  function reset() {
    body = [[6, 10], [5, 10], [4, 10]];
    way = [1, 0]; turned = false; score = 0;
    drop();
  }
  function step() {
    // Leaving the app takes the screen away; the game stops with it.
    if (!canvas.isConnected) return clearInterval(timer);
    turned = false;
    const head = [body[0][0] + way[0], body[0][1] + way[1]];
    const eats = head[0] === food[0] && head[1] === food[1];
    if (!eats) body.pop();
    if (head[0] < 0 || head[1] < 0 || head[0] >= W || head[1] >= H || taken(head[0], head[1])) return end();
    body.unshift(head);
    if (eats) { score++; drop(); pace(); }
    draw();
  }
  function pace() {
    clearInterval(timer);
    timer = setInterval(step, Math.max(80, 170 - score * 4));
  }
  function start() {
    over.hidden = true;
    root.focus();
    reset(); draw(); pace();
  }
  function turn(x, y) {
    // One turn a step, and never straight back into yourself.
    if (!over.hidden || turned || (x && way[0]) || (y && way[1])) return;
    way = [x, y]; turned = true;
  }

  function table() {
    const list = el('ol');
    for (const s of scores.slice(0, 5)) {
      const li = el('li'); li.append(el('span', s.tag), el('span', String(s.score))); if (s.mine) li.className = 'mine';
      list.append(li);
    }
    return list;
  }
  function panel(title) {
    const parts = [el('b', title)];
    if (score) parts.push(el('span', `YOU SCORED ${score}`));
    if (scores.length) parts.push(table());
    const worth = score && !sent && (scores.length < 10 || score > scores[scores.length - 1].score);
    if (worth) {
      const tag = el('input'); tag.maxLength = 3; tag.value = snakeTag; tag.placeholder = 'AAA'; tag.setAttribute('aria-label', 'Your letters');
      parts.push(tag, el('button', 'SAVE SCORE', () => {
        const letters = tag.value.toUpperCase();
        if (!/^[A-Z]{1,3}$/.test(letters)) return phone.notice('Up to three letters');
        snakeTag = letters; sent = true;
        phone.call('score', { tag: letters, score });
      }));
    }
    parts.push(el('button', title === 'SNAKE' ? 'START' : 'PLAY AGAIN', start));
    over.replaceChildren(...parts);
    over.hidden = false;
  }
  function end() {
    clearInterval(timer);
    sent = false;
    draw();
    panel('GAME OVER');
  }

  const key = (label, name, x, y, col, row) => {
    const b = el('button', label, () => turn(x, y));
    b.setAttribute('aria-label', name); b.style.gridColumn = col; b.style.gridRow = row;
    return b;
  };
  const pad = box('snake-pad', key('▲', 'Up', 0, -1, 2, 1), key('◀', 'Left', -1, 0, 1, 2), key('▶', 'Right', 1, 0, 3, 2), key('▼', 'Down', 0, 1, 2, 3));
  root.className = 'snake';
  root.tabIndex = 0;
  // WASD only: the arrow keys open and close the phone.
  root.onkeydown = (e) => {
    const d = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] }[e.key.toLowerCase()];
    if (d && e.target.tagName !== 'INPUT') turn(d[0], d[1]);
  };
  root.replaceChildren(el('style', SNAKE_CSS), box('snake-lcd', canvas, box('snake-score', now, best), over), pad);
  reset(); draw(); panel('SNAKE');
  phone.on('list', (d) => {
    scores = Array.isArray(d.scores) ? d.scores : [];
    draw();
    if (!over.hidden) panel(score ? 'GAME OVER' : 'SNAKE');
  });
  phone.call('list');
});
