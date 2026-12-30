-- Anyone can add an event. Staff remove any: add_ace group.admin events.staff allow
local function register()
    exports.viflare:RegisterApp({ id = 'events', name = 'Events', icon = 'icons/kit/calendar.svg', description = 'What is on, with reminders', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local state = json.decode(LoadResourceFile(GetCurrentResourceName(), 'state.json') or '{}') or {}
local events, nextId, last = state.events or {}, state.nextId or 0, {}
local now -- the minute of the game day, once heard
-- How long before the start to remind, in game minutes: set viflare_events_notice 300 in server.cfg.
-- A game minute is 2 real seconds as standard, so 300 is 10 real minutes.
local NOTICE = GetConvarInt('viflare_events_notice', 300)

local function save()
    SaveResourceFile(GetCurrentResourceName(), 'state.json', json.encode({ events = events, nextId = nextId }), -1)
end

local function ahead(e) return (e.at - now) % 1440 end

-- An event stays listed for two game hours after it starts, and never longer than two real ones.
local function prune()
    for i = #events, 1, -1 do
        local e = events[i]
        if os.time() - (e.made or 0) > 7200 or (e.started and now and (now - e.at) % 1440 >= 120) then table.remove(events, i) end
    end
end

local function view(src, note)
    prune()
    local number, out = exports.viflare:GetPlayerNumber(src), {}
    for i, e in ipairs(events) do
        out[i] = { id = e.id, title = e.title, place = e.place, at = e.at, left = e.started and 0 or e.left, started = e.started == true,
            reminded = number ~= nil and e.remind[number] ~= nil, mine = number ~= nil and e.by == number }
    end
    table.sort(out, function(a, b) return a.left < b.left end)
    return { events = out, notice = NOTICE, staff = IsPlayerAceAllowed(src, 'events.staff'), note = note }
end

local function words(v)
    if type(v) ~= 'string' then return nil end
    v = v:gsub('%c', ' '):match('^%s*(.-)%s*$')
    return v ~= '' and (utf8.len(v) or math.huge) <= 40 and v or nil
end

RegisterNetEvent('viflare-events:do', function(action, data)
    local src, note = source, nil
    data = type(data) == 'table' and data or {}
    local number = exports.viflare:GetPlayerNumber(src)
    if number and action == 'add' then
        local title, place, at = words(data.title), words(data.place), data.at
        if not title or not place or math.type(at) ~= 'integer' or at < 0 or at >= 1440 then
            note = 'Add a name, a place and a time'
        elseif not now then
            note = 'Try again in a moment'
        elseif last[number] and os.time() - last[number] < 300 then
            note = 'Wait a few minutes before adding another'
        elseif #events >= 30 then
            note = 'The calendar is full'
        else
            last[number], nextId = os.time(), nextId + 1
            events[#events + 1] = { id = nextId, title = title, place = place, at = at, left = (at - now) % 1440,
                started = at == now, made = os.time(), by = number, remind = {} }
            save()
        end
    elseif number and (action == 'remind' or action == 'remove') then
        for i, e in ipairs(events) do
            if e.id == data.id then
                if action == 'remind' then
                    if e.remind[number] == nil then e.remind[number] = false else e.remind[number] = nil end
                    save()
                elseif e.by == number or IsPlayerAceAllowed(src, 'events.staff') then
                    table.remove(events, i)
                    save()
                end
                break
            end
        end
    end
    TriggerClientEvent('viflare-events:list', src, view(src, note))
end)

-- One game's clock counts, the longest-connected player's: they all show the same time.
-- ponytail: that game is trusted, and a forged clock only moves a countdown. Check it against others if it ever matters.
local function fromClock(src, minute)
    if math.type(minute) ~= 'integer' or minute < 0 or minute >= 1440 then return false end
    for _, id in ipairs(GetPlayers()) do
        if tonumber(id) < src then return false end
    end
    return true
end

-- NOTICE before the start, tell those who asked. false: asked and not yet told.
RegisterNetEvent('viflare-events:clock', function(minute)
    if not fromClock(source, minute) then return end
    now = minute
    prune()
    for _, e in ipairs(events) do
        if not e.started then
            local left = ahead(e)
            -- Passing the start turns a few minutes to go into most of a day.
            e.started = left == 0 or left - e.left > 720
            e.left = left
            if e.started or left <= NOTICE then
                for number, told in pairs(e.remind) do
                    local src = not told and exports.viflare:GetPlayerByNumber(number)
                    if src then
                        e.remind[number] = true
                        exports.viflare:Notify(src, { app = 'events', title = e.started and 'Starting now' or 'Starting soon', text = e.title .. ' at ' .. e.place })
                    end
                end
            end
        end
    end
    prune()
    save()
    for _, id in ipairs(GetPlayers()) do
        TriggerClientEvent('viflare-events:list', tonumber(id), view(tonumber(id)))
    end
end)
