# ViFlare

A base phone for FiveM-style game servers: contacts, messages, settings, and apps you add.

<p>
  <img src="docs/images/home.png" width="200" alt="Home screen">
  <img src="docs/images/messages.png" width="200" alt="A conversation">
  <img src="docs/images/settings.png" width="200" alt="Settings">
  <img src="docs/images/lock.png" width="110" alt="The small lock screen">
</p>

## Install

To try it without building anything, download the zip from this repository's **Releases** page, copy `viflare` into your `resources`, and skip step 1.

1. Build the pages: `pnpm install && pnpm build`.
2. Copy `viflare` into your server's `resources`.
3. In `server.cfg`, `ensure oxmysql`, then `ensure viflare`. If your server has database support built in, `viflare` alone is enough.
4. Set the key (arrow up by default: one press opens or minimises, a double press closes), number prefix and which apps show in `viflare/config.lua`. The phone stays shut in the pause menu and while dead. Some platforms do not report the big map, so the phone cannot hide for it there. If your platform has its own phone, turn it off.
5. If the cursor does not appear when the phone opens, set `WalkWhileOpen = false` in `viflare/config.lua`. Some platforms hide it otherwise.

## Your data

This phone stores data on your server only. Cross-server features and external storage are not included; you build and run them yourself. You are responsible for the security, moderation and privacy of any player data you keep, including what you store with the built-in database. Other resources on your server may be able to read that database.

To store data elsewhere, rewrite `viflare/server/storage/` and keep its function names and results.

## Make it yours

Players pick a theme, wallpaper, icon pack and carrier in Settings, and can switch on frosted panels over any theme. They can unlock and drag the phone, and minimise it to a small lock screen that stays while they play. The status bar also shows their real battery level where the game's browser can read it (not every platform allows it). You add more by dropping files in and listing them in `config.lua`, then restarting the resource.

- **Carrier:** a name in `Config.Carriers`.
- **Theme:** `themes/<id>.css`. Change the colour variables (see `themes/neon.css`) or any other style.
- **Wallpaper:** an image in `wallpapers/`, portrait, about 372×826.
- **Icon pack:** `icons/<id>/<app id>.png` (or set `ext`). Apps the pack skips keep their usual icon.

A theme is a stylesheet running in the phone's page. Install only ones you trust, and only art you have the right to use.

The full guide is [docs/CUSTOMISING.md](docs/CUSTOMISING.md).

## Install an add-on app

Copy its screen folder into `viflare/apps/<id>/`, add the id to `Config.Apps`, start its resource and restart `viflare`. Players then get it from the App Store; add the id to `Config.Preinstalled` to give it to everyone.

An app's screen runs inside the phone's page and can do anything the player's phone can, including read their messages. Install only apps you trust.

## Write an app

The full guide, with the icon set, is [docs/APPS.md](docs/APPS.md). Copy `examples/viflare-taxi` to start.

- Screen (`apps/<id>/app.js`): `viflare.app(id, (root, phone) => { ... })`. `phone` has `call(name, data)`, `on(event, fn)`, `home()`, `open(id)`, `look()`, `setLook(change)`, `apps()`, `icon(app)`, `setInstalled(id, on)`, `el(tag, text, onclick)`, `notice(text)`.
- Server: `exports.viflare:RegisterApp({ id, name, icon, description, permission, api = 1 })`, at start and on `viflare:ready`.
- Client: `exports.viflare:OnAppRequest(id, function(name, data) return result end)`. The function must not `Wait`. `exports.viflare:SendToApp(id, event, data)` pushes to the screen.

Other server exports: `SetPhoneDisabled(src, bool)`, `GetPlayerNumber(src)`, `GetPlayerByNumber(number)`, `Notify(src, { app, title, text })`.

Your app's requests reach your own client script, so validate them again on your server.

## Try it out

`examples/viflare-test` is a throwaway script for testing. Copy it to your `resources` and start it after `viflare`: a "Bank" texts you 30 seconds after the first player joins, and "Taxi" answers when you text it. It runs once per server start.

## Licence

MIT.
