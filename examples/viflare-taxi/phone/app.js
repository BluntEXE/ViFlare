viflare.app('taxi', (root, phone) => {
  const about = phone.el('p', 'A cab is sent to where you are.');
  about.className = 'soft';
  const call = phone.el('button', 'Call a taxi', async () => {
    const r = await phone.call('order');
    if (r.error) phone.notice("Couldn't call a taxi");
  });
  call.className = 'go';
  root.replaceChildren(phone.el('h1', 'Taxi'), about, call);
});
