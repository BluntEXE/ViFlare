![ViFlare](brand/banner.png)

# ViFlare

A base phone for FiveM-style game servers. Players get messages, contacts, notes and a calculator; you add your own apps.

<p>
  <img src="docs/images/home.png" width="190" alt="Home screen">
  <img src="docs/images/messages.png" width="190" alt="A conversation">
  <img src="docs/images/notes.png" width="190" alt="Notes">
  <img src="docs/images/calculator.png" width="190" alt="Calculator">
  <img src="docs/images/settings.png" width="190" alt="Settings">
  <img src="docs/images/lock.png" width="102" alt="The small lock screen">
</p>

## What is in it

- **Messages and contacts:** texts between players and from your scripts, unread notes for what you missed, block and delete, and saving a number from a conversation.
- **Notes and a calculator.**
- **Behaves like a phone:** a small lock screen while you play, side buttons for Do Not Disturb, volume and lock, banners over open apps, and a choice of notification sound.
- **Personal:** themes, wallpapers, icon packs, carriers, light or dark, drag it where you want it.
- **App Store:** add-on apps from other resources, written in TypeScript or JavaScript with Lua.

## Install

To try it without building anything, download the zip from this repository's **Releases** page, copy `viflare` into your `resources`, and skip step 1.

1. Build the pages: `pnpm install && pnpm build`.
2. Copy `viflare` into your server's `resources`.
3. In `server.cfg`, `ensure oxmysql`, then `ensure viflare`. If your server has database support built in, `viflare` alone is enough.
4. Set the key (arrow up by default: one press opens or minimises, a double press closes), number prefix and which apps show in `viflare/config.lua`. The phone stays shut in the pause menu and while dead. Some platforms do not report the big map, so the phone cannot hide for it there. If your platform has its own phone, turn it off.
5. If the cursor does not appear when the phone opens, set `WalkWhileOpen = false` in `viflare/config.lua`. Some platforms hide it otherwise.

## Upgrading from 0.1.0

Replace the `viflare` folder and keep your `config.lua`. New database tables are made when it starts. Add these to your `config.lua` to get what is new:

- `notes = true, calculator = true` in `Config.Apps`
- the `Sounds` list, and the `flare` entry in `Wallpapers` (copy both from the new `config.lua`)
- `ShowDelay` and `BootScreen`, only if you want to change them

## Your data

This phone stores data on your server only. Cross-server features and external storage are not included; you build and run them yourself. You are responsible for the security, moderation and privacy of any player data you keep, including what you store with the built-in database. Other resources on your server may be able to read that database.

To store data elsewhere, rewrite `viflare/server/storage/` and keep its function names and results.

## Make it yours

Players pick a theme, wallpaper, icon pack, carrier, sound and pop-up corner in Settings, and can switch on frosted panels over any theme. They can unlock and drag the phone, and minimise it to a small lock screen that stays while they play. The status bar also shows their real battery level where the game's browser can read it (not every platform allows it). You add more by dropping files in and listing them in `config.lua`, then restarting the resource.

- **Carrier:** a name in `Config.Carriers`.
- **Sound:** an OGG file in `sounds/`.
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

## Brand

Logo, colours and how to make app icons that match: [docs/BRAND.md](docs/BRAND.md).

## Licence

MIT.
