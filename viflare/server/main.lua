-- A config.lua from before calls has no line for them; updating never touches it.
-- The optional apps need no line either: each shows once its own resource is started.
for _, id in ipairs({ 'calls', 'camera', 'photos', 'shop', 'ads', 'jobs', 'business', 'invoices', 'events', 'pulse', 'gazette', 'snake' }) do
    if Config.Apps[id] == nil then Config.Apps[id] = true end
end

local apps = Core.registry()
local allow = Core.limiter(Config.Rate.count, Config.Rate.seconds)
local ready = false
local answers = {} -- what an owner said on the phone about a release's additions
local choices = { themes = Config.Themes, wallpapers = Config.Wallpapers, icons = Config.IconPacks, carriers = Config.Carriers,
    cases = Config.Cases or { { id = 'none', name = 'None' } },
    -- A config.lua from before sounds has no list.
    sounds = Config.Sounds or { { id = 'chime', name = 'Chime' }, { id = 'none', name = 'None' } },
    boot = Config.BootScreen ~= false,
    home = Config.Home,
    version = GetResourceMetadata and GetResourceMetadata(GetCurrentResourceName(), 'version', 0) or nil }
if LoadResourceFile then
    local name = GetCurrentResourceName()
    for _, problem in ipairs(Core.checkConfig(Config, function(path) return LoadResourceFile(name, path) ~= nil end)) do
        print('viflare: config.lua: ' .. problem)
    end
end
local numbers = {} -- online player -> number, so exports never wait on the database
local services = {} -- name players can write to -> the resource that answers it

for _, a in ipairs({
    { id = 'calls', name = 'Phone', icon = '📞' },
    { id = 'camera', name = 'Camera', icon = '📷' },
    { id = 'photos', name = 'Photos', icon = '🖼️' },
    { id = 'messages', name = 'Messages', icon = '💬' },
    { id = 'contacts', name = 'Contacts', icon = '👥' },
    { id = 'store', name = 'App Store', icon = '🛍️' },
    { id = 'settings', name = 'Settings', icon = '⚙️' },
    { id = 'notes', name = 'Notes', icon = '📝' },
    { id = 'calculator', name = 'Calculator', icon = '🧮' },
    { id = 'clock', name = 'Clock', icon = '⏰' },
    { id = 'shop', name = 'Shop', icon = '🏷️' },
}) do
    a.api = 1
    apps.register(a, GetCurrentResourceName())
end

local function identifier(src)
    return GetPlayerIdentifierByType(src, 'license') or GetPlayerIdentifierByType(src, 'vimp')
end

local function numberFor(src)
    local id = identifier(src)
    if not id then return nil end
    local n = Storage.numberOf(id)
    if not n then
        n = Core.newNumber(Config.NumberPrefix, Storage.identifierOf, math.random)
        Storage.createAccount(id, n)
        Storage.saveNews(id, Extras.release, 1) -- nothing is new to a new player
    end
    numbers[src] = n
    return n, id
end

local function playerWith(number)
    for src, n in pairs(numbers) do
        if n == number then return src end
    end
end

-- When this number's airplane mode was switched on, or nil.
function Airplane(number)
    local id = Storage.identifierOf(number)
    local since = id and Storage.switches(id).airplane or 0
    return since > 0 and since or nil
end

-- A player's look, with their switches on it.
local function lookOf(identifier, mine)
    local look = Storage.look(identifier) or {}
    local s = Storage.switches(identifier)
    look.airplane, look.hideid, look.online = s.airplane > 0, s.hideid, s.online
    return Core.look(look, mine)
end

local function notify(src, n)
    -- Nothing about an app the owner has turned off.
    if type(n) ~= 'table' or Config.Apps[n.app] == false then return end
    TriggerClientEvent('viflare:notify', src, { app = tostring(n.app or ''), title = tostring(n.title or ''), text = tostring(n.text or ''),
        data = type(n.data) == 'string' and n.data or nil })
end

-- A text from a script. The database work runs on its own thread: a call between resources cannot wait.
local function sendMessage(to, from, text)
    local body = Core.text(text, 500)
    if not ready or not Config.Apps.messages or not body or not Core.isService(from) then return false end
    if services[from] and services[from] ~= (GetInvokingResource() or 'viflare') then return false end
    local number = type(to) == 'number' and numbers[to] or to
    if not Core.isNumber(number) then return false end
    CreateThread(function()
        if not Storage.identifierOf(number) or Storage.isBlocked(number, from) then return end
        local message = { sender = from, recipient = number, body = body, created_at = os.time() }
        message.id = Storage.saveMessage(from, number, body, message.created_at)
        local target = not Airplane(number) and playerWith(number)
        if target then
            TriggerClientEvent('viflare:event', target, 'messages', 'message', message)
            if not Storage.isMuted(number, from) then notify(target, { app = 'messages', title = from, text = body }) end
        end
    end)
    return true
end

local builtin = { camera = true, photos = true, calls = true, contacts = true, messages = true, store = true, settings = true, notes = true, calculator = true, clock = true, shop = true }

-- One call a player: { number, name, state, other, at }. No `other` on a ringing call means nobody's phone is
-- ringing: the caller is blocked or the line is on do not disturb, and is not told which.
local calls = {}
local dials = Core.limiter(3, 30)

local function nameFor(owner, number)
    for _, c in ipairs(Storage.contacts(owner)) do
        if c.number == number then return c.name end
    end
    return number
end

local function view(src, message)
    local c = calls[src]
    if not c then return { state = 'idle', message = message } end
    return { state = c.state, number = c.number, name = c.name, other = c.state == 'active' and c.other or nil,
             seconds = c.at and os.time() - c.at or nil }
end

local function push(src, message) TriggerClientEvent('viflare:call', src, view(src, message)) end

local function missed(target, name) notify(target, { app = 'calls', title = 'Missed call', text = name }) end

-- On its own thread: hanging up must not wait for the database.
local function record(owner, number, incoming, answered)
    if not owner then return end
    local at = os.time()
    CreateThread(function() Storage.logCall(owner, number, incoming, answered, at) end)
end

-- FasterMP has no per-game voice targets: its `voice` resource puts both ends on a channel.
local function voice(event, id, channel, how)
    if not (GetGameName and GetGameName() == 'sixm') then return end
    TriggerEvent(event, id, channel, how)
    -- Lets a FasterMP that has the setting open the mic for the call. Others ignore it.
    TriggerClientEvent('sixm:voice:call', id, how == 'phone')
end

local function endCall(src, message)
    local c = calls[src]
    if not c then return end
    calls[src] = nil
    if c.channel then voice('voice:leave', src, c.channel) end
    record(numbers[src], c.number, c.incoming, c.at ~= nil)
    push(src, message)
    local o = c.other and calls[c.other]
    if not o or o.other ~= src then return end
    calls[c.other] = nil
    if o.channel then voice('voice:leave', c.other, o.channel) end
    record(numbers[c.other], o.number, o.incoming, o.at ~= nil)
    push(c.other, message)
    if o.state == 'incoming' then missed(c.other, o.name) end
end

local function dial(p, number)
    if calls[p.src] then return { error = 'busy' } end
    if not Core.isNumber(number) or number == p.number or not Storage.identifierOf(number) then
        return { error = 'no such number' }
    end
    if not dials(p.src, os.time()) then return { error = 'too fast' } end
    if Airplane(p.number) then return { error = 'airplane' } end
    local shown = Storage.switches(p.id).hideid and 'Private number' or p.number
    local target = not Airplane(number) and playerWith(number)
    if not target or calls[target] then
        -- They still find it under Recent, unless they blocked the caller.
        if not Storage.isBlocked(number, p.number) then record(number, shown, true, false) end
        record(p.number, number, false, false)
        return { error = target and 'busy' or 'unavailable' }
    end
    local call = { number = number, name = nameFor(p.number, number), state = 'ringing' }
    calls[p.src] = call
    if not Storage.isBlocked(number, p.number) then
        local caller = shown == p.number and nameFor(number, p.number) or shown
        if Core.look(Storage.look(Storage.identifierOf(number)), choices).dnd then
            missed(target, caller)
            record(number, shown, true, false)
        else
            call.other = target
            calls[target] = { number = shown, name = caller, state = 'incoming', other = p.src, incoming = true }
            push(target)
            notify(target, { app = 'calls', title = 'Incoming call', text = caller })
        end
    end
    push(p.src)
    SetTimeout(30000, function()
        if calls[p.src] == call and call.state == 'ringing' then endCall(p.src, 'No answer') end
    end)
    return {}
end

local function answer(src)
    local c = calls[src]
    local o = c and c.state == 'incoming' and calls[c.other]
    if not o then return { error = 'no call' } end
    c.state, o.state = 'active', 'active'
    c.at, o.at = os.time(), os.time()
    -- The caller's id makes the channel this call's own. Far above the numbers radios use.
    c.channel = 74000 + c.other
    o.channel = c.channel
    voice('voice:join', src, c.channel, 'phone')
    voice('voice:join', c.other, o.channel, 'phone')
    push(src)
    push(c.other)
    return {}
end

-- Muted stays on the channel to hear, and is heard only by whoever stands near.
RegisterNetEvent('viflare:callMute', function(on)
    local src = source
    local c = calls[src]
    if c and c.channel then voice('voice:join', src, c.channel, on == true and 'listen' or 'phone') end
end)

local newsFor

-- The apps this player may see, with what they have of them. Copies: the registry's stay as they are.
local function appsFor(p)
    local have = {}
    for _, row in ipairs(Storage.installed(p.id)) do have[row.app] = true end
    local out = {}
    local selling = #Extras.wares(choices, {}) > 0
    for _, a in ipairs(apps.list(Config.Apps, function(ace) return IsPlayerAceAllowed(p.src, ace) end)) do
        -- The Shop shows once something has a price.
        if a.id == 'shop' and not selling then goto next end
        local own = builtin[a.id] == true and a.resource == GetCurrentResourceName()
        local pre = Config.Preinstalled[a.id] == true
        out[#out + 1] = { id = a.id, name = a.name, icon = a.icon, description = a.description, resource = a.resource,
                          builtin = own, preinstalled = pre, installed = own or pre or have[a.id] == true }
        if a.id == 'settings' and own and Storage.news(p.id, Extras.release) == 0 and newsFor(p) then out[#out].badge = 'New' end
        ::next::
    end
    return out
end

local function mayUpdate(src) return Update.enabled() and IsPlayerAceAllowed(src, 'viflare.update') end
local function ownedBy(number)
    local out = {}
    for _, r in ipairs(Storage.owned(number)) do out[r.kind .. '/' .. r.item] = true end
    return out
end
local function choicesFor(src, number)
    return Extras.offered(Core.offered(choices, function(ace) return IsPlayerAceAllowed(src, ace) end), ownedBy(number))
end

-- config.lua with the owner's answers on top.
local asked
local configured = {}
for _, a in ipairs(Extras.apps) do configured[a.id] = Config.Apps[a.id] end
local fallbacks = { cases = choices.cases, sounds = choices.sounds }
local function applyExtras()
    local lists, on = Extras.apply(asked(), answers)
    for _, l in ipairs(Extras.lists) do choices[l.key] = lists[l.key] or fallbacks[l.key] end
    for _, a in ipairs(Extras.apps) do
        if configured[a.id] == nil then Config.Apps[a.id] = on[a.id] end
    end
end

local function mayManage(src) return IsPlayerAceAllowed(src, 'viflare.update') end
-- The optional apps too old for this ViFlare, by name, or nil. Update never writes their folders.
local function staleApps()
    local out = {}
    for _, n in ipairs(Extras.needs) do
        local id, needed = n[1], n[2]
        local a = apps.get(id)
        if a and a.resource == 'viflare-' .. id and Config.Apps[id] then
            local theirs = GetResourceMetadata(a.resource, 'version', 0)
            if not theirs or Update.newer(needed, theirs) then out[#out + 1] = a.name end
        end
    end
    return out[1] and out or nil
end
-- As config.lua was written: an answer that switched an app on must not stop it being asked about.
function asked()
    local written = {}
    for k, v in pairs(Config) do written[k] = v end
    written.Apps = {}
    for k, v in pairs(Config.Apps) do written.Apps[k] = v end
    for _, a in ipairs(Extras.apps) do written.Apps[a.id] = configured[a.id] end
    return written
end
local function unanswered()
    for _, g in ipairs(Extras.pending(asked())) do
        if not answers[g.key] then return true end
    end
    return false
end
-- The questions, with what was last said to each.
local function questions()
    local out = {}
    for _, g in ipairs(Extras.pending(asked())) do
        local items, kind = {}, nil
        for i, e in ipairs(g.items) do items[i] = { id = e.id, name = e.name, file = e.file, ext = e.ext } end
        for _, l in ipairs(Extras.lists) do
            if l.list == g.list then
                for name, key in pairs(Extras.kinds) do
                    if key == l.key then kind = name end
                end
            end
        end
        local a = answers[g.key] or {}
        out[#out + 1] = { key = g.key, label = g.label, app = g.app ~= nil, kind = kind, items = items, answer = a.answer, price = a.price }
    end
    return out
end
local bought = Core.limiter(1, 30) -- a second press must not be charged twice
local function wares(p)
    local seen = Core.offered(choices, function(ace) return IsPlayerAceAllowed(p.src, ace) end)
    return Extras.wares(seen, ownedBy(p.number))
end

-- What's new for one player. Nothing until the owner has said what players get, so nobody is shown half of it.
function newsFor(p)
    if unanswered() then return end
    local n = Extras.news(choicesFor(p.src, p.number), wares(p))
    if not Config.Apps.shop then n.shop = {} end
    n.groups = Extras.new.groups == true and Config.Apps.messages == true
    n.currency, n.apps = Config.Currency or '$', {}
    for _, a in ipairs(apps.list(Config.Apps, function(ace) return IsPlayerAceAllowed(p.src, ace) end)) do
        if Extras.new.apps[a.id] or (Extras.new.serverApps and not builtin[a.id]) then n.apps[#n.apps + 1] = { id = a.id } end
    end
    if n.free[1] or n.shop[1] or n.groups or n.apps[1] then return n end
end
-- Said once. The badge on Settings stays until it is opened.
local function tellNews(p)
    if Storage.news(p.id, Extras.release) ~= nil or not newsFor(p) then return end
    Storage.saveNews(p.id, Extras.release, 0)
    notify(p.src, { app = 'settings', title = "What's new in ViFlare", text = 'Tap to see what arrived', data = 'whatsnew' })
end
local function tell(src, r) TriggerClientEvent('viflare:event', src, 'settings', 'update', r) end

-- Admins hear about a new version once, when they join or within a few hours of it coming out.
local told = {}
local function announce(admins)
    if not admins[1] then return end
    Update.check(function(r)
        if not r.newer then return end
        for _, src in ipairs(admins) do
            if told[src] ~= r.version then
                told[src] = r.version
                notify(src, { app = 'settings', title = 'Software Update', text = 'ViFlare ' .. r.version .. ' is available' })
            end
        end
    end)
end
local function watch()
    SetTimeout(6 * 60 * 60 * 1000, function()
        local admins = {}
        for src in pairs(numbers) do
            if mayUpdate(src) then admins[#admins + 1] = src end
        end
        announce(admins)
        watch()
    end)
end

local handlers = {
    phone = {
        -- The server's own ping for the signal bars, so the phone agrees with the game's.
        hello = function(p) return { ping = GetPlayerPing(p.src) } end,
        -- Once, as the player's game starts: what arrived while they were away.
        join = function(p)
            local mine = choicesFor(p.src, p.number)
            local look = lookOf(p.id, mine)
            if mayUpdate(p.src) then announce({ p.src }) end
            if mayManage(p.src) and unanswered() then
                notify(p.src, { app = 'settings', title = 'New in ViFlare', text = 'Choose what your players get', data = 'new' })
            end
            local stale = mayManage(p.src) and staleApps()
            if stale then notify(p.src, { app = 'settings', title = 'Optional apps need updating', text = table.concat(stale, ', ') }) end
            tellNews(p)
            return { unread = Config.Apps.messages and not look.airplane and Storage.unread(p.number) + Groups.unread(p.number) or 0, dnd = look.dnd, look = look, choices = mine }
        end,
        apps = function(p)
            local mine = choicesFor(p.src, p.number)
            return { apps = appsFor(p), number = p.number, look = lookOf(p.id, mine), choices = mine }
        end,
    },
    store = {
        get = function(p, d)
            for _, a in ipairs(appsFor(p)) do
                if a.id == d.app and not a.builtin then
                    Storage.install(p.id, a.id)
                    return {}
                end
            end
            return { error = 'unavailable' }
        end,
        remove = function(p, d)
            if type(d.app) ~= 'string' then return { error = 'invalid' } end
            Storage.uninstall(p.id, d.app)
            return {}
        end,
    },
    calls = {
        state = function(p)
            local s = view(p.src)
            s.contacts, s.mine = Storage.contacts(p.number), p.number
            return s
        end,
        dial = function(p, d) return dial(p, d.number) end,
        recent = function(p)
            local names, out = {}, {}
            for _, c in ipairs(Storage.contacts(p.number)) do names[c.number] = c.name end
            for _, r in ipairs(Storage.callLog(p.number)) do
                out[#out + 1] = { number = r.number, name = names[r.number] or r.number, at = r.called_at,
                                  incoming = tonumber(r.incoming) == 1, answered = tonumber(r.answered) == 1 }
            end
            return { recent = out }
        end,
        clear = function(p)
            Storage.clearCalls(p.number)
            return {}
        end,
        answer = function(p) return answer(p.src) end,
        hangup = function(p)
            endCall(p.src, 'Call ended')
            return {}
        end,
    },
    contacts = {
        favourite = function(p, d)
            if not Core.isNumber(d.number) then return { error = 'invalid' } end
            Storage.setFavourite(p.number, d.number, d.on == true)
            return {}
        end,
        list = function(p)
            if Config.Apps.photos then
                for _, f in ipairs(Storage.faces(p.number)) do
                    TriggerLatentClientEvent('viflare:event', p.src, 500000, 'contacts', 'face', { number = f.number, data = f.thumb })
                end
            end
            local contacts = Storage.contacts(p.number)
            -- Only for people who chose to show it, and never from airplane mode.
            for _, c in ipairs(contacts) do
                local id = playerWith(c.number) and Storage.identifierOf(c.number)
                local s = id and Storage.switches(id)
                c.online = s and s.online and s.airplane == 0 and not Storage.isBlocked(c.number, p.number) or nil
            end
            return { contacts = contacts, number = p.number }
        end,
        -- The player's own photos, to pick a contact's face from.
        pictures = function(p)
            local ids = {}
            if Config.Apps.photos then
                for _, r in ipairs(Storage.photos(p.number)) do
                    ids[#ids + 1] = r.id
                    TriggerLatentClientEvent('viflare:event', p.src, 500000, 'contacts', 'thumb', { id = r.id, data = r.thumb })
                end
            end
            return { ids = ids }
        end,
        face = function(p, d)
            if not Core.isNumber(d.number) then return { error = 'invalid' } end
            if d.photo ~= nil and not (math.type(d.photo) == 'integer' and Storage.photo(p.number, d.photo)) then
                return { error = 'no photo' }
            end
            Storage.setFace(p.number, d.number, d.photo)
            return {}
        end,
        save = function(p, d)
            local name = Core.text(d.name, 32)
            if not name or not Core.isNumber(d.number) then return { error = 'invalid' } end
            Storage.saveContact(p.number, d.number, name)
            return {}
        end,
        delete = function(p, d)
            if not Core.isNumber(d.number) then return { error = 'invalid' } end
            Storage.deleteContact(p.number, d.number)
            return {}
        end,
    },
    messages = {
        threads = function(p)
            local names = {}
            for name in pairs(services) do names[#names + 1] = name end
            table.sort(names)
            local rows = Core.arrived(Storage.recent(p.number), p.number, Airplane(p.number))
            local threads, muted = Core.threads(rows, p.number), Storage.muted(p.number)
            for _, t in ipairs(threads) do t.muted = muted[t.number] end
            return { threads = threads, contacts = Storage.contacts(p.number),
                     services = names, groups = Groups.threads(p.number) }
        end,
        open = function(p, d)
            local isNumber = Core.isNumber(d.number)
            if not isNumber and not Core.isService(d.number) then return { error = 'invalid' } end
            local since = Airplane(p.number)
            local messages = Core.arrived(Storage.conversation(p.number, d.number), p.number, since)
            -- A name only opens if a script answers to it or has already written.
            if not isNumber and not services[d.number] and #messages == 0 then return { error = 'invalid' } end
            -- Marking now would also mark what has not arrived.
            if not since then Storage.markSeen(p.number, d.number) end
            return { messages = Groups.marks('d', messages), number = p.number, blocked = Storage.isBlocked(p.number, d.number),
                     muted = Storage.isMuted(p.number, d.number),
                     noReply = not isNumber and not services[d.number] }
        end,
        send = function(p, d)
            local body, photo = Core.message(d, function(id) return Config.Apps.photos and Storage.ownPhoto(p.number, id) end)
            local isNumber = Core.isNumber(d.number)
            if not body then return { error = photo } end
            if Airplane(p.number) then return { error = 'airplane' } end
            if not (isNumber or Core.isService(d.number)) or (photo and not isNumber) then return { error = 'invalid' } end
            if not isNumber and not services[d.number] then return { error = 'no reply' } end
            if isNumber and not Storage.identifierOf(d.number) then return { error = 'no such number' } end
            local message = { sender = p.number, recipient = d.number, body = body, created_at = os.time() }
            -- Blocked: the sender is not told, and nothing is kept.
            if Storage.isBlocked(d.number, p.number) then return { message = message } end
            message.id = Storage.saveMessage(p.number, d.number, body, message.created_at)
            if photo then
                Storage.attach('d', message.id, photo)
                message.photo = 1
            end
            -- Only messages to a script's own name are announced, never those between players.
            if not isNumber then
                TriggerEvent('viflare:serviceMessage', d.number, { src = p.src, number = p.number, body = body })
                return { message = message }
            end
            local target = not Airplane(d.number) and playerWith(d.number)
            if target then
                TriggerClientEvent('viflare:event', target, 'messages', 'message', message)
                -- Named as the recipient saved them, or by number if they haven't.
                local name = p.number
                for _, c in ipairs(Storage.contacts(d.number)) do
                    if c.number == p.number then name = c.name end
                end
                if not Storage.isMuted(d.number, p.number) then notify(target, { app = 'messages', title = name, text = body ~= '' and body or 'Photo' }) end
            end
            return { message = message }
        end,
        react = function(p, d)
            if not Core.isNumber(d.number) then return { error = 'invalid' } end
            local rows = Core.arrived(Storage.conversation(p.number, d.number), p.number, Airplane(p.number))
            if Storage.isBlocked(d.number, p.number) then return {} end
            if not Groups.react('d', rows, p.number, d.id, d.mark) then return { error = 'invalid' } end
            -- Only to redraw an open conversation: no pop-up.
            local target = not Airplane(d.number) and playerWith(d.number)
            if target then TriggerClientEvent('viflare:event', target, 'messages', 'message', { sender = p.number }) end
            return {}
        end,
        -- Pictures in one conversation. Only what that player can read there is handed out.
        pictures = function(p, d)
            if type(d.ids) ~= 'table' or #d.ids > 100 then return { error = 'invalid' } end
            local kind, rows = 'd', nil
            if d.group ~= nil then
                kind, rows = 'g', Groups.messages(p.number, d.group)
            elseif Core.isNumber(d.number) then
                rows = Core.arrived(Storage.conversation(p.number, d.number), p.number, Airplane(p.number))
            end
            if not rows then return { error = 'invalid' } end
            local may = {}
            for _, m in ipairs(rows) do may[m.id] = m.photo ~= nil end
            for _, id in ipairs(d.ids) do
                local a = may[id] and Storage.attachment(kind, id)
                if a then
                    TriggerLatentClientEvent('viflare:event', p.src, 500000, 'messages', 'picture',
                        { kind = kind, id = id, full = d.full == true, data = d.full == true and a.data or a.thumb })
                end
            end
            return {}
        end,
        block = function(p, d)
            if not (Core.isNumber(d.number) or Core.isService(d.number)) then return { error = 'invalid' } end
            Storage.setBlocked(p.number, d.number, d.on == true)
            return {}
        end,
        mute = function(p, d)
            if not (Core.isNumber(d.number) or Core.isService(d.number)) then return { error = 'invalid' } end
            Storage.setMuted(p.number, d.number, d.on == true)
            return {}
        end,
        delete = function(p, d)
            if not (Core.isNumber(d.number) or Core.isService(d.number)) then return { error = 'invalid' } end
            Storage.deleteConversation(p.number, d.number)
            return {}
        end,
    },
    notes = {
        list = function(p) return { notes = Storage.notes(p.number) } end,
        save = function(p, d)
            local body = Core.text(d.body, 2000)
            if not body or (d.id ~= nil and math.type(d.id) ~= 'integer') then return { error = 'invalid' } end
            if d.id then
                Storage.editNote(p.number, d.id, body, os.time())
                return { id = d.id }
            end
            if #Storage.notes(p.number) >= 100 then return { error = 'full' } end
            return { id = Storage.addNote(p.number, body, os.time()) }
        end,
        delete = function(p, d)
            if math.type(d.id) ~= 'integer' then return { error = 'invalid' } end
            Storage.deleteNote(p.number, d.id)
            return {}
        end,
    },
    settings = {
        get = function(p)
            return { choices = choicesFor(p.src, p.number), number = p.number, admin = mayUpdate(p.src),
                     setup = mayManage(p.src) and #questions() > 0 or nil,
                     stale = mayManage(p.src) and staleApps() or nil,
                     news = newsFor(p) and { fresh = Storage.news(p.id, Extras.release) ~= 1 } or nil }
        end,
        news = function(p)
            local n = newsFor(p)
            if not n then return { error = 'unavailable' } end
            Storage.saveNews(p.id, Extras.release, 1)
            TriggerClientEvent('viflare:appsChanged', p.src)
            return n
        end,
        extras = function(p)
            if not mayManage(p.src) then return { error = 'unavailable' } end
            return { groups = questions() }
        end,
        extras_save = function(p, d)
            if not mayManage(p.src) or type(d.answers) ~= 'table' then return { error = 'unavailable' } end
            local save = {}
            for _, q in ipairs(questions()) do
                local a = d.answers[q.key]
                if type(a) == 'table' then
                    local ok = a.answer == 'free' or a.answer == 'off' or (a.answer == 'shop' and not q.app)
                    local price = a.answer == 'shop' and math.tointeger(a.price) or 0
                    if not ok or not price or (a.answer == 'shop' and (price < 1 or price > 1000000000)) then return { error = 'invalid' } end
                    save[q.key] = { answer = a.answer, price = price }
                end
            end
            for key, a in pairs(save) do
                Storage.saveExtra(key, a.answer, a.price)
                answers[key] = a
            end
            applyExtras()
            TriggerClientEvent('viflare:appsChanged', -1)
            for src in pairs(numbers) do
                local n, id = numberFor(src)
                if n then tellNews({ src = src, number = n, id = id }) end
            end
            return {}
        end,
        -- Both answer later: the download takes a moment.
        update_check = function(p)
            if not mayUpdate(p.src) then return { error = 'unavailable' } end
            Update.check(function(r) tell(p.src, r) end)
            return {}
        end,
        update_install = function(p)
            if not mayUpdate(p.src) then return { error = 'unavailable' } end
            Update.install(function(r) tell(p.src, r) end)
            return {}
        end,
        save = function(p, d)
            local look = Core.look(d, choicesFor(p.src, p.number))
            Storage.saveLook(p.id, look)
            local was = Storage.switches(p.id)
            local since = look.airplane and (was.airplane > 0 and was.airplane or os.time()) or 0
            Storage.saveSwitches(p.id, { airplane = since, hideid = look.hideid, online = look.online })
            if since > 0 and was.airplane == 0 then endCall(p.src, 'Call ended') end
            -- Everything held back arrives at once.
            if since == 0 and was.airplane > 0 and Config.Apps.messages then
                local n = Storage.unread(p.number) + Groups.unread(p.number)
                if n > 0 then notify(p.src, { app = 'messages', title = 'Messages', text = n .. ' unread' }) end
            end
            return {}
        end,
    },
}
-- ViFlare never takes money: the owner's script hears viflare:purchase, charges, and calls Unlock.
handlers.shop = {
    list = function(p) return { wares = wares(p), currency = Config.Currency or '$' } end,
    buy = function(p, d)
        for _, w in ipairs(wares(p)) do
            if w.kind == d.kind and w.id == d.id then
                if w.owned then return { error = 'owned' } end
                if not bought(p.src .. '/' .. w.kind .. '/' .. w.id, os.time()) then return { error = 'waiting' } end
                TriggerEvent('viflare:purchase', p.src, { kind = w.kind, id = w.id, name = w.name, price = w.price })
                return {}
            end
        end
        return { error = 'unavailable' }
    end,
}
handlers.photos = {
    list = function(p)
        local out = {}
        for _, r in ipairs(Storage.photos(p.number)) do
            out[#out + 1] = { id = r.id, at = r.taken_at }
            -- Pictures travel slowly in pieces, so they do not hold up the game's own traffic.
            TriggerLatentClientEvent('viflare:event', p.src, 500000, 'photos', 'thumb', { id = r.id, data = r.thumb })
        end
        return { photos = out, pings = Photos.pings(), share = Photos.webhook() ~= nil }
    end,
    get = function(p, d)
        local data = math.type(d.id) == 'integer' and Storage.photo(p.number, d.id)
        if not data then return { error = 'no photo' } end
        TriggerLatentClientEvent('viflare:event', p.src, 500000, 'photos', 'photo', { id = d.id, data = data })
        return {}
    end,
    delete = function(p, d)
        if math.type(d.id) ~= 'integer' then return { error = 'invalid' } end
        Storage.deletePhoto(p.number, d.id)
        return {}
    end,
    share = function(p, d)
        Photos.share(p.number, GetPlayerName(p.src), d, os.time(), function(r)
            TriggerClientEvent('viflare:event', p.src, 'photos', 'shared', r)
        end)
        return {}
    end,
}
-- A contact is rung from Contacts itself.
handlers.contacts.call = function(p, d)
    if not Config.Apps.calls then return { error = 'unavailable' } end
    return dial(p, d.number)
end
-- A conversation can save its number without leaving Messages.
handlers.messages.save = handlers.contacts.save
handlers.messages.call = handlers.contacts.call
for name, fn in pairs(Groups.handlers({ playerWith = playerWith, nameFor = nameFor, notify = notify })) do
    handlers.messages[name] = fn
end

RegisterNetEvent('viflare:req', function(reqId, app, name, data)
    local src = source
    if type(reqId) ~= 'number' then return end
    local function reply(r) TriggerClientEvent('viflare:res', src, reqId, r) end
    if not allow(src, os.time()) then return reply({ error = 'too fast' }) end
    local handler = handlers[app] and handlers[app][name]
    if not handler or not ready or (app ~= 'phone' and not Config.Apps[app]) then return reply({ error = 'unavailable' }) end
    local ok, result = pcall(function()
        local number, id = numberFor(src)
        if not number then return { error = 'no identity' } end
        return handler({ src = src, number = number, id = id }, type(data) == 'table' and data or {})
    end)
    if not ok then print(('viflare: %s/%s failed: %s'):format(app, name, result)) end
    reply(ok and result or { error = 'failed' })
end)

local snaps = Core.limiter(3, 10)
RegisterNetEvent('viflare:photoSave', function(data, thumb)
    local src = source
    if not ready or not Config.Apps.camera or not snaps(src, os.time()) then return end
    local number = numberFor(src)
    if not number then return end
    local ok, id, err = pcall(Photos.save, number, data, thumb, os.time())
    if not ok then print('viflare: photo not saved: ' .. tostring(id)) end
    TriggerClientEvent('viflare:event', src, 'camera', 'saved', ok and { id = id, error = err } or { error = 'failed' })
end)

AddEventHandler('playerDropped', function()
    endCall(source, 'Call ended')
    told[source] = nil
    numbers[source] = nil
end)

exports('RegisterApp', function(def)
    local ok, err = apps.register(def, GetInvokingResource() or GetCurrentResourceName())
    if not ok then print('viflare: app refused: ' .. err) end
    if ok then TriggerClientEvent('viflare:appsChanged', -1) end
    return ok, err
end)
exports('GetPlayerNumber', function(src) return numbers[tonumber(src)] end)
-- A player's purchase is paid for. On its own thread: a call between resources cannot wait.
exports('Unlock', function(src, kind, id)
    src = tonumber(src)
    local number = numbers[src]
    if not (ready and number and Extras.kinds[kind] and type(id) == 'string' and #id <= 32) then return false end
    CreateThread(function()
        Storage.own(number, kind, id)
        TriggerClientEvent('viflare:event', src, 'shop', 'unlocked', { kind = kind, id = id })
        TriggerClientEvent('viflare:appsChanged', src)
    end)
    return true
end)
exports('GetPlayerByNumber', playerWith)
-- One of the player's own photos, as a JPEG data URI, for an app they attached it to.
exports('GetPhoto', function(src, id)
    local number = numbers[tonumber(src)]
    if not (ready and Config.Apps.photos and number and math.type(id) == 'integer') then return nil end
    return Storage.photo(number, id)
end)
exports('Notify', notify)
exports('SendMessage', sendMessage)
exports('RegisterService', function(name)
    local resource = GetInvokingResource() or 'viflare'
    if not Core.isService(name) or (services[name] and services[name] ~= resource) then return false end
    services[name] = resource
    return true
end)
-- For arrests, knock-outs and the like: true stops the player's phone opening.
exports('SetPhoneDisabled', function(src, off)
    TriggerClientEvent('viflare:disabled', src, GetInvokingResource() or 'viflare', off == true)
end)

AddEventHandler('onResourceStop', function(resource)
    -- Stopped mid-call: nothing else would take them off the line or close the mic.
    if resource == GetCurrentResourceName() then
        for src, c in pairs(calls) do
            if c.channel then voice('voice:leave', src, c.channel) end
        end
    end
    apps.remove(resource)
    for name, owner in pairs(services) do
        if owner == resource then services[name] = nil end
    end
    TriggerClientEvent('viflare:appsChanged', -1)
end)

MySQL.ready(function()
    Storage.init()
    for _, r in ipairs(Storage.extras()) do answers[r.name] = { answer = r.answer, price = r.price } end
    applyExtras()
    ready = true
    watch()
    TriggerEvent('viflare:ready')
end)
