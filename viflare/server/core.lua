Core = {}

function Core.text(s, max)
    if type(s) ~= 'string' or #s > max * 4 then return nil end
    s = s:match('^%s*(.-)%s*$')
    local len = utf8.len(s)
    if not len or len == 0 or len > max then return nil end
    return s
end

-- A message is words, a photo, or both. `own` looks up one of the sender's photos.
-- Returns the words and the photo, or nil and the reason.
function Core.message(d, own)
    local body = Core.text(d.body, 500)
    if d.photo == nil then
        if not body then return nil, 'invalid' end
        return body
    end
    local photo = math.type(d.photo) == 'integer' and own(d.photo)
    if not photo then return nil, 'no photo' end
    -- Words too long are refused, not dropped.
    if not body and type(d.body) == 'string' and d.body:match('%S') then return nil, 'invalid' end
    return body or '', photo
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

-- In airplane mode, what others sent since it was switched on has not arrived yet.
function Core.arrived(rows, me, since)
    if not since or since == 0 then return rows end
    local out = {}
    for _, m in ipairs(rows) do
        if m.sender == me or m.created_at < since then out[#out + 1] = m end
    end
    return out
end

function Core.threads(rows, me)
    local out, byNumber = {}, {}
    for _, m in ipairs(rows) do
        local other = m.sender == me and m.recipient or m.sender
        local t = byNumber[other]
        if not t then
            t = { number = other, body = m.body, at = m.created_at, unread = 0, photo = m.photo ~= nil or nil }
            byNumber[other] = t
            out[#out + 1] = t
        end
        if m.recipient == me and m.seen == 0 then t.unread = t.unread + 1 end
    end
    return out
end
-- Mistakes in the owner's config.lua, in words. `exists` tells whether a file is in the resource.
function Core.checkConfig(c, exists)
    local out = {}
    local function say(...) out[#out + 1] = string.format(...) end
    local files = {
        Themes = function(e) return e.id ~= 'default' and 'themes/' .. e.id .. '.css' end,
        Cases = function(e) return e.id ~= 'none' and 'themes/case-' .. e.id .. '.css' end,
        Wallpapers = function(e)
            if not e.file then say('Wallpapers: "%s" has no file', e.id) end
            return e.file and 'wallpapers/' .. e.file
        end,
        Sounds = function(e) return e.file and 'sounds/' .. e.file end,
    }
    for _, name in ipairs({ 'Themes', 'Wallpapers', 'Cases', 'Sounds', 'Carriers', 'IconPacks' }) do
        local list, seen = c[name], {}
        if list and #list == 0 then say('%s is empty: give it at least one entry', name) end
        for i, e in ipairs(list or {}) do
            if type(e.id) ~= 'string' then say('%s: entry %d has no id', name, i)
            elseif seen[e.id] then say('%s: "%s" is listed twice', name, e.id)
            else
                seen[e.id] = true
                local file = files[name] and files[name](e)
                if file and not exists(file) then say('%s: %s is missing', name, file) end
            end
        end
    end
    if c.NumberPrefix and not tostring(c.NumberPrefix):match('^%d%d%d$') then say('NumberPrefix must be three digits') end
    for name, id in pairs(c.PhotoPings or {}) do
        if type(id) ~= 'string' or not id:match('^%d+$') then say('PhotoPings: "%s" needs a Discord role id, digits in quotes', name) end
    end
    for id, on in pairs(c.Preinstalled or {}) do
        if type(id) == 'number' then say('Preinstalled: write %s = true, a bare name does nothing', tostring(on))
        elseif on and not (c.Apps or {})[id] then say('Preinstalled: "%s" is not true in Apps, so nobody gets it', id) end
    end
    local corners = { ['top-left'] = true, top = true, ['top-right'] = true, ['bottom-left'] = true, ['bottom-right'] = true }
    if c.Notifications and not corners[c.Notifications] then say('Notifications: "%s" is not one of the five places', c.Notifications) end
    return out
end
-- What one player may pick: a case with a permission needs it. The rest is for everyone.
function Core.offered(choices, allowed)
    local out, cases = {}, {}
    for k, v in pairs(choices) do out[k] = v end
    for _, c in ipairs(choices.cases) do
        if not c.permission or allowed(c.permission) then cases[#cases + 1] = c end
    end
    out.cases = #cases > 0 and cases or { { id = 'none', name = 'None' } }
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
    -- The player's own photo. Whose it is gets checked when the page asks for the picture.
    local paper = wanted.wallpaper
    local own = type(paper) == 'string' and #paper <= 16 and paper:match('^photo:%d+$')
    -- Empty: calls ring with the pop-up sound.
    local ringtone = ''
    for _, c in ipairs(choices.sounds) do
        if c.id == wanted.ringtone then ringtone = c.id end
    end
    return {
        ringtone = ringtone,
        mode = wanted.mode == 'light' and 'light' or 'dark',
        theme = pick(choices.themes, wanted.theme),
        wallpaper = own or pick(choices.wallpapers, wanted.wallpaper),
        icons = pick(choices.icons, wanted.icons),
        carrier = pick(choices.carriers, wanted.carrier),
        sound = pick(choices.sounds, wanted.sound),
        case = pick(choices.cases or { { id = 'none' } }, wanted.case),
        -- Where this player's pop-ups appear. Empty: where the owner's config.lua puts them.
        corner = ({ ['top-left'] = true, top = true, ['top-right'] = true, ['bottom-left'] = true, ['bottom-right'] = true })[wanted.corner]
            and wanted.corner or '',
        -- How loud the pop-up sound is, set with the volume buttons.
        volume = (math.type(wanted.volume) == 'integer' and wanted.volume >= 0 and wanted.volume <= 100) and wanted.volume or 100,
        -- Side buttons mirrored: volume on the right, lock on the left.
        swap = wanted.swap == true or wanted.swap == 1,
        frost = wanted.frost == true or wanted.frost == 1,
        dnd = wanted.dnd == true or wanted.dnd == 1,
        -- Kept apart from the rest of the look, in viflare_switches.
        airplane = wanted.airplane == true,
        hideid = wanted.hideid == true,
        online = wanted.online == true,
        -- Apps whose notifications are switched off ("pulse") or silent ("~pulse").
        muted = type(wanted.muted) == 'string' and #wanted.muted <= 1000 and wanted.muted:match('^[%w_,~-]*$') and wanted.muted or '',
        -- The home screen as the player arranged it, read and checked by the page. Empty: the owner's.
        home = type(wanted.home) == 'string' and #wanted.home <= 4000 and wanted.home or '',
        -- Where the player put the phone and its small view: "x,y,x,y,locked,locked". Empty: as shipped.
        layout = type(wanted.layout) == 'string' and #wanted.layout <= 40
            and wanted.layout:match('^%-?%d+,%-?%d+,%-?%d+,%-?%d+,[01],[01]$') or '',
    }
end
