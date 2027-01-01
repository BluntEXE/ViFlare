-- What a release adds to config.lua's lists. An update never writes config.lua, so an owner upgrading
-- gets these by answering on the phone: free, in the shop, or off. config.lua always wins.
Extras = {}

Extras.release = '0.5.0'

local function themes(names)
    local out = {}
    for _, n in ipairs(names) do out[#out + 1] = { id = n:lower(), name = n } end
    return out
end

local function wallpapers(rows)
    local out = {}
    for _, r in ipairs(rows) do out[#out + 1] = { id = r[1], name = r[2], file = r[1] .. '.svg' } end
    return out
end

local cases = {}
for _, g in ipairs({
    { 'Colours', 'midnight', 'Midnight', 'coral', 'Coral', 'gold', 'Gold', 'rose-gold', 'Rose gold', 'sunset-fade', 'Sunset' },
    { 'Materials', 'carbon', 'Carbon', 'leather', 'Leather', 'titanium', 'Titanium', 'marble', 'Marble', 'walnut', 'Walnut', 'denim', 'Denim' },
    { 'Patterns', 'stripes', 'Stripes', 'camo', 'Camo', 'tartan', 'Tartan', 'checker', 'Checker', 'hazard', 'Hazard', 'leopard', 'Leopard', 'polka', 'Polka' },
    { 'Clear and light', 'clear', 'Clear', 'holo', 'Holo', 'neon-tube', 'Neon tube' },
    { 'Bumpers', 'bumper-coral', 'Bumper Coral', 'bumper-teal', 'Bumper Teal', 'bumper-lime', 'Bumper Lime' },
    { 'Glow', 'glow-cyan', 'Glow Cyan', 'glow-pink', 'Glow Pink', 'glow-lime', 'Glow Lime' },
}) do
    for i = 2, #g, 2 do cases[#cases + 1] = { id = g[i], name = g[i + 1], group = g[1] } end
end

local sounds = {}
for _, n in ipairs({ 'Pop', 'Drop', 'Marimba', 'Pulse', 'Glass', 'Flare' }) do
    sounds[#sounds + 1] = { id = n:lower(), name = n, file = n:lower() .. '.ogg' }
end

-- The order they are asked in.
Extras.lists = {
    { list = 'Themes', key = 'themes', label = 'Themes', add = themes({ 'Ocean', 'Forest', 'Candy', 'Gold', 'Ember', 'Slate' }) },
    { list = 'Wallpapers', key = 'wallpapers', label = 'Wallpapers', add = wallpapers({ { 'aurora', 'Aurora' }, { 'peaks', 'Peaks' },
        { 'rain', 'Night rain' }, { 'waves', 'Waves' }, { 'dunes', 'Dunes' }, { 'contour', 'Contour' }, { 'bloom', 'Bloom' }, { 'hive', 'Hive' } }) },
    { list = 'Cases', key = 'cases', label = 'Cases', add = cases },
    { list = 'IconPacks', key = 'icons', label = 'Icon packs', add = { { id = 'outline', name = 'Outline', ext = 'svg' }, { id = 'glow', name = 'Glow', ext = 'svg' } } },
    { list = 'Sounds', key = 'sounds', label = 'Sounds', add = sounds },
}
Extras.apps = { { id = 'clock', name = 'Clock' } }

-- What What's new shows, and nothing else: REPLACE this each release, or last release's things come round again.
-- Extras.lists above only grows, so an owner upgrading from any version is offered everything.
-- serverApps is for this release only, the first with an apps page: it shows every app the server has added.
Extras.new = { lists = Extras.lists, groups = true, apps = { clock = true }, serverApps = true }

-- The oldest copy of each optional app this ViFlare works with. Raise one only when that app's own code
-- changes, to this release's version: an owner with an older copy is told to fetch the apps zip again.
Extras.needs = { { 'ads', '0.6.0' }, { 'jobs', '0.5.0' }, { 'business', '0.5.0' }, { 'invoices', '0.5.0' }, { 'events', '0.5.0' }, { 'pulse', '0.5.0' }, { 'gazette', '0.5.0' }, { 'snake', '0.5.0' } }

-- What can be sold, by the name a money script sees.
Extras.kinds = { theme = 'themes', wallpaper = 'wallpapers', case = 'cases', icons = 'icons', sound = 'sounds' }

local function number(v)
    local a, b, c = tostring(v):match('^(%d+)%.(%d+)%.(%d+)$')
    return a and a * 1000000 + b * 1000 + c or 0
end

-- A config.lua written for this release already says what its owner wants.
local function known(config) return number(config.Release) >= number(Extras.release) end

local function has(list, id)
    for _, e in ipairs(list or {}) do
        if e.id == id then return true end
    end
    return false
end

-- The questions to put to an owner: { key, label, list?, items }. Only what their config.lua lacks.
function Extras.pending(config)
    local out = {}
    if known(config) then return out end
    for _, a in ipairs(Extras.apps) do
        if (config.Apps or {})[a.id] == nil then out[#out + 1] = { key = 'app:' .. a.id, label = a.name .. ' app', app = a.id, items = {} } end
    end
    for _, l in ipairs(Extras.lists) do
        local groups = {}
        for _, e in ipairs(l.add) do
            if not has(config[l.list], e.id) then
                local key = e.group and l.list .. ':' .. e.group or l.list
                local g = groups[key]
                if not g then
                    g = { key = key, label = e.group or l.label, list = l.list, items = {} }
                    groups[key] = g
                    out[#out + 1] = g
                end
                g.items[#g.items + 1] = e
            end
        end
    end
    return out
end

local function copy(t)
    local out = {}
    for k, v in pairs(t) do out[k] = v end
    return out
end

-- config.lua's lists with the owner's answers added, and the apps those answers switch on.
-- answers: { [key] = { answer = 'free' | 'shop' | 'off', price = n } }
function Extras.apply(config, answers)
    local lists, apps = {}, {}
    for _, l in ipairs(Extras.lists) do
        local list = {}
        for i, e in ipairs(config[l.list] or {}) do list[i] = e end
        if l.list == 'Cases' and #list == 0 then list[1] = { id = 'none', name = 'None' } end
        lists[l.key] = list
    end
    for _, g in ipairs(Extras.pending(config)) do
        local a = answers[g.key]
        if a and g.app then
            apps[g.app] = a.answer == 'free' or nil
        elseif a and (a.answer == 'free' or a.answer == 'shop') then
            for _, l in ipairs(Extras.lists) do
                if l.list == g.list then
                    for _, e in ipairs(g.items) do
                        local c = copy(e)
                        if a.answer == 'shop' then c.price = a.price end
                        table.insert(lists[l.key], c)
                    end
                end
            end
        end
    end
    -- A list nothing was added to keeps the server's own fallback.
    for k, list in pairs(lists) do
        if #list == 0 then lists[k] = nil end
    end
    return lists, apps
end

-- What one player may pick: something with a price is theirs once bought. The first of a list is the
-- default, so it is always theirs.
function Extras.offered(choices, owned)
    local out = copy(choices)
    for kind, key in pairs(Extras.kinds) do
        if choices[key] then
            local list = {}
            for i, e in ipairs(choices[key]) do
                if i == 1 or not e.price or owned[kind .. '/' .. e.id] then list[#list + 1] = e end
            end
            out[key] = list
        end
    end
    return out
end

-- Everything with a price, for the Shop.
function Extras.wares(choices, owned)
    local out = {}
    for _, kind in ipairs({ 'case', 'theme', 'wallpaper', 'icons', 'sound' }) do
        for i, e in ipairs(choices[Extras.kinds[kind]] or {}) do
            if i > 1 and e.price then
                out[#out + 1] = { kind = kind, id = e.id, name = e.name, price = e.price, group = e.group, file = e.file, ext = e.ext,
                                  owned = owned[kind .. '/' .. e.id] == true }
            end
        end
    end
    return out
end

-- What this release added that one player can have: theirs to use, or for sale. Both lists are the player's own.
function Extras.news(offered, wares)
    local added, free, shop = {}, {}, {}
    for _, kind in ipairs({ 'case', 'wallpaper', 'theme', 'icons', 'sound' }) do
        local key, items = Extras.kinds[kind], {}
        for _, l in ipairs(Extras.new.lists) do
            if l.key == key then
                for _, e in ipairs(l.add) do added[kind .. '/' .. e.id] = true end
            end
        end
        for _, e in ipairs(offered[key] or {}) do
            if added[kind .. '/' .. e.id] and not e.price then items[#items + 1] = { id = e.id, name = e.name, file = e.file, ext = e.ext } end
        end
        if items[1] then free[#free + 1] = { kind = kind, items = items } end
    end
    for _, w in ipairs(wares) do
        if added[w.kind .. '/' .. w.id] and not w.owned then shop[#shop + 1] = w end
    end
    return { free = free, shop = shop }
end
