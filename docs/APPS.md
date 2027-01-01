# Building a ViFlare app

An app is a small resource of your own plus one screen file that the phone loads. Start a new one from the template:

```
tools/newapp.py garage "Ace Garage"
```

It makes `viflare-garage/`, a working app with a box, a button and a reply from your server, and prints how to install it. New to apps? [FIRST-APP.md](FIRST-APP.md) builds it up into a working garage app and explains each part. Without Python, copy `examples/viflare-myapp` and replace `myapp` and `My App`. `examples/viflare-taxi` is a second complete one.

## The parts

```
my-app/                     your resource
  fxmanifest.lua
  server.lua                registers the app, checks and does the work
  client.lua                answers the screen's requests
  phone/app.js              the screen: copy to viflare/apps/<id>/app.js
```

```
screen (app.js)  --phone.call-->  your client.lua  --your event-->  your server.lua
screen (app.js)  <--phone.on----  your client.lua  <--your event--  your server.lua
```

## Install it

1. Copy `phone/app.js` to `viflare/apps/<id>/app.js`.
2. In `viflare/config.lua`, add `<id> = true` to `Config.Apps`. Add it to `Config.Preinstalled` to give it to everyone; otherwise players get it from the App Store.
3. Start your resource after `viflare`, and restart `viflare` so it serves the new file.

## 1. Register it (server)

```lua
local function register()
    local ok, why = exports.viflare:RegisterApp({
        id = 'taxi',                     -- letters, digits, _ and - only
        name = 'Taxi',                   -- up to 24 characters
        icon = 'icons/kit/car.svg',      -- see Icons
        description = 'Call a cab',      -- optional, up to 80 characters
        permission = nil,                -- optional: an ace the player must have
        api = 1,
    })
    if not ok then print('not registered: ' .. why) end
end
AddEventHandler('viflare:ready', register)  -- also runs again if viflare restarts
register()
```

## 2. The screen (`app.js`)

```js
viflare.app('taxi', (root, phone) => {
  const call = phone.el('button', 'Call a taxi', async () => {
    const r = await phone.call('order');
    if (r.error) phone.notice("Couldn't call a taxi");
  });
  call.className = 'go';
  root.replaceChildren(phone.el('h1', 'Taxi'), call);
});
```

The function runs each time the player opens the app. `root` is an empty box; fill it.

| `phone.` | What it does |
|---|---|
| `call(name, data)` | Asks your `client.lua`. Resolves to what it returns, or `{ error }`. |
| `on(event, fn)` | Hears `SendToApp` while your app is open. |
| `el(tag, text, onclick)` | Makes an element. Text is never read as HTML. |
| `notice(text)` | A short message at the bottom of your screen. |
| `face(name)` | The round initial for a name, or `#` for a number. Newer than ViFlare 0.5.0. |
| `back(label, onclick)` | The button back from a screen, reading `‹ label`. Newer than ViFlare 0.5.0. |
| `home()`, `open(id)` | Leaves your app. |
| `look()` | The player's mode, theme, wallpaper, icons, carrier and frost. `volume` (0 to 100) is what the side buttons set: play your app's sounds at that level. |
| `pickPhoto()` | Shows the player's photos. Resolves to the one they pick, `{ id, thumb }`, or `null`. |
| `apps()`, `icon(app)` | The apps the player can see, and an app's icon element. |

`setLook` and `setInstalled` exist for Settings and the App Store. Leave them alone.

## 3. The client

```lua
local function handle(name, data)        -- must not Wait
    if name ~= 'order' then return { error = 'unknown' } end
    TriggerServerEvent('my-taxi:order')
    return { ok = true }
end

local function register()
    pcall(function() exports.viflare:OnAppRequest('taxi', handle) end)
end
AddEventHandler('viflare:clientReady', register)  -- you may start before the phone does
register()
```

To push something to the open screen: `exports.viflare:SendToApp('taxi', 'arrived', { minutes = 2 })`, heard by `phone.on('arrived', fn)`.

## 4. The server

```lua
RegisterNetEvent('my-taxi:order', function()
    local src = source
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return end
    exports.viflare:Notify(src, { app = 'taxi', title = 'Taxi', text = 'On the way' })
end)
```

Also: `GetPlayerByNumber(number)`, `SetPhoneDisabled(src, bool)` and `GetPhoto(src, id)`, the full picture for an `id` your app got from `pickPhoto()`. A notification from an app the player has not installed is dropped.

## Working with other scripts

An app's `client.lua` and `server.lua` are ordinary scripts. They can use any other resource's exports and events: a bank, a garage, a job system. Other scripts can also use the phone without being apps.

### Show another script's data

The client handler must answer at once, so ask your server and push the answer to the screen when it arrives:

```lua
-- client.lua
local function handle(name)
    if name ~= 'balance' then return { error = 'unknown' } end
    TriggerServerEvent('my-bank-app:balance')
    return { ok = true }
end
RegisterNetEvent('my-bank-app:is', function(amount)
    exports.viflare:SendToApp('bank', 'balance', { amount = amount })
end)

-- server.lua
RegisterNetEvent('my-bank-app:balance', function()
    local src = source
    -- your bank's own export goes here
    TriggerClientEvent('my-bank-app:is', src, exports['my-bank']:GetBalance(src))
end)
```

```js
// app.js
viflare.app('bank', (root, phone) => {
  const amount = phone.el('h1', '...');
  phone.on('balance', (d) => { amount.textContent = d.amount; });
  root.replaceChildren(amount);
  phone.call('balance');
});
```

### Text messages

A script can text a player, and can take texts from players under a name of its own.

```lua
-- server.lua. To a player's id, or to a phone number (which also reaches players who are offline).
exports.viflare:SendMessage(src, 'Bank', 'You received $500')

-- Let players write to you. Register again if the phone restarts.
local function register() exports.viflare:RegisterService('Taxi') end
register()
AddEventHandler('viflare:ready', register)

AddEventHandler('viflare:serviceMessage', function(service, m)
    if service ~= 'Taxi' then return end
    -- m.src, m.number, m.body
    exports.viflare:SendMessage(m.src, 'Taxi', 'A cab is on the way')
end)
```

A sender name is up to 24 characters and cannot look like a phone number. A registered name belongs to the script that registered it. Players cannot reply to an unregistered name, and can block any sender.

`SendMessage` returns `true` when the message is accepted. It does not confirm delivery: nothing is sent to a number that does not exist, or to a player who blocked the sender.

### From any script

| Server export | What it does |
|---|---|
| `GetPlayerNumber(src)` | A player's number; `nil` until their phone has loaded |
| `GetPlayerByNumber(number)` | The online player with that number, or `nil` |
| `GetPhoto(src, id)` | One of that player's photos as a JPEG data URI, or `nil` |
| `Notify(src, { app, title, text })` | A notification. `app` can be any name; one naming an app the player has not installed is dropped |
| `SetPhoneDisabled(src, true)` | Shuts the phone and keeps it shut; `false` allows it again |

`SetPhoneDisabled(true)` also works as a client export. Each resource that switches the phone off must switch it back on itself.

```lua
-- in your police script
exports.viflare:SetPhoneDisabled(src, true)   -- on arrest
exports.viflare:Notify(src, { app = 'police', title = 'Police', text = 'Your phone was taken' })
```

If the phone might not be installed, wrap the call in `pcall`.

### Not available yet

- No event for messages between players. That is deliberate: they are private.
- No export for reading a player's messages or contacts.

## Looking right

The screen is about 368 pixels wide and scrolls. Use the phone's own classes and your app follows the player's theme, dark or light, and frosted panels.

| Class | For |
|---|---|
| `h1`, `h2` | Screen title, section title |
| `card` | A rounded panel |
| `row` inside a card | A list line. Add `grow` to the middle part; two `span`s in it make a title and subtitle |
| `face` | A round initial beside a name |
| `go` | The main button |
| `quiet` | A second button |
| `soft` | Quieter text |
| `badge` | A small count |
| `choices` | A row of options; mark the chosen one `aria-pressed="true"` |
| `input` elements | Styled for you |

For your own colours use the theme's variables: `--ground`, `--ink`, `--soft`, `--line`, `--card`, `--bubble`, `--hot`, `--hot-ink` and `--red`. Use `--hot` to fill things and `--hot-ink` for coloured text, which stays readable in light mode. `--red` is for deleting. The last two are newer than ViFlare 0.5.0, so write `var(--hot-ink, var(--hot))`.

- One main action per screen, as a `go` button.
- Buttons at least 44 pixels tall.
- Use `input`, not `textarea`: walking pauses while an `input` has the cursor.
- Do not use `position: sticky`: some game browsers put it in the wrong place. For a bottom bar, use `margin-top: auto`.
- Keep animation light. Some players' pages are drawn without the graphics card.
- Say what happened when something fails.

## Icons

`viflare/icons/kit/` has ready-made ones. Set `icon = 'icons/kit/<name>.svg'`:

`bank` `bell` `calendar` `call` `camera` `car` `chat` `food` `fuel` `garage` `home` `job` `map` `medic` `music` `news` `police` `shop` `star` `tools`

For your own, put a square `icon.png` in `viflare/apps/<id>/` and set `icon = 'apps/<id>/icon.png'`. An emoji also works. To draw an SVG like the kit's, copy one and change the two colours and the path.

Keep that shape and your icon follows the player's icon pack (Mono, Outline, Glow) by itself: one `<rect>` background, then `<path>` lines with `stroke="#fff"` and `fill="none"`. Glow uses your first `stop-color`. PNGs, emoji and other drawings stay as you made them. A picture at `viflare/icons/<pack>/<id>.svg` wins over the automatic one.

## Keep players safe

- Your screen runs inside the phone's page and can do anything the player's phone can, including read their messages. Server owners should install only apps they trust.
- A player can send your events with any values. Check everything again on your server: who they are, what they own, how often they ask.
- Store your data in your own tables, named for your resource.

## Keeping your app working through updates

ViFlare updates replace only the files it ships. Your app's folder under `apps/`, your line in `Config.Apps` and your own themes stay.

- Give your app an id of its own, such as `yourname-garage`. An update that would overwrite your folder is refused.
- Put your styles under a class of your own (`.garage button`, not `button`), so they don't change the rest of the phone.
- Use the `phone` object, the exports and events in this guide, and the classes `card`, `row`, `grow`, `soft`, `go`, `quiet`, `face`, `compose` and `badge`. These are added to, not removed, while `api = 1`. Anything else in the phone may change.
- Don't edit ViFlare's own files: an update overwrites them.
