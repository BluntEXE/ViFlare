viflare.app('store', async (root, phone) => {
  const { el } = phone;

  function show() {
    const card = el('div'); card.className = 'card';
    for (const app of phone.apps().filter((a) => !a.builtin)) {
      const row = el('div'); row.className = 'row';
      const about = el('span'); about.className = 'grow';
      about.append(el('span', app.name), el('span', app.description));
      const button = el('button', app.installed ? 'Remove' : 'Get', async () => {
        const on = !app.installed;
        const s = await phone.call(on ? 'get' : 'remove', { app: app.id });
        if (s.error) return phone.notice(on ? "Couldn't get it" : "Couldn't remove it");
        phone.setInstalled(app.id, on);
        show();
      });
      button.className = app.installed ? 'quiet' : 'go';
      button.setAttribute('aria-label', `${button.textContent} ${app.name}`);
      row.append(phone.icon(app), about);
      // One the server put on the phone has nothing to press.
      if (!app.preinstalled) row.append(button);
      card.append(row);
    }
    root.replaceChildren(el('h1', 'App Store'), card.childElementCount ? card : el('p', 'This server has no extra apps yet.'));
  }

  show();
});
