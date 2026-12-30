#!/usr/bin/env python3
"""Starts a new app from examples/viflare-myapp: tools/newapp.py garage "Ace Garage"

Makes viflare-garage/ in the folder you run it from.
"""
import pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
template = root / 'examples' / 'viflare-myapp'
if len(sys.argv) != 3:
    sys.exit('usage: newapp.py <id> "<Name>"')
app, name = sys.argv[1], sys.argv[2]

main = (root / 'viflare' / 'server' / 'main.lua').read_text()
builtin = re.findall(r'(\w+) = true', re.search(r'local builtin = \{(.*?)\}', main).group(1))
classes = re.findall(r'\.([a-z][a-z0-9]*)', (root / 'viflare' / 'html' / 'phone.css').read_text())
lua_words = 'and break do else elseif end false for function goto if in local nil not or repeat return then true until while'.split()

# The id is a Lua key in config.lua, a folder name and a CSS class on the app's icon.
if not re.fullmatch(r'[a-z][a-z0-9]{1,23}', app):
    sys.exit('id: 2 to 24 small letters and digits, starting with a letter')
if app in builtin or app in classes or app in lua_words or app == 'myapp':
    sys.exit(f'id: "{app}" is already used by the phone or by Lua, pick another, such as yourname{app}')
if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9 ]{0,23}', name):
    sys.exit('name: up to 24 letters, digits and spaces (change it in server.lua afterwards for anything else)')
out = pathlib.Path(f'viflare-{app}')
if out.exists():
    sys.exit(f'{out} is already there')

for source in sorted(p for p in template.rglob('*') if p.is_file()):
    target = out / source.relative_to(template)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(source.read_text().replace('myapp', app).replace('My App', name))

print(f"""Made {out}/. To install it:
  1. Copy {out}/ into resources and start it after viflare.
  2. Copy {out}/phone/app.js to viflare/apps/{app}/app.js
  3. In viflare/config.lua, add {app} = true to Config.Apps
  4. Restart viflare. Players get {name} from the App Store.""")
