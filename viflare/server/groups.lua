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
        Storage.groupSeen(g.id, p.number)
        return { id = g.id, name = g.name, number = p.number, members = Storage.members(g.id),
                 contacts = Storage.contacts(p.number), messages = Storage.groupMessages(g.id, g.since, p.number) }
    end

    function h.group_send(p, d)
        local g, body = membership(p.number, d.id), Core.text(d.body, 500)
        if not g then return { error = 'not a member' } end
        if not body then return { error = 'invalid' } end
        Storage.saveGroupMessage(g.id, p.number, body, os.time())
        for _, n in ipairs(Storage.members(g.id)) do
            local src = n ~= p.number and not Storage.isBlocked(n, p.number) and phone.playerWith(n)
            if src then
                TriggerClientEvent('viflare:event', src, 'messages', 'group', { id = g.id })
                phone.notify(src, { app = 'messages', title = g.name, text = phone.nameFor(n, p.number) .. ': ' .. body })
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

    function h.group_leave(p, d)
        local g = membership(p.number, d.id)
        if not g then return { error = 'not a member' } end
        Storage.removeMember(g.id, p.number)
        if #Storage.members(g.id) == 0 then Storage.deleteGroup(g.id) else tell(g.id) end
        return {}
    end

    return h
end

-- ponytail: a few queries for each group, fine at twenty groups; join them in SQL if that limit goes up.
function Groups.threads(number)
    local out = {}
    for _, g in ipairs(Storage.myGroups(number)) do
        local last = Storage.groupMessages(g.id, g.since, number)[1]
        out[#out + 1] = { id = g.id, name = g.name, body = last and last.body or '', at = last and last.created_at or g.created_at,
                          unread = Storage.groupUnread(g.id, g.seen, number) }
    end
    return out
end

function Groups.unread(number)
    local n = 0
    for _, g in ipairs(Storage.myGroups(number)) do n = n + Storage.groupUnread(g.id, g.seen, number) end
    return n
end
