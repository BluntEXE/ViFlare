local apps = Core.registry()
local allow = Core.limiter(Config.Rate.count, Config.Rate.seconds)
local ready = false
local choices = { themes = Config.Themes, wallpapers = Config.Wallpapers, icons = Config.IconPacks, carriers = Config.Carriers,
    -- A config.lua from before sounds has no list.
    sounds = Config.Sounds or { { id = 'chime', name = 'Chime' }, { id = 'none', name = 'None' } },
    boot = Config.BootScreen ~= false,
    version = GetResourceMetadata and GetResourceMetadata(GetCurrentResourceName(), 'version', 0) or nil }
local numbers = {} -- online player -> number, so exports never wait on the database
local services = {} -- name players can write to -> the resource that answers it

for _, a in ipairs({
    { id = 'messages', name = 'Messages', icon = '💬' },
    { id = 'contacts', name = 'Contacts', icon = '👥' },
    { id = 'store', name = 'App Store', icon = '🛍️' },
    { id = 'settings', name = 'Settings', icon = '⚙️' },
    { id = 'notes', name = 'Notes', icon = '📝' },
    { id = 'calculator', name = 'Calculator', icon = '🧮' },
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
    end
    numbers[src] = n
    return n, id
end

local function playerWith(number)
    for src, n in pairs(numbers) do
        if n == number then return src end
    end
end

local function notify(src, n)
    if type(n) ~= 'table' then return end
    TriggerClientEvent('viflare:notify', src, { app = tostring(n.app or ''), title = tostring(n.title or ''), text = tostring(n.text or '') })
end

-- A text from a script. The database work runs on its own thread: a call between resources cannot wait.
local function sendMessage(to, from, text)
    local body = Core.text(text, 500)
    if not ready or not body or not Core.isService(from) then return false end
    if services[from] and services[from] ~= (GetInvokingResource() or 'viflare') then return false end
    local number = type(to) == 'number' and numbers[to] or to
    if not Core.isNumber(number) then return false end
    CreateThread(function()
        if not Storage.identifierOf(number) or Storage.isBlocked(number, from) then return end
        local message = { sender = from, recipient = number, body = body, created_at = os.time() }
        message.id = Storage.saveMessage(from, number, body, message.created_at)
        local target = playerWith(number)
        if target then
            TriggerClientEvent('viflare:event', target, 'messages', 'message', message)
            notify(target, { app = 'messages', title = from, text = body })
        end
    end)
    return true
end

local builtin = { contacts = true, messages = true, store = true, settings = true, notes = true, calculator = true }

-- The apps this player may see, with what they have of them. Copies: the registry's stay as they are.
local function appsFor(p)
    local have = {}
    for _, row in ipairs(Storage.installed(p.id)) do have[row.app] = true end
    local out = {}
    for _, a in ipairs(apps.list(Config.Apps, function(ace) return IsPlayerAceAllowed(p.src, ace) end)) do
        local own = builtin[a.id] == true and a.resource == GetCurrentResourceName()
        local pre = Config.Preinstalled[a.id] == true
        out[#out + 1] = { id = a.id, name = a.name, icon = a.icon, description = a.description, resource = a.resource,
                          builtin = own, preinstalled = pre, installed = own or pre or have[a.id] == true }
    end
    return out
end

local handlers = {
    phone = {
        -- The server's own ping for the signal bars, so the phone agrees with the game's.
        hello = function(p) return { ping = GetPlayerPing(p.src) } end,
        -- Once, as the player's game starts: what arrived while they were away.
        join = function(p)
            local look = Core.look(Storage.look(p.id), choices)
            return { unread = Storage.unread(p.number), dnd = look.dnd, look = look, choices = choices }
        end,
        apps = function(p)
            return { apps = appsFor(p), number = p.number, look = Core.look(Storage.look(p.id), choices), choices = choices }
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
    contacts = {
        list = function(p) return { contacts = Storage.contacts(p.number), number = p.number } end,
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
            return { threads = Core.threads(Storage.recent(p.number), p.number), contacts = Storage.contacts(p.number),
                     services = names }
        end,
        open = function(p, d)
            local isNumber = Core.isNumber(d.number)
            if not isNumber and not Core.isService(d.number) then return { error = 'invalid' } end
            local messages = Storage.conversation(p.number, d.number)
            -- A name only opens if a script answers to it or has already written.
            if not isNumber and not services[d.number] and #messages == 0 then return { error = 'invalid' } end
            Storage.markSeen(p.number, d.number)
            return { messages = messages, number = p.number, blocked = Storage.isBlocked(p.number, d.number),
                     noReply = not isNumber and not services[d.number] }
        end,
        send = function(p, d)
            local body = Core.text(d.body, 500)
            local isNumber = Core.isNumber(d.number)
            if not body or not (isNumber or Core.isService(d.number)) then return { error = 'invalid' } end
            if not isNumber and not services[d.number] then return { error = 'no reply' } end
            if isNumber and not Storage.identifierOf(d.number) then return { error = 'no such number' } end
            local message = { sender = p.number, recipient = d.number, body = body, created_at = os.time() }
            -- Blocked: the sender is not told, and nothing is kept.
            if Storage.isBlocked(d.number, p.number) then return { message = message } end
            message.id = Storage.saveMessage(p.number, d.number, body, message.created_at)
            -- Only messages to a script's own name are announced, never those between players.
            if not isNumber then
                TriggerEvent('viflare:serviceMessage', d.number, { src = p.src, number = p.number, body = body })
                return { message = message }
            end
            local target = playerWith(d.number)
            if target then
                TriggerClientEvent('viflare:event', target, 'messages', 'message', message)
                -- Named as the recipient saved them, or by number if they haven't.
                local name = p.number
                for _, c in ipairs(Storage.contacts(d.number)) do
                    if c.number == p.number then name = c.name end
                end
                notify(target, { app = 'messages', title = name, text = body })
            end
            return { message = message }
        end,
        block = function(p, d)
            if not (Core.isNumber(d.number) or Core.isService(d.number)) then return { error = 'invalid' } end
            Storage.setBlocked(p.number, d.number, d.on == true)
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
        get = function(p) return { choices = choices, number = p.number } end,
        save = function(p, d)
            Storage.saveLook(p.id, Core.look(d, choices))
            return {}
        end,
    },
}
-- A conversation can save its number without leaving Messages.
handlers.messages.save = handlers.contacts.save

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

AddEventHandler('playerDropped', function() numbers[source] = nil end)

exports('RegisterApp', function(def)
    local ok, err = apps.register(def, GetInvokingResource() or GetCurrentResourceName())
    if not ok then print('viflare: app refused: ' .. err) end
    if ok then TriggerClientEvent('viflare:appsChanged', -1) end
    return ok, err
end)
exports('GetPlayerNumber', function(src) return numbers[tonumber(src)] end)
exports('GetPlayerByNumber', playerWith)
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
    apps.remove(resource)
    for name, owner in pairs(services) do
        if owner == resource then services[name] = nil end
    end
    TriggerClientEvent('viflare:appsChanged', -1)
end)

MySQL.ready(function()
    Storage.init()
    ready = true
    TriggerEvent('viflare:ready')
end)
