# Making ViFlare yours

Carriers, themes, wallpapers and icon packs need no code changes: add a file where one is needed, add a line to `viflare/config.lua`, then restart the resource. Players pick them in Settings. The first entry in each list is the default.

To add apps, see [APPS.md](APPS.md).

## Carriers

The network name at the top of the screen. Add a line, with no files:

```lua
Carriers = {
    { id = 'flare', name = 'FlareCell' },
    { id = 'vice', name = 'ViceTel' },
},
```

Keep names to about 9 characters; longer ones are cut off in the top bar. Make up your own rather than using real brands.

## Themes

A theme is a stylesheet laid over the phone's own.

1. Create `viflare/themes/<id>.css`.
2. Add `{ id = '<id>', name = 'Shown name' }` to `Themes`.

Changing the colours is usually enough:

```css
:root { --ground: #101418; --ink: #f2f5f7; --soft: #9aa7b1; --line: #26303a; --card: #18202a; --bubble: #223041; --hot: #4fd1ff; }
:root[data-mode=light] { --ground: #f4f7f9; --ink: #101418; --soft: #51606c; --line: #d8e0e6; --card: #fff; --bubble: #e4ebf0; }
```

| Variable | Colours |
|---|---|
| `--ground` | App background |
| `--ink`, `--soft` | Text, quieter text |
| `--line` | Dividers |
| `--card` | Panels and inputs |
| `--bubble` | Received messages |
| `--hot` | Buttons, your messages, switches |

A theme can restyle anything else, such as `#dock`, `#clock` or `.icon.messages`. See `themes/neon.css`. Avoid `position: sticky`, and use blur sparingly: some game browsers draw without the graphics card and may not show it.

## Wallpapers

1. Put a portrait image in `viflare/wallpapers/`, about 372 by 826 pixels (SVG, PNG or JPG).
2. Add `{ id = 'docks', name = 'Docks', file = 'docks.png' }` to `Wallpapers`.

Settings shows it as a thumbnail. The same picture is used on the small lock screen. Keep the top third calm so the clock can be read.

## Icon packs

1. Create `viflare/icons/<pack id>/`.
2. Add one square image per app, named for the app's id: `messages.png`, `contacts.png`, `store.png`, `settings.png`, `taxi.png`.
3. Add `{ id = '<pack id>', name = 'Shown name' }` to `IconPacks`. PNG is assumed; for SVG add `ext = 'svg'`.

A pack does not need every app. A missing picture falls back to the usual icon.

## Other settings

| Setting | What it does | As shipped |
|---|---|---|
| `Key` | One press opens or minimises; two quick presses close. Players who have played before may keep their old key | `'UP'` |
| `StartMinimised` | Show the small lock screen as soon as a player joins | `true` |
| `BlockGamePhone` | Keep the game's own phone from opening | `true` |
| `Notifications` | Where pop-ups appear while the phone is put away: `'top-left'`, `'top'`, `'top-right'`, `'bottom-left'` or `'bottom-right'` | `'top-right'` |
| `NumberPrefix` | Start of new phone numbers. Existing numbers do not change | `'555'` |
| `Apps` | Only apps set `true` here are shown | built-ins and `taxi` |
| `Preinstalled` | Add-on apps everyone has; the rest come from the App Store | none |
| `Rate` | Requests each player may make: `count` in `seconds` | 20 in 5 |
| `WalkWhileOpen` | Walk with the phone open | `true` |

## Before you add someone else's files

An app runs code on your server and inside the phone, so install only ones you trust. Use only art you have the right to use.
