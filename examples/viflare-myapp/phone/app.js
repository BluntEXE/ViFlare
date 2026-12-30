viflare.app('myapp', (root, phone) => {
  const { el } = phone;
  const text = el('input'); text.placeholder = 'Say something'; text.maxLength = 100;
  const reply = el('p'); reply.className = 'soft';
  const send = el('button', 'Send', async () => {
    const r = await phone.call('send', { text: text.value });
    if (r.error) phone.notice("Couldn't send that");
  });
  send.className = 'go';
  phone.on('reply', (d) => { reply.textContent = d.text; });
  root.replaceChildren(el('h1', 'My App'), text, send, reply);
});
