# ViFlare brand

![ViFlare](../brand/logo.svg)

## Logo

A phone outline with a gold flare at its corner.

| File in `brand/` | Use |
|---|---|
| `logo.svg` | Mark and name, on dark backgrounds |
| `icon.svg` | The mark alone |
| `icon-small.svg`, `icon-32.png` | Below about 48 px: heavier lines, no home bar |
| `icon-mono.svg`, `logo-mono.svg` | One colour: print, watermarks |
| `discord-512.png` | Server or profile icon |

- Keep clear space around the logo of at least the flare's width.
- Do not stretch, recolour, outline or add effects to it.
- On a light background, sit it on a navy panel.

## Colour

| Name | Hex | Use |
|---|---|---|
| Night | `#0d0f20` | Backgrounds |
| Card | `#161935` | Panels, the icon's square |
| Rose | `#e0486b` | Start of the gradient |
| Coral | `#ff7a4d` | Buttons and highlights |
| Gold | `#ffd27a` | The flare, and nothing else |
| Ink | `#f4f3fb` | Text |
| Soft | `#a9acc8` | Secondary text |

## Type

Bricolage Grotesque for headings, Figtree for text. Both ship in `viflare/html/fonts/`.

## App icons

For an app that sits well beside the built-in ones:

- One simple picture, centred, in white.
- Rounded 2 px lines on a 24 x 24 grid, no fill.
- Leave the background to the phone: it draws the tile. See `viflare/icons/kit/` for examples.

## Release images

```
python3 brand/build.py
python3 brand/build.py announce card.png "ViFlare 0.2" "First change" "Second change" --shot screenshot.png
```

Needs Python with `fontTools` and `brotli`, and `rsvg-convert`. A screenshot should be of the phone alone.
