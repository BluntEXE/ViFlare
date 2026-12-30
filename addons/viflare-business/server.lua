-- Your businesses, and who may edit each page, both in server.cfg, so an update never writes over them:
--   set viflare_places "diner=Flare Diner, garage=Dockside Garage, club=Night Club"
--   add_ace group.diner business.diner allow
local places = {}
for id, name in GetConvar('viflare_places', 'diner=Flare Diner, garage=Dockside Garage, club=Night Club'):gmatch('([%w_%-]+)%s*=%s*([^,;]+)') do
    places[#places + 1] = { id = id, name = name:match('^(.-)%s*$') }
end
-- Your scripts hear a business open or close: AddEventHandler('viflare-business:open', function(id, open) end)

local function register()
    exports.viflare:RegisterApp({ id = 'business', name = 'Places', icon = 'icons/kit/shop.svg', description = 'What is open right now', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

-- Hours and menus are kept in state.json. Open is not: after a restart nobody is behind the counter.
local saved = json.decode(LoadResourceFile(GetCurrentResourceName(), 'state.json') or '{}') or {}
local byId = {}
for _, p in ipairs(places) do
    local old = saved[p.id] or {}
    p.from, p.to, p.menu, p.open, p.due = old.from, old.to, old.menu or {}, false, false
    byId[p.id] = p
end

local function save()
    local out = {}
    for _, p in ipairs(places) do out[p.id] = { from = p.from, to = p.to, menu = p.menu } end
    SaveResourceFile(GetCurrentResourceName(), 'state.json', json.encode(out), -1)
end

local function staff(src, id) return IsPlayerAceAllowed(src, 'business.' .. id) end

local now -- the minute of the game day, once heard

-- Hours that end before they start run over midnight; the same time twice is all day.
local function inHours(p)
    if not (now and p.from and p.to) then return false end
    if p.from < p.to then return now >= p.from and now < p.to end
    return now >= p.from or now < p.to
end

-- The hours decide. p.override is staff's own choice, until the next opening or closing time.
local function refresh(p)
    local due = inHours(p)
    if due ~= p.due then p.due, p.override = due, nil end
    local open = p.due
    if p.override ~= nil then open = p.override end
    if p.open == open then return false end
    p.open = open
    TriggerEvent('viflare-business:open', p.id, open)
    return true
end

local function setOpen(p, open)
    if open == p.due then p.override = nil else p.override = open end
    refresh(p)
end

local function view(src, note)
    local out = {}
    for i, p in ipairs(places) do
        out[i] = { id = p.id, name = p.name, open = p.open, from = p.from, to = p.to, manual = p.override ~= nil, menu = p.menu, mine = staff(src, p.id) }
    end
    return { places = out, note = note }
end

local function line(v, max)
    if type(v) ~= 'string' then return nil end
    v = v:gsub('%c', ' '):match('^%s*(.-)%s*$')
    return (utf8.len(v) or math.huge) <= max and v or nil
end

RegisterNetEvent('viflare-business:do', function(action, data)
    local src, note = source, nil
    data = type(data) == 'table' and data or {}
    local p = byId[data.id]
    if p and staff(src, p.id) then
        if action == 'open' then
            setOpen(p, data.open == true)
        elseif action == 'hours' then
            local function time(v) return math.type(v) == 'integer' and v >= 0 and v < 1440 end
            if (data.from == nil and data.to == nil) or (time(data.from) and time(data.to)) then
                p.from, p.to, p.override = data.from, data.to, nil
                refresh(p)
                save()
            else
                note = 'Pick both times'
            end
        elseif action == 'add' then
            local text = line(data.text, 60)
            if not text or text == '' then note = 'Write an item of up to 60 characters'
            elseif #p.menu >= 10 then note = 'The menu is full'
            else p.menu[#p.menu + 1] = text save() end
        elseif action == 'remove' then
            if math.type(data.index) == 'integer' and p.menu[data.index] then
                table.remove(p.menu, data.index)
                save()
            end
        end
    end
    TriggerClientEvent('viflare-business:list', src, view(src, note))
end)

-- One game's clock counts, the longest-connected player's: they all show the same time.
-- ponytail: that game is trusted, and a forged clock only opens or shuts a page. Check it against others if it ever matters.
local function fromClock(src, minute)
    if math.type(minute) ~= 'integer' or minute < 0 or minute >= 1440 then return false end
    for _, id in ipairs(GetPlayers()) do
        if tonumber(id) < src then return false end
    end
    return true
end

local function tellAll()
    for _, id in ipairs(GetPlayers()) do
        TriggerClientEvent('viflare-business:list', tonumber(id), view(tonumber(id)))
    end
end

RegisterNetEvent('viflare-business:clock', function(minute)
    if not fromClock(source, minute) then return end
    now = minute
    local changed = false
    for _, p in ipairs(places) do changed = refresh(p) or changed end
    if changed then tellAll() end
end)

AddEventHandler('playerDropped', function()
    local gone = source
    for _, p in ipairs(places) do
        if p.override and staff(gone, p.id) then
            local left = false
            for _, id in ipairs(GetPlayers()) do
                local other = tonumber(id)
                if other ~= gone and staff(other, p.id) then left = true end
            end
            if not left then setOpen(p, false) end
        end
    end
end)
