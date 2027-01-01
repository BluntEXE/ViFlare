-- Replace this folder to keep the phone's data somewhere else. Keep the function names and results.
local q = function(name, ...) return MySQL.query.await(SQL[name], { ... }) end
local one = function(name, ...) return MySQL.scalar.await(SQL[name], { ... }) end

Storage = {}

-- Messages are numbered here: not every platform's database keeps numbering them by itself.
local last, lastNote, lastPhoto, lastCall = 0, 0, 0, 0
local lastGroup, lastGroupMessage = 0, 0

function Storage.init()
    for _, s in ipairs(SQL_SCHEMA) do MySQL.query.await(s) end
    last = one('lastMessage') or 0
    lastNote = one('lastNote') or 0
    lastPhoto = one('lastPhoto') or 0
    lastCall = one('lastCall') or 0
    lastGroup = one('lastGroup') or 0
    lastGroupMessage = one('lastGroupMessage') or 0
end

function Storage.numberOf(identifier) return one('numberOf', identifier) end
function Storage.identifierOf(number) return one('identifierOf', number) end
function Storage.createAccount(identifier, number) q('createAccount', identifier, number) end
function Storage.contacts(owner) return q('contacts', owner) end
function Storage.saveContact(owner, number, name) q('saveContact', owner, number, name) end
function Storage.deleteContact(owner, number) q('deleteContact', owner, number) q('unfavourite', owner, number) q('deleteFace', owner, number) end
function Storage.faces(owner) return q('faces', owner) end
function Storage.setFace(owner, number, photo)
    if photo then q('saveFace', owner, number, photo) else q('deleteFace', owner, number) end
end
function Storage.setFavourite(owner, number, on) q(on and 'favourite' or 'unfavourite', owner, number) end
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
function Storage.switches(identifier)
    local r = q('switches', identifier)[1]
    return { airplane = r and tonumber(r.airplane) or 0, hideid = r and tonumber(r.hide_id) == 1 or false,
             online = r and tonumber(r.show_online) == 1 or false }
end
function Storage.saveSwitches(identifier, s) q('saveSwitches', identifier, s.airplane, s.hideid and 1 or 0, s.online and 1 or 0) end
function Storage.reactions(kind, from, to) return q('reactions', kind, from, to) end
function Storage.react(kind, message, number, mark)
    if mark then q('react', kind, message, number, mark) else q('unreact', kind, message, number) end
end
function Storage.muted(owner)
    local out = {}
    for _, r in ipairs(q('muted', owner)) do out[r.thread] = true end
    return out
end
function Storage.isMuted(owner, thread) return one('isMuted', owner, thread) ~= nil end
function Storage.setMuted(owner, thread, on) q(on and 'mute' or 'unmute', owner, thread) end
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
    local ringtone = one('ringtone', identifier)
    if ringtone then
        look = look or {}
        look.ringtone = ringtone
    end
    local muted = one('muted', identifier)
    if muted then
        look = look or {}
        look.muted = muted
    end
    local case = one('case', identifier)
    if case then
        look = look or {}
        look.case = case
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
    q('saveCase', identifier, l.case or 'none')
    q('saveRingtone', identifier, l.ringtone or '')
    q('saveMuted', identifier, l.muted or '')
    q('savePrefs', identifier, l.sound, l.corner, l.volume, l.swap and 1 or 0)
end


function Storage.ownPhoto(owner, id) return q('ownPhoto', owner, id)[1] end
function Storage.attach(kind, message, photo) q('attach', kind, message, photo.data, photo.thumb) end
function Storage.attachment(kind, message) return q('attachment', kind, message)[1] end
function Storage.photos(owner) return q('photos', owner) end
function Storage.photo(owner, id) return one('photo', owner, id) end
function Storage.addPhoto(owner, data, thumb, at)
    lastPhoto = lastPhoto + 1
    local id = lastPhoto
    q('addPhoto', id, owner, at, data, thumb)
    return id
end
-- A later photo can be given this one's number, so faces wearing it are taken off too.
function Storage.deletePhoto(owner, id) q('deletePhoto', owner, id) q('dropFaces', owner, id) end

function Storage.callLog(owner) return q('callLog', owner) end
function Storage.logCall(owner, number, incoming, answered, at)
    lastCall = lastCall + 1
    q('addCall', lastCall, owner, number, incoming and 1 or 0, answered and 1 or 0, at)
end
function Storage.clearCalls(owner) q('clearCalls', owner) end

function Storage.extras() return q('extras') end
function Storage.saveExtra(name, answer, price) q('saveExtra', name, answer, price) end
function Storage.news(identifier, version) return one('news', identifier, version) end
function Storage.saveNews(identifier, version, looked) q('saveNews', identifier, version, looked) end
function Storage.owned(number) return q('owned', number) end
function Storage.own(number, kind, item) q('own', number, kind, item) end

function Storage.addGroup(name, at)
    lastGroup = lastGroup + 1
    local id = lastGroup
    q('addGroup', id, name, at)
    return id
end
function Storage.deleteGroup(id) q('dropGroupReactions', id) q('dropGroupAttachments', id) q('deleteGroupMessages', id) q('deleteGroup', id) end
function Storage.addMember(id, number) q('addMember', id, number, lastGroupMessage, lastGroupMessage) end
function Storage.removeMember(id, number) q('removeMember', id, number) end
function Storage.members(id)
    local out = {}
    for _, r in ipairs(q('members', id)) do out[#out + 1] = r.number end
    return out
end
function Storage.myGroups(number) return q('myGroups', number) end
function Storage.saveGroupMessage(id, sender, body, at)
    lastGroupMessage = lastGroupMessage + 1
    local message = lastGroupMessage -- taken before the database call, so a photo goes to the right one
    q('saveGroupMessage', message, id, sender, body, at)
    return message
end
function Storage.groupMessages(id, since, reader) return q('groupMessages', id, since, reader) end
function Storage.groupUnread(id, seen, reader) return one('groupUnread', id, seen, reader, reader) end
function Storage.groupSeen(id, number) q('groupSeen', lastGroupMessage, id, number) end
