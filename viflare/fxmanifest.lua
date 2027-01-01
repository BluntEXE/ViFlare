fx_version 'cerulean'
game 'gta5'
lua54 'yes'
name 'viflare'
description 'ViFlare: a base phone for FiveM-style servers'
version '0.6.0'

dependency 'oxmysql'

shared_script 'config.lua'
server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/core.lua',
    'server/storage/sql.lua',
    'server/storage/storage.lua',
    'server/update.lua', 'server/photos.lua', 'server/groups.lua', 'server/extras.lua',
    'server/main.lua',
}
client_scripts { 'client/parts.lua', 'client/camera.lua', 'client/voice.lua', 'client/main.lua' }

ui_page 'html/index.html'
files {
    'html/*.html', 'html/*.js', 'html/*.css', 'html/fonts/*.woff2',
    'apps/*/*.js', 'apps/*/*.png',
    'themes/*.css', 'wallpapers/*', 'icons/*/*', 'sounds/*', 'brand/*',
}
