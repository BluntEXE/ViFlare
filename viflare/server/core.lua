Core = {}

function Core.text(s, max)
    if type(s) ~= 'string' or #s > max * 4 then return nil end
    s = s:match('^%s*(.-)%s*$')
    local len = utf8.len(s)
    if not len or len == 0 or len > max then return nil end
    return s
end

function Core.isNumber(s)
    return type(s) == 'string' and s:match('^%d%d%d%-%d%d%d%d$') ~= nil
end

-- A script's name as a sender, such as "Bank": never something that reads as a player's number.
function Core.isService(s)
    return Core.text(s, 24) == s and s ~= nil and not Core.isNumber(s)
end

function Core.limiter(count, seconds)
    local seen = {}
    return function(key, now)
        local e = seen[key]
        if not e or now - e.from >= seconds then
            seen[key] = { from = now, n = 1 }
            return true
        end
        e.n = e.n + 1
        return e.n <= count
    end
end

function Core.newNumber(prefix, taken, random)
    for _ = 1, 100 do
        local n = ('%s-%04d'):format(prefix, random(0, 9999))
        if not taken(n) then return n end
    end
    error('viflare: no free number with prefix ' .. prefix)
end

local function path(p)
    return type(p) == 'string' and p ~= '' and not p:find('..', 1, true) and not p:find(':', 1, true)
end

function Core.registry()
    local apps, order = {}, {}
    local r = {}

    function r.register(def, resource)
        if type(def) ~= 'table' then return false, 'not a table' end
        if def.api ~= 1 then return false, 'unsupported api version' end
        if type(def.id) ~= 'string' or not def.id:match('^[%w_-]+$') then return false, 'bad id' end
        if not Core.text(def.name, 24) then return false, 'bad name' end
        if not path(def.icon) then return false, 'bad icon' end
        if def.description ~= nil and not Core.text(def.description, 80) then return false, 'bad description' end
        local old = apps[def.id]
        if old and old.resource ~= resource then return false, 'id already used by ' .. old.resource end
        if not old then order[#order + 1] = def.id end
        apps[def.id] = { id = def.id, name = def.name, icon = def.icon, description = def.description or '',
                         permission = def.permission, resource = resource }
        return true
    end

    function r.remove(resource)
        for i = #order, 1, -1 do
            if apps[order[i]].resource == resource then
                apps[order[i]] = nil
                table.remove(order, i)
            end
        end
    end

    function r.get(id) return apps[id] end

    function r.list(enabled, allowed)
        local out = {}
        for _, id in ipairs(order) do
            local a = apps[id]
            if enabled[id] and (not a.permission or allowed(a.permission)) then out[#out + 1] = a end
        end
        return out
    end

    return r
end

function Core.threads(rows, me)
    local out, byNumber = {}, {}
    for _, m in ipairs(rows) do
        local other = m.sender == me and m.recipient or m.sender
        local t = byNumber[other]
        if not t then
            t = { number = other, body = m.body, at = m.created_at, unread = 0 }
            byNumber[other] = t
            out[#out + 1] = t
        end
        if m.recipient == me and m.seen == 0 then t.unread = t.unread + 1 end
    end
    return out
end
-- A player's saved or requested look, held to what the owner offers.
function Core.look(wanted, choices)
    wanted = wanted or {}
    local function pick(list, id)
        for _, c in ipairs(list) do
            if c.id == id then return id end
        end
        return list[1].id
    end
    return {
        mode = wanted.mode == 'light' and 'light' or 'dark',
        theme = pick(choices.themes, wanted.theme),
        wallpaper = pick(choices.wallpapers, wanted.wallpaper),
        icons = pick(choices.icons, wanted.icons),
        carrier = pick(choices.carriers, wanted.carrier),
        sound = pick(choices.sounds, wanted.sound),
        -- Where this player's pop-ups appear. Empty: where the owner's config.lua puts them.
        corner = ({ ['top-left'] = true, top = true, ['top-right'] = true, ['bottom-left'] = true, ['bottom-right'] = true })[wanted.corner]
            and wanted.corner or '',
        -- How loud the pop-up sound is, set with the volume buttons.
        volume = (math.type(wanted.volume) == 'integer' and wanted.volume >= 0 and wanted.volume <= 100) and wanted.volume or 100,
        -- Side buttons mirrored: volume on the right, lock on the left.
        swap = wanted.swap == true or wanted.swap == 1,
        frost = wanted.frost == true or wanted.frost == 1,
        dnd = wanted.dnd == true or wanted.dnd == 1,
        -- The home screen as the player arranged it, read and checked by the page. Empty: the owner's.
        home = type(wanted.home) == 'string' and #wanted.home <= 4000 and wanted.home or '',
        -- Where the player put the phone and its small view: "x,y,x,y,locked,locked". Empty: as shipped.
        layout = type(wanted.layout) == 'string' and #wanted.layout <= 40
            and wanted.layout:match('^%-?%d+,%-?%d+,%-?%d+,%-?%d+,[01],[01]$') or '',
    }
end
