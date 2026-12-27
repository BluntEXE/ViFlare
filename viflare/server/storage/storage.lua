-- Replace this folder to keep the phone's data somewhere else. Keep the function names and results.
local q = function(name, ...) return MySQL.query.await(SQL[name], { ... }) end
local one = function(name, ...) return MySQL.scalar.await(SQL[name], { ... }) end

Storage = {}

-- Messages are numbered here: not every platform's database keeps numbering them by itself.
local last, lastNote, lastPhoto = 0, 0, 0

function Storage.init()
    for _, s in ipairs(SQL_SCHEMA) do MySQL.query.await(s) end
    last = one('lastMessage') or 0
    lastNote = one('lastNote') or 0
    lastPhoto = one('lastPhoto') or 0
end

function Storage.numberOf(identifier) return one('numberOf', identifier) end
function Storage.identifierOf(number) return one('identifierOf', number) end
function Storage.createAccount(identifier, number) q('createAccount', identifier, number) end
function Storage.contacts(owner) return q('contacts', owner) end
function Storage.saveContact(owner, number, name) q('saveContact', owner, number, name) end
function Storage.deleteContact(owner, number) q('deleteContact', owner, number) end
function Storage.saveMessage(sender, recipient, body, at)
    last = last + 1
    local id = last -- taken before the database call, so two sends cannot share a number
    MySQL.insert.await(SQL.saveMessage, { id, sender, recipient, body, at })
    return id
end
function Storage.conversation(me, other) return q('conversation', me, other, other, me) end
function Storage.recent(me) return q('recent', me, me) end
function Storage.markSeen(me, other) q('markSeen', me, other) end
function Storage.unread(me) return one('unread', me) end
function Storage.deleteConversation(me, other) q('hideSent', me, other) q('hideReceived', me, other) end
function Storage.isBlocked(owner, number) return one('isBlocked', owner, number) ~= nil end
function Storage.setBlocked(owner, number, on) q(on and 'block' or 'unblock', owner, number) end
function Storage.notes(owner) return q('notes', owner) end
function Storage.addNote(owner, body, at)
    lastNote = lastNote + 1
    local id = lastNote
    q('addNote', id, owner, body, at)
    return id
end
function Storage.editNote(owner, id, body, at) q('editNote', body, at, id, owner) end
function Storage.deleteNote(owner, id) q('deleteNote', id, owner) end
function Storage.installed(identifier) return q('installed', identifier) end
function Storage.install(identifier, app) q('install', identifier, app) end
function Storage.uninstall(identifier, app) q('uninstall', identifier, app) end
function Storage.look(identifier)
    local look, prefs = q('look', identifier)[1], q('prefs', identifier)[1]
    if prefs then
        look = look or {}
        look.sound, look.corner, look.volume, look.swap = prefs.sound, prefs.corner, prefs.volume, prefs.swap
    end
    local home = one('home', identifier)
    if home then
        look = look or {}
        look.home = home
    end
    return look
end
function Storage.saveLook(identifier, l)
    q('saveLook', identifier, l.mode, l.theme, l.wallpaper, l.icons, l.carrier, l.frost and 1 or 0, l.dnd and 1 or 0, l.layout)
    q('saveHome', identifier, l.home or '')
    q('savePrefs', identifier, l.sound, l.corner, l.volume, l.swap and 1 or 0)
end

function Storage.photos(owner) return q('photos', owner) end
function Storage.photo(owner, id) return one('photo', owner, id) end
function Storage.addPhoto(owner, data, thumb, at)
    lastPhoto = lastPhoto + 1
    local id = lastPhoto
    q('addPhoto', id, owner, at, data, thumb)
    return id
end
function Storage.deletePhoto(owner, id) q('deletePhoto', owner, id) end
