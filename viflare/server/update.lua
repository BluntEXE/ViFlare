-- Updating ViFlare from the phone or the console. A release carries one file, viflare-update.json:
-- { "version": "x.y.z", "files": { "path": "base64" } }. config.lua is never in it and never written.
Update = {}

local URL = 'https://github.com/BluntEXE/ViFlare/releases/latest/download/viflare-update.json'
local folders = { apps = true, brand = true, client = true, html = true, icons = true, server = true, sounds = true,
                  themes = true, wallpapers = true }
local busy = false
-- The app screens this version ships. Any other folder under apps/ is the owner's.
local shipped = { camera = true, photos = true, calculator = true, clock = true, calls = true, contacts = true, messages = true, notes = true, settings = true, gazette = true, snake = true,
                  store = true, shop = true, taxi = true,
                  ads = true, jobs = true, business = true, invoices = true, events = true, pulse = true }

local function parts(v)
    local a, b, c = tostring(v):match('^(%d+)%.(%d+)%.(%d+)$')
    if a then return { tonumber(a), tonumber(b), tonumber(c) } end
end

function Update.newer(new, old)
    local a, b = parts(new), parts(old)
    if not a or not b then return false end
    for i = 1, 3 do
        if a[i] ~= b[i] then return a[i] > b[i] end
    end
    return false
end

local alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
local value = {}
for i = 1, #alphabet do value[alphabet:sub(i, i)] = i - 1 end

function Update.decode(s)
    if type(s) ~= 'string' or #s % 4 ~= 0 or not s:match('^[%w+/]*=?=?$') then return nil end
    local pad = #s:match('=*$')
    local out = s:gsub('....', function(q)
        local n = 0
        for i = 1, 4 do n = n * 64 + (value[q:sub(i, i)] or 0) end
        return string.char(n >> 16 & 255, n >> 8 & 255, n & 255)
    end)
    return out:sub(1, #out - pad)
end

function Update.safe(path)
    if type(path) ~= 'string' or not path:match('^[%w_%-%./]+$') or path:find('..', 1, true) then return false end
    return path == 'fxmanifest.lua' or folders[path:match('^([^/]+)/')] == true
end

-- Everything is checked and decoded before a single file is touched.
function Update.read(bundle)
    if type(bundle) ~= 'table' or not parts(bundle.version) or type(bundle.files) ~= 'table' then return nil, 'bad file' end
    local files = {}
    for path, data in pairs(bundle.files) do
        local bytes = Update.safe(path) and Update.decode(data)
        if not bytes then return nil, 'bad file' end
        files[path] = bytes
    end
    if not files['fxmanifest.lua'] or not files['server/main.lua'] or not files['client/main.lua'] then
        return nil, 'bad file'
    end
    return files
end

-- A release that adds an app under a name the owner already uses would overwrite theirs.
function Update.clash(files, load)
    for path in pairs(files) do
        local id = path:match('^apps/([^/]+)/')
        if id and not shipped[id] and load(path) then return id end
    end
end

-- The manifest goes last, so a stop part way leaves the old one. A failed write puts the old files back.
function Update.apply(files, load, save)
    local order = {}
    for path in pairs(files) do
        if path ~= 'fxmanifest.lua' then order[#order + 1] = path end
    end
    table.sort(order)
    order[#order + 1] = 'fxmanifest.lua'
    local before = {}
    for i, path in ipairs(order) do
        before[path] = load(path)
        if not save(path, files[path]) then
            for j = 1, i do
                if before[order[j]] then save(order[j], before[order[j]]) end
            end
            return false, path
        end
    end
    return true
end

-- FasterMP lets a resource write data files only, so ViFlare cannot replace itself there.
local function byHand() return GetGameName ~= nil and GetGameName() == 'sixm' end

local function current() return GetResourceMetadata(GetCurrentResourceName(), 'version', 0) end

local function fetch(done)
    PerformHttpRequest(Config.UpdateUrl or URL, function(status, body)
        if status ~= 200 then return done(nil, "Couldn't reach the update server") end
        local ok, bundle = pcall(json.decode, body)
        if not ok or type(bundle) ~= 'table' or not parts(bundle.version) then return done(nil, 'The update file is damaged') end
        done(bundle)
    -- GitHub sends the download on to another host, which FasterMP only follows when asked.
    end, 'GET', '', {}, { redirect = 'follow' })
end

function Update.enabled() return Config.Updates ~= false end

function Update.check(done)
    fetch(function(bundle, err)
        if not bundle then return done({ error = err }) end
        done({ version = bundle.version, newer = Update.newer(bundle.version, current()), byHand = byHand() or nil,
               notes = type(bundle.notes) == 'string' and bundle.notes:sub(1, 500) or nil })
    end)
end

local function may(what)
    local ok, allowed = pcall(IsPrincipalAceAllowed, 'resource.' .. GetCurrentResourceName(), what)
    return ok and allowed
end

function Update.install(done)
    if byHand() then return done({ error = 'On FasterMP, download the new version from GitHub and replace the folder' }) end
    if busy then return done({ error = 'An update is already running' }) end
    busy = true
    local function finish(r)
        busy = false
        done(r)
    end
    fetch(function(bundle, err)
        if not bundle then return finish({ error = err }) end
        if not Update.newer(bundle.version, current()) then return finish({ version = bundle.version, newer = false }) end
        local files = Update.read(bundle)
        if not files then return finish({ error = 'The update file is damaged' }) end
        local name = GetCurrentResourceName()
        local function load(p) return LoadResourceFile(name, p) end
        local taken = Update.clash(files, load)
        if taken then return finish({ error = 'Your app "' .. taken .. '" has the same name as a new ViFlare app. Rename yours first.' }) end
        local ok, path = Update.apply(files, load,
            function(p, data) return SaveResourceFile(name, p, data, -1) end)
        if not ok then return finish({ error = "Couldn't write " .. path .. '; kept the old version' }) end
        print(('viflare: updated to %s'):format(bundle.version))
        local restarting = may('command.restart') and may('command.refresh')
        finish({ version = bundle.version, installed = true, restarting = restarting })
        if restarting then
            -- A moment for the answer to reach the phone.
            SetTimeout(1500, function()
                ExecuteCommand('refresh')
                ExecuteCommand('restart ' .. name)
            end)
        else
            print('viflare: restart the server to finish the update')
        end
    end)
end

RegisterCommand('viflare_update', function(src)
    if src ~= 0 or not Update.enabled() then return end
    Update.install(function(r)
        print('viflare: ' .. (r.error or r.installed and ('installed ' .. r.version) or 'already up to date'))
    end)
end, true)
