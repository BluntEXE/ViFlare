# Your first app

You will build a garage app. A player asks for help, mechanics see the request and take it, the player is told someone is coming, and nothing is lost when the server restarts. Along the way you meet everything an app is made of.

You need a ViFlare server you can restart, Python, and a text editor. There is no build step. It helps to have written a little Lua or JavaScript, but every file you change is given in full.

## How an app fits together

An app is three small files, and each runs in a different place.

| File | Runs | Its job |
|---|---|---|
| `phone/app.js` | inside the phone | Draws the screen and notices what the player presses |
| `client.lua` | on the player's game | Carries messages between the screen and the server |
| `server.lua` | on the server | Decides what is allowed, does the work, keeps the data |

One press travels like this:

```
app.js       phone.call('ask', { text })          the player pressed a button
client.lua   TriggerServerEvent(...)              passed on to the server
server.lua   checks it, saves it                  the only place that decides
server.lua   TriggerClientEvent(...)              the answer comes back
client.lua   exports.viflare:SendToApp(...)       handed to the phone
app.js       phone.on('state', ...)               the screen redraws
```

Keep this picture in mind. Nearly every app is this round trip with different words.

## 1. Make the starter app

From the ViFlare folder:

```
tools/newapp.py garage "Ace Garage"
```

You get `viflare-garage/`, a working app with one box and one button.

Install it:

1. Copy `viflare-garage/` into `resources`, and add `ensure viflare-garage` after `ensure viflare` in `server.cfg`.
2. Copy `viflare-garage/phone/app.js` to `viflare/apps/garage/app.js`. The phone loads screens from its own folder.
3. In `viflare/config.lua`, add `garage = true` to `Config.Apps`.
4. Restart the server.

Open the **App Store** on your phone, get **Ace Garage**, type something and press **Send**. Your words come back with your number. The whole round trip works, so from here you only change what travels along it.

## 2. The screen

The phone runs your function each time the app is opened. `root` is an empty box to fill, and `phone` is what you may use.

```js
viflare.app('garage', (root, phone) => {
  const title = phone.el('h1', 'Ace Garage');                 // a heading
  const text = phone.el('input');                             // a text box
  const ask = phone.el('button', 'Ask for help', () => {});   // a button, and what it does
  ask.className = 'go';                                       // the phone's main button style
  root.replaceChildren(title, text, ask);                     // put them on the screen
});
```

- `phone.el(tag, text, onClick)` makes anything on the screen. The text is shown as text, so a player cannot sneak code in through it.
- `root.replaceChildren(...)` draws the screen. To change what is shown, call it again with the new list.
- A class name borrows the phone's look, so your app follows the player's theme: `go` for the main button, `quiet` for a second one, `soft` for faint text, `row` for a list line and `grow` for the part of a row that stretches.

## 3. The client

Replace `viflare-garage/client.lua` with this:

```lua
-- Only these names may travel from the screen to the server.
local allowed = { load = true, ask = true, take = true, close = true }

local function handle(name, data)
    if not allowed[name] then return { error = 'unknown' } end
    data = type(data) == 'table' and data or {}
    TriggerServerEvent('viflare-garage:do', name, data.text or data.id)
    return { ok = true }      -- answer at once: never wait here
end

RegisterNetEvent('viflare-garage:state', function(state)
    exports.viflare:SendToApp('garage', 'state', state)
end)

-- The phone may start before or after you, so register now and again when it says it is ready.
local function register()
    pcall(function() exports.viflare:OnAppRequest('garage', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
```

It stays this small in most apps. It sends the request on, and hands the answer to the screen when it arrives.

## 4. The server

This is where the app really lives. Replace `viflare-garage/server.lua` with this:

```lua
local resource = GetCurrentResourceName()

local function register()
    exports.viflare:RegisterApp({ id = 'garage', name = 'Ace Garage', icon = 'icons/kit/garage.svg',
                                  description = 'Ask a mechanic for help', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

-- Saved data: read once at the start, written after every change.
local state = json.decode(LoadResourceFile(resource, 'state.json') or '{}') or {}
state.requests = state.requests or {}
state.next = state.next or 1
local function save() SaveResourceFile(resource, 'state.json', json.encode(state), -1) end

local function isMechanic(src) return IsPlayerAceAllowed(src, 'garage.work') end

local function find(key, value)
    for i, r in ipairs(state.requests) do
        if r[key] == value then return r, i end
    end
end

-- Send one player everything their screen should show.
local function show(src, problem)
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return end
    local open = {}
    if isMechanic(src) then
        for _, r in ipairs(state.requests) do
            if not r.mechanic then open[#open + 1] = { id = r.id, number = r.number, text = r.text } end
        end
    end
    TriggerClientEvent('viflare-garage:state', src,
        { mechanic = isMechanic(src), mine = find('number', number), open = open, error = problem })
end

local function tellMechanics(title, text)
    for _, id in ipairs(GetPlayers()) do
        local src = tonumber(id)
        if isMechanic(src) then
            if title then exports.viflare:Notify(src, { app = 'garage', title = title, text = text }) end
            show(src)
        end
    end
end

-- One function for each thing a player can do. Return a sentence to say what went wrong.
local actions = {}

function actions.load() end

function actions.ask(src, number, text)
    if type(text) ~= 'string' then return 'Write what is wrong' end
    text = text:gsub('%c', ' '):match('^%s*(.-)%s*$')
    if text == '' or #text > 100 then return 'Write what is wrong, in 100 letters or less' end
    if find('number', number) then return 'You have already asked' end
    state.requests[#state.requests + 1] = { id = state.next, number = number, text = text }
    state.next = state.next + 1
    save()
    tellMechanics('Garage: ' .. number, text)
end

function actions.take(src, number, id)
    if not isMechanic(src) then return 'Mechanics only' end
    local r = find('id', tonumber(id))
    if not r or r.mechanic then return 'Someone got there first' end
    r.mechanic = number
    save()
    local asker = exports.viflare:GetPlayerByNumber(r.number)
    if asker then
        exports.viflare:Notify(asker, { app = 'garage', title = 'Ace Garage', text = 'A mechanic is on the way' })
        show(asker)
    end
    tellMechanics()
end

function actions.close(src, number)
    local r, i = find('number', number)
    if not r then return end
    table.remove(state.requests, i)
    save()
    tellMechanics()
end

local last = {}
RegisterNetEvent('viflare-garage:do', function(name, value)
    local src = source
    local act = type(name) == 'string' and actions[name]
    local number = act and exports.viflare:GetPlayerNumber(src)
    if not number then return end
    if name ~= 'load' then
        if last[src] and os.time() - last[src] < 2 then return show(src, 'Wait a moment') end
        last[src] = os.time()
    end
    show(src, act(src, number, value))
end)
AddEventHandler('playerDropped', function() last[source] = nil end)
```

The ideas in it that you will use again:

**Never trust what arrives.** A player can send your event with any value they like, without touching your screen. So the server checks the type and length of the text, checks the permission again on `take` although only mechanics are shown the button, and limits how often anyone can act.

**Ask ViFlare who the player is.** `GetPlayerNumber(src)` gives the number of the player who really sent the event. Never accept a number from the screen for this.

**Keep the data on the server.** The screen is redrawn from what the server sends. It holds nothing that matters.

**Save after changing.** `state.json` sits in your resource's folder. A file like this is fine for a small list. For thousands of rows, use your server's database, in tables named after your resource.

**Reach other players.** `Notify` shows a pop-up, and only on phones that have installed your app. `GetPlayerByNumber` finds a player again, and returns nothing if they have left.

## 5. The finished screen

Replace `viflare/apps/garage/app.js` with this:

```js
viflare.app('garage', (root, phone) => {
  const { el } = phone;
  const text = el('input'); text.placeholder = 'What is wrong?'; text.maxLength = 100;

  const send = async (name, data) => {
    const r = await phone.call(name, data);
    if (r.error) phone.notice("The garage isn't answering");
  };
  const button = (label, style, onClick) => {
    const b = el('button', label, onClick);
    b.className = style;
    return b;
  };

  phone.on('state', (s) => {
    if (s.error) phone.notice(s.error);
    const screen = [el('h1', 'Ace Garage')];

    if (s.mine) {
      text.value = '';
      screen.push(
        el('p', s.mine.mechanic ? 'A mechanic is on the way' : 'Waiting for a mechanic'),
        button(s.mine.mechanic ? 'Done' : 'Cancel', 'quiet', () => send('close')),
      );
    } else {
      screen.push(text, button('Ask for help', 'go', () => send('ask', { text: text.value })));
    }

    if (s.mechanic) {
      // An empty list arrives from Lua as {} rather than [], so check before looping.
      const open = Array.isArray(s.open) ? s.open : [];
      screen.push(el('h2', 'Open requests'));
      if (!open.length) screen.push(el('p', 'Nothing waiting'));
      for (const r of open) {
        const what = el('span'); what.className = 'grow';
        what.append(el('span', r.text), el('span', r.number));
        const row = el('div'); row.className = 'row';
        row.append(what, button('Take', 'quiet', () => send('take', { id: r.id })));
        screen.push(row);
      }
    }
    root.replaceChildren(...screen);
  });

  send('load');
});
```

The shape to copy: **ask once when the app opens, then draw the whole screen from whatever the server sends.** Because every change arrives through `phone.on('state', ...)`, a mechanic's list updates while they look at it.

## 6. Try it

Give yourself the mechanic permission in `server.cfg`, then restart the server:

```
add_ace group.mechanic garage.work allow
add_principal identifier.license:<your license> group.mechanic
```

On your own you can play both parts: ask for help, then take your own request. Then check that it survives: ask again, restart the server, and open the app. Your request is still there.

## When something is wrong

| You see | Look at |
|---|---|
| The app is not in the App Store | `Config.Apps` in `config.lua`, and the server console for `app refused` |
| The app opens empty | Is `viflare-garage` started? Is `viflare/apps/garage/app.js` the new one? Restart `viflare` after changing it |
| "The garage isn't answering" | `client.lua`: the name must be in `allowed`, and the app id must match everywhere |
| A button does nothing | The server console. A Lua error there names the file and line |
| No open requests list | You do not have `garage.work` |

To find where a press gets lost, add `print(...)` in `server.lua` (server console) and, in `app.js`, `phone.notice(...)` to show a message on the phone itself. Then follow the round trip from the top of this page.

## Where next

[APPS.md](APPS.md) is the reference: icons, photos, text messages, working with a bank or job script, styling, and staying safe through updates. `examples/viflare-taxi` is another complete app. Made something? Add it to the [gallery](GALLERY.md).
