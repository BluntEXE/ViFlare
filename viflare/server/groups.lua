-- Group messages. A member sees only what was sent after they joined, and nothing from a number they blocked.
Groups = {}
local MEMBERS, MINE = 16, 20

-- `phone` is what main.lua lends: playerWith(number), nameFor(owner, number) and notify(src, note).
function Groups.handlers(phone)
    local function membership(number, id)
        if math.type(id) ~= 'integer' then return nil end
        for _, g in ipairs(Storage.myGroups(number)) do
            if g.id == id then return g end
        end
    end

    -- The others' screens, so an open one redraws.
    local function tell(id, except)
        for _, n in ipairs(Storage.members(id)) do
            local src = n ~= except and phone.playerWith(n)
            if src then TriggerClientEvent('viflare:event', src, 'messages', 'group', { id = id }) end
        end
    end

    local function add(id, by, number)
        if not Core.isNumber(number) or number == by or not Storage.identifierOf(number) then return false end
        if Storage.isBlocked(number, by) or #Storage.myGroups(number) >= MINE then return false end
        for _, n in ipairs(Storage.members(id)) do
            if n == number then return false end
        end
        Storage.addMember(id, number)
        return true
    end

    local h = {}

    function h.group_new(p, d)
        local name = Core.text(d.name, 32)
        if not name or type(d.numbers) ~= 'table' or #d.numbers >= MEMBERS then return { error = 'invalid' } end
        if #Storage.myGroups(p.number) >= MINE then return { error = 'too many' } end
        local id = Storage.addGroup(name, os.time())
        Storage.addMember(id, p.number)
        local added = 0
        for _, number in ipairs(d.numbers) do
            if add(id, p.number, number) then added = added + 1 end
        end
        if added == 0 then
            Storage.removeMember(id, p.number)
            Storage.deleteGroup(id)
            return { error = 'nobody' }
        end
        tell(id, p.number)
        return { id = id }
    end

    function h.group_open(p, d)
        local g = membership(p.number, d.id)
        if not g then return { error = 'not a member' } end
        local since = Airplane(p.number)
        if not since then Storage.groupSeen(g.id, p.number) end
        return { id = g.id, name = g.name, number = p.number, members = Storage.members(g.id),
                 muted = Storage.isMuted(p.number, '#' .. g.id),
                 contacts = Storage.contacts(p.number), messages = Groups.marks('g', Core.arrived(Storage.groupMessages(g.id, g.since, p.number), p.number, since)) }
    end

    function h.group_send(p, d)
        local g = membership(p.number, d.id)
        if not g then return { error = 'not a member' } end
        local body, photo = Core.message(d, function(id) return Config.Apps.photos and Storage.ownPhoto(p.number, id) end)
        if not body then return { error = photo } end
        if Airplane(p.number) then return { error = 'airplane' } end
        local message = Storage.saveGroupMessage(g.id, p.number, body, os.time())
        if photo then Storage.attach('g', message, photo) end
        for _, n in ipairs(Storage.members(g.id)) do
            local src = n ~= p.number and not Storage.isBlocked(n, p.number) and not Airplane(n) and phone.playerWith(n)
            if src then
                TriggerClientEvent('viflare:event', src, 'messages', 'group', { id = g.id })
                if not Storage.isMuted(n, '#' .. g.id) then
                    phone.notify(src, { app = 'messages', title = g.name, text = phone.nameFor(n, p.number) .. ': ' .. (body ~= '' and body or 'Photo') })
                end
            end
        end
        return {}
    end

    function h.group_add(p, d)
        local g = membership(p.number, d.id)
        if not g then return { error = 'not a member' } end
        if #Storage.members(g.id) >= MEMBERS then return { error = 'full' } end
        if not add(g.id, p.number, d.number) then return { error = 'not added' } end
        tell(g.id, p.number)
        return {}
    end

    function h.group_mute(p, d)
        local g = membership(p.number, d.id)
        if not g then return { error = 'not a member' } end
        Storage.setMuted(p.number, '#' .. g.id, d.on == true)
        return {}
    end

    function h.group_react(p, d)
        if not Groups.react('g', Groups.messages(p.number, d.id), p.number, d.message, d.mark) then return { error = 'invalid' } end
        tell(d.id, p.number)
        return {}
    end

    function h.group_leave(p, d)
        local g = membership(p.number, d.id)
        if not g then return { error = 'not a member' } end
        Storage.removeMember(g.id, p.number)
        Storage.setMuted(p.number, '#' .. g.id, false)
        if #Storage.members(g.id) == 0 then Storage.deleteGroup(g.id) else tell(g.id) end
        return {}
    end

    return h
end

local MARKS = { heart = true, up = true, down = true, ha = true, wow = true }

-- Puts on each message what people marked it with. `rows` are newest first.
function Groups.marks(kind, rows)
    if not rows[1] then return rows end
    local byId = {}
    for _, m in ipairs(rows) do byId[m.id] = m end
    for _, r in ipairs(Storage.reactions(kind, rows[#rows].id, rows[1].id)) do
        local m = byId[r.message_id]
        if m then
            m.marks = m.marks or {}
            m.marks[#m.marks + 1] = { number = r.number, mark = r.mark }
        end
    end
    return rows
end

-- One mark a person a message, on a message among `rows`. No mark takes it off.
function Groups.react(kind, rows, number, id, mark)
    if mark ~= nil and not MARKS[mark] then return false end
    for _, m in ipairs(rows or {}) do
        if m.id == id then
            Storage.react(kind, id, number, mark)
            return true
        end
    end
    return false
end

-- What a member can read in a group, or nil if they are not in it.
function Groups.messages(number, id)
    for _, g in ipairs(Storage.myGroups(number)) do
        if g.id == id then return Core.arrived(Storage.groupMessages(g.id, g.since, number), number, Airplane(number)) end
    end
end

-- ponytail: a few queries for each group, fine at twenty groups; join them in SQL if that limit goes up.
function Groups.threads(number)
    local out, muted, held = {}, Storage.muted(number), Airplane(number)
    for _, g in ipairs(Storage.myGroups(number)) do
        local last = Core.arrived(Storage.groupMessages(g.id, g.since, number), number, held)[1]
        out[#out + 1] = { id = g.id, name = g.name, body = last and last.body or '', photo = last and last.photo ~= nil or nil, at = last and last.created_at or g.created_at,
                          unread = held and 0 or Storage.groupUnread(g.id, g.seen, number),
                          muted = muted['#' .. g.id] }
    end
    return out
end

function Groups.unread(number)
    local n = 0
    for _, g in ipairs(Storage.myGroups(number)) do n = n + Storage.groupUnread(g.id, g.seen, number) end
    return n
end
