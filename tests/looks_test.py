"""Checks docs/CONVENTIONS.md: themes, wallpapers, cases and their config.lua entries."""
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent / 'viflare'
config = (root / 'config.lua').read_text()


def entries(name):
    body = config.split(f'    {name} = {{\n', 1)[1].split('\n    },', 1)[0]
    rows = [dict(re.findall(r"(\w+) = '([^']*)'", line)) for line in body.split('\n')]
    rows = [r for r in rows if r]
    ids = [r['id'] for r in rows]
    assert len(ids) == len(set(ids)), f'{name}: an id is used twice'
    for r in rows:
        assert re.fullmatch(r'[a-z][a-z0-9-]*', r['id']), f'{name}: bad id {r["id"]}'
        assert 0 < len(r['name']) <= 14, f'{name}: name too long: {r["name"]}'
    return rows


def contrast(a, b):
    def light(c):
        v = [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        v = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
        return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
    hi, lo = sorted((light(a), light(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def listed(folder, suffix, names):
    there = {p.name for p in (root / folder).glob(f'*{suffix}')}
    assert there == names, f'{folder}: files and config.lua differ: {there ^ names}'


themes = [r['id'] for r in entries('Themes') if r['id'] != 'default']
assert not any(t.startswith('case-') for t in themes), 'theme ids must not start with case-'
for t in themes:
    css = (root / 'themes' / f'{t}.css').read_text()
    colours = dict(reversed(re.findall(r'--(hot|ground): (#[0-9a-fA-F]{6})', css)))  # first one wins
    assert {'hot', 'ground'} <= colours.keys(), f'{t}: needs --hot and --ground as #rrggbb'
    assert contrast(colours['hot'], '#1d0c05') >= 4.5, f'{t}: button text is hard to read on --hot'
    assert contrast(colours['ground'], '#f4f3fb') >= 7, f'{t}: text is hard to read on --ground'

walls = entries('Wallpapers')
listed('wallpapers', '', {r['file'] for r in walls})
for r in walls:
    file = root / 'wallpapers' / r['file']
    assert file.stat().st_size <= 200_000, f'{file.name}: over 200 KB'
    if file.suffix == '.svg':
        art = file.read_text()
        assert re.search(r'viewBox="0 0 (372 826|390 844)"', art), f'{file.name}: wrong shape'
        assert not re.search(r'href="(?!#)', art), f'{file.name}: links outside itself'

cases = [r['id'] for r in entries('Cases') if r['id'] != 'none']
listed('themes', '.css', {f'{t}.css' for t in themes} | {f'case-{c}.css' for c in cases})
for c in cases:
    css = (root / 'themes' / f'case-{c}.css').read_text()
    assert '--case:' in css and 'url(' not in css, f'{c}: set --case, without url()'
    unknown = set(re.findall(r'(--[\w-]+):', css)) - {'--case', '--case-edge', '--case-shadow', '--case-keys', '--case-key', '--case-mini-edge', '--case-mini-shadow'}
    assert not unknown, f'{c}: unknown setting {unknown}'

assert all(len(r['name']) <= 9 for r in entries('Carriers')), 'carrier names are cut off past 9 characters'
entries('Sounds'), entries('IconPacks')
# What the updater in version 0.3 accepts. A release with any other folder is refused as a whole.
known = {'apps', 'brand', 'client', 'html', 'icons', 'server', 'sounds', 'themes', 'wallpapers'}
extra = {p.name for p in root.iterdir() if p.is_dir()} - known
assert not extra, f'new folders would break updating: {extra}'

print(f'looks: {len(themes)} themes, {len(walls)} wallpapers, {len(cases)} cases follow the conventions')
