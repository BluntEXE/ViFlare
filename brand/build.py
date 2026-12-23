#!/usr/bin/env python3
"""Draws every ViFlare brand image. Needs fontTools, brotli and rsvg-convert.

  python3 brand/build.py
  python3 brand/build.py announce out.png "Title" "First line" "Second line" [--shot screenshot.png]
"""
import base64, subprocess, sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FONTS = ROOT / 'viflare/html/fonts'
NIGHT, CARD, ROSE, CORAL, GOLD, INK, SOFT = '#0d0f20', '#161935', '#e0486b', '#ff7a4d', '#ffd27a', '#f4f3fb', '#a9acc8'
HEAD = TTFont(FONTS / 'bricolage-grotesque-latin-600-normal.woff2')
BODY = TTFont(FONTS / 'figtree-latin-400-normal.woff2')


def text(words, size, x, y, fill, font=HEAD):
    """Words as paths, so no image depends on a font being installed. Returns (svg, width)."""
    glyphs, cmap, scale = font.getGlyphSet(), font.getBestCmap(), size / font['head'].unitsPerEm
    at, out = 0, []
    for ch in words:
        name = cmap.get(ord(ch), '.notdef')
        pen = SVGPathPen(glyphs)
        glyphs[name].draw(pen)
        out.append(f'<path transform="translate({at} 0)" d="{pen.getCommands()}"/>')
        at += glyphs[name].width
    return f'<g fill="{fill}" transform="translate({x} {y}) scale({scale} {-scale})">{"".join(out)}</g>', at * scale


def flare(x, y, r, fill):
    a, b = r * .13, r * .34
    return (f'<path fill="{fill}" d="M{x} {y-r}C{x+a} {y-b} {x+b} {y-a} {x+r} {y}C{x+b} {y+a} {x+a} {y+b} {x} {y+r}'
            f'C{x-a} {y+b} {x-b} {y+a} {x-r} {y}C{x-b} {y-a} {x-a} {y-b} {x} {y-r}Z"/>')


def mark(small=False, mono=None):
    """The phone and flare on a 200x200 square. `small` is heavier, for tiny sizes."""
    stroke, r = (22, 46) if small else (14, 36)
    line = mono or 'url(#g)'
    home = '' if small else f'<path d="M82 152h24" stroke="{mono or CORAL}" stroke-width="9" stroke-linecap="round"/>'
    return (f'<defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="{ROSE}"/>'
            f'<stop offset=".55" stop-color="{CORAL}"/><stop offset="1" stop-color="{GOLD}"/></linearGradient>'
            f'<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><rect width="200" height="200" fill="#fff"/>'
            f'<circle cx="136" cy="46" r="{r}" fill="#000"/></mask></defs>'
            f'<g mask="url(#m)"><rect x="54" y="30" width="80" height="142" rx="24" fill="none" stroke="{line}" stroke-width="{stroke}"/></g>'
            f'{home}{flare(136, 46, r - 4 if small else 30, mono or GOLD)}')


def svg(width, height, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">{body}</svg>\n'


def icon(small=False):
    return svg(200, 200, f'<rect width="200" height="200" rx="46" fill="{CARD}"/>{mark(small)}')


def lockup(x, y, height, ink=INK, mono=None):
    """Mark and name, `height` tall. Returns (svg, width)."""
    k = height / 200
    name, width = text('ViFlare', 118, 196, 142, ink)
    return f'<g transform="translate({x} {y}) scale({k})">{mark(mono=mono)}{name}</g>', (196 + width + 12) * k


def backdrop(width, height, stars=True):
    return (f'<defs><radialGradient id="sky" cx=".82" cy="1.1" r="1"><stop offset="0" stop-color="{ROSE}" stop-opacity=".55"/>'
            f'<stop offset="1" stop-color="{ROSE}" stop-opacity="0"/></radialGradient></defs>'
            f'<rect width="{width}" height="{height}" fill="{NIGHT}"/><rect width="{width}" height="{height}" fill="url(#sky)"/>'
            + (flare(width * .9, height * .2, height * .07, GOLD) + flare(width * .84, height * .38, height * .025, GOLD) if stars else ''))


def hero(width, height):
    _, w = lockup(0, 0, 200)
    logo, _ = lockup((width - w) / 2, height / 2 - 130, 200)
    line = 'A phone for your game server. Add your own apps.'
    _, lw = text(line, 30, 0, 0, SOFT, BODY)
    under, _ = text(line, 30, (width - lw) / 2, height / 2 + 112, SOFT, BODY)
    return svg(width, height, backdrop(width, height) + logo + under)


def announce(title, lines, shot=None):
    logo, _ = lockup(72, 56, 90)
    body = [backdrop(1920, 1080, stars=shot is None), logo, text(title, 96, 90, 330, INK)[0]]
    for i, words in enumerate(lines):
        y = 450 + i * 76
        body.append(flare(104, y - 13, 15, GOLD) + text(words, 42, 140, y, INK, BODY)[0])
    if shot:
        raw = Path(shot).read_bytes()
        w, h = int.from_bytes(raw[16:20], 'big'), int.from_bytes(raw[20:24], 'big')   # a PNG states its size here
        wide = 900 * w / h
        x = 1800 - wide
        body.append(f'<clipPath id="s"><rect x="{x}" y="90" width="{wide}" height="900" rx="{wide * .15}"/></clipPath>'
                    f'<image clip-path="url(#s)" x="{x}" y="90" width="{wide}" height="900" href="data:image/png;base64,{base64.b64encode(raw).decode()}"/>')
    return svg(1920, 1080, ''.join(body))


def png(source, out, width):
    subprocess.run(['rsvg-convert', '-w', str(width), '-o', str(out)], input=source.encode(), check=True)


def build():
    logo, w = lockup(0, 0, 200)
    mono, mw = lockup(0, 0, 200, ink=INK, mono=INK)
    files = {
        HERE / 'icon.svg': icon(), HERE / 'icon-small.svg': icon(small=True),
        HERE / 'icon-mono.svg': svg(200, 200, mark(mono=INK)),
        HERE / 'logo.svg': svg(round(w), 200, logo), HERE / 'logo-mono.svg': svg(round(mw), 200, mono),
        ROOT / 'viflare/brand/logo.svg': svg(round(w), 200, logo),
        ROOT / 'viflare/brand/mark.svg': svg(200, 200, mark()),
        ROOT / 'viflare/wallpapers/flare.svg': wallpaper(),
    }
    for path, source in files.items():
        path.parent.mkdir(exist_ok=True)
        path.write_text(source)
    png(icon(), HERE / 'discord-512.png', 512)
    png(icon(small=True), HERE / 'icon-32.png', 32)
    png(hero(1280, 400), HERE / 'banner.png', 1280)
    png(hero(1280, 640), HERE / 'social.png', 1280)


def wallpaper():
    rings = ''.join(f'<circle cx="290" cy="470" r="{r}" fill="none" stroke="{CORAL}" stroke-width="2" opacity="{o}"/>'
                    for r, o in ((90, .4), (160, .26), (240, .16), (330, .09)))
    return svg(390, 844, f'<defs><radialGradient id="glow" cx=".74" cy=".56" r=".6"><stop offset="0" stop-color="{ROSE}" stop-opacity=".8"/>'
               f'<stop offset="1" stop-color="{ROSE}" stop-opacity="0"/></radialGradient></defs>'
               f'<rect width="390" height="844" fill="{NIGHT}"/><rect width="390" height="844" fill="url(#glow)"/>'
               f'{rings}{flare(290, 470, 62, GOLD)}{flare(92, 300, 12, GOLD)}{flare(318, 190, 7, GOLD)}')


if __name__ == '__main__':
    args = sys.argv[1:]
    if args[:1] == ['announce']:
        shot = None
        if '--shot' in args:
            i = args.index('--shot')
            shot = args[i + 1]
            del args[i:i + 2]
        if len(args) < 3:
            sys.exit(__doc__)
        png(announce(args[2], args[3:], shot), args[1], 1920)
    else:
        build()
