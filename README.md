![ViFlare](brand/banner.png)

# ViFlare

A base phone for FiveM-style game servers. Players get calls, messages, contacts, a camera, notes and a calculator; you add your own apps.

<p>
  <img src="docs/images/home.png" width="190" alt="Home screen">
  <img src="docs/images/messages.png" width="190" alt="A conversation">
  <img src="docs/images/notes.png" width="190" alt="Notes">
  <img src="docs/images/calculator.png" width="190" alt="Calculator">
  <img src="docs/images/settings.png" width="190" alt="Settings">
  <img src="docs/images/lock.png" width="102" alt="The small lock screen">
</p>

## What is in it

- **Messages and contacts:** texts between players and from your scripts, group messages, unread notes for what you missed, block and delete, and saving a number from a conversation.
- **Calls:** ring a contact or a number, with a home screen players arrange themselves.
- **Camera and Photos:** what you see through the phone is the photo, with optional sharing to your Discord.
- **Updates from the phone:** admins update ViFlare from Settings.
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

Give your players [the quick guide](docs/PLAYERS.md).

## Upgrading from 0.1.0 or 0.2.0

Replace the `viflare` folder once by hand and keep your `config.lua`; from then on admins can update from the phone (see Updates). New database tables are made when it starts. Calls, Camera and Photos switch themselves on. `CallsHeardNearby`, `PhotoPings`, `Home` and `Updates` are new in `config.lua`; add them only if you want to change them.

Coming from 0.1.0, also add `notes = true, calculator = true` to `Config.Apps`, and copy the `Sounds` list and the `flare` entry in `Wallpapers` from the new `config.lua`.

## Your data

This phone stores data on your server only. Give each server its own database: two servers sharing one would number messages over each other. Cross-server features and external storage are not included; you build and run them yourself. You are responsible for the security, moderation and privacy of any player data you keep, including what you store with the built-in database. Other resources on your server may be able to read that database.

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

## Shop

Phone cases, themes, wallpapers, icon packs and sounds can be sold for your server's money: see [docs/SHOP.md](docs/SHOP.md). Off until you give something a price. After an upgrade, admins choose what the new extras cost, or whether to have them, under **Settings > General > New in ViFlare**.

## Calls

The Phone app calls another player from your contacts or by number. You hear each other at full volume at any distance, and you hold your push-to-talk key to speak. `/answer` and `/hangup` work with the phone away. Do not disturb and blocked numbers never ring.

Sound needs VI:MP's voice natives. A `config.lua` from before needs `calls = true` in `Config.Apps`. A call takes voice target 30 and returns to plain proximity when it ends, so a radio resource may need switching on again.

## Arranging the home screen

Past sixteen icons the home screen gets a second page to swipe to. Hold an icon until the icons wiggle, then drag it. Drop it on another app to make a folder, or drag it into or out of the dock (up to five). Tap a folder while arranging to rename it or take apps out. **Done** finishes. Each player's arrangement is saved. `Config.Home` sets what players start with.

## Calls nearby

People within your talking distance hear your side of a phone call, not the other person's. Set `CallsHeardNearby = false` in `config.lua` to keep calls private. The microphone is open during a call, with a Mute button; set `CallsOpenMic = false` to make players hold push-to-talk instead.

## Removing apps

Set an app to `false` in `Config.Apps` to take it out, for example `calls = false, messages = false` if you use your own. It leaves the phone, stays silent and survives updates. With Messages off, `exports.viflare:SendMessage` returns false. Removing Settings also removes the update button; `viflare_update` in the console still works.

## Camera and photos

Players take photos in Camera, keep up to 20 in Photos, set one as their wallpaper and can share them to your Discord. Make a webhook for the channel and put it in `server.cfg`, never in `config.lua`:

    set viflare_discord_webhook "https://discord.com/api/webhooks/..."

Without it there is no Share button. To let players ping roles, list them in `config.lua`, for example `PhotoPings = { PD = '123456789012345678' }`, and make the role mentionable in Discord. Only the chosen role is pinged; `@everyone` and typed mentions never ping. Opening Camera moves the phone to the middle of the screen: what you see through it is the photo. It needs a VI:MP client that can take screenshots.

## Updates

Admins open **Software Update** in Settings, under **General**. **Update Now** downloads the newest release from this repo, replaces ViFlare's files and restarts it. `config.lua`, your own themes and add-on apps are left alone; edits to files that ship with ViFlare are overwritten. Add to `server.cfg`, with your own license:

```
add_ace resource.viflare command.refresh allow
add_ace resource.viflare command.restart allow
add_ace group.admin viflare.update allow
add_principal identifier.license:<your license> group.admin
```

After an update, players are shown what's new once, after an admin has chosen what they get under **Settings > General > New in ViFlare**.

To see your license, type `players` in the server console while you are in the game. `viflare_update` in the console does the same as the button. Without the first two lines the update still installs, and takes effect at the next server restart. `Config.Updates = false` turns it off.

### Updating on FasterMP

FasterMP does not let a resource write program files, so ViFlare cannot update itself there. **Software Update** still says when a new version is out. Then:

1. Download the zip from this repository's **Releases** page.
2. Replace your `viflare` folder with the new one, keeping your `config.lua`, your own themes and your add-on apps.
3. Restart the server.

To let ViFlare look for new versions, allow its two download hosts in `server.toml`:

```toml
[network.resources]
viflare = ["github.com", "release-assets.githubusercontent.com"]
```

## Install an add-on app

Copy its screen folder into `viflare/apps/<id>/`, add the id to `Config.Apps`, start its resource and restart `viflare`. Players then get it from the App Store; add the id to `Config.Preinstalled` to give it to everyone.

An app's screen runs inside the phone's page and can do anything the player's phone can, including read their messages. Install only apps you trust.

## Optional apps

Eight apps to add if your server wants them. Download `viflare-apps-<version>.zip` from the same release, copy the folders you want into `resources`, add `ensure viflare-pulse` (and so on) after `ensure viflare`, and restart. Their screens are already part of ViFlare, and players get them from the App Store. **Update** in Settings never changes these folders.

| App | What it does | To set up |
|---|---|---|
| `viflare-ads` (Classifieds) | Each player posts one short ad, with a photo if they like | Nothing |
| `viflare-gazette` (News) | The town paper, with a pop-up for each story | `add_ace group.admin news.writer allow`; your scripts can call `exports['viflare-gazette']:AddStory` |
| `viflare-snake` (Snake) | The game, with a server high score table | Nothing |
| `viflare-pulse` (Pulse) | A social feed: posts, photos, follows | Moderators, if you want them: `add_ace group.admin pulse.staff allow` |
| `viflare-events` (Events) | A shared calendar with reminders | Moderators, if you want them: `add_ace group.admin events.staff allow`. Reminders go 10 real minutes ahead at the normal pace: `set viflare_events_notice 300` (game minutes) |
| `viflare-jobs` (Jobs) | A board of work to take | Your scripts post the jobs with `exports['viflare-jobs']:AddJob({ title = 'Deliver to the docks', pay = '$400' })` and end them with `FinishJob(id)`: see the top of its `server.lua` |
| `viflare-business` (Places) | Who is open, hours and menus | `set viflare_places "diner=Flare Diner, club=Night Club"`, then `add_ace group.diner business.diner allow` for each |
| `viflare-invoices` (Invoices) | Staff bill a number, the player presses Pay | `add_ace group.mechanic invoice.send allow`, and your money script: see the top of its `server.lua` |

Places and Events run on the game clock. A place opens and closes at its set hours (staff can override until the next one), and an event is a time within the next game day, which is 48 real minutes at the normal pace.

To update these apps, unzip the newer apps zip over the old folders. **Update** does not change them; Settings tells you when they are behind. Your settings are in `server.cfg`, and what players saved stays.

Set an app to `false` in `Config.Apps` to hide it. Classifieds and Jobs are cleared on restart.

## Write an app

Start with [your first app](docs/FIRST-APP.md), a full walkthrough.

The full guide, with the icon set, is [docs/APPS.md](docs/APPS.md). Run `tools/newapp.py garage "Ace Garage"` to start one.

- Screen (`apps/<id>/app.js`): `viflare.app(id, (root, phone) => { ... })`. `phone` has `call(name, data)`, `on(event, fn)`, `home()`, `open(id)`, `look()`, `setLook(change)`, `apps()`, `icon(app)`, `setInstalled(id, on)`, `el(tag, text, onclick)`, `notice(text)`.
- Server: `exports.viflare:RegisterApp({ id, name, icon, description, permission, api = 1 })`, at start and on `viflare:ready`.
- Client: `exports.viflare:OnAppRequest(id, function(name, data) return result end)`. The function must not `Wait`. `exports.viflare:SendToApp(id, event, data)` pushes to the screen.

Other server exports: `SetPhoneDisabled(src, bool)`, `GetPlayerNumber(src)`, `GetPlayerByNumber(number)`, `Notify(src, { app, title, text })`.

Your app's requests reach your own client script, so validate them again on your server.

## Try it out

`examples/viflare-test` is a throwaway script for testing. Copy it to your `resources` and start it after `viflare`: a "Bank" texts you 30 seconds after the first player joins, and "Taxi" answers when you text it. It runs once per server start.

## Tests

`lua5.4 tests/core_test.lua && python3 tests/sql_test.py && lua5.4 tests/server_test.lua && pnpm build`

## Brand

Logo, colours and how to make app icons that match: [docs/BRAND.md](docs/BRAND.md).

## Licence

MIT.
