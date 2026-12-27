-- Photos are kept as the page made them: a JPEG data URI and a small copy for the grid.
Photos = {}
local MAX, FULL, THUMB = 20, 1500000, 60000
local PREFIX = 'data:image/jpeg;base64,'
local BOUNDARY = 'viflare-photo-7f3a9c'
local shares = Core.limiter(1, 30)

local function jpeg(data, max)
    if type(data) ~= 'string' or #data > max or data:sub(1, #PREFIX) ~= PREFIX then return false end
    -- "/9j/" is how every JPEG begins in base64.
    return data:find('^/9j/', #PREFIX + 1) ~= nil and data:find('^[%w+/]+=?=?$', #PREFIX + 1) ~= nil
end

function Photos.save(owner, data, thumb, at)
    if not jpeg(data, FULL) or not jpeg(thumb, THUMB) then return nil, 'invalid' end
    if #Storage.photos(owner) >= MAX then return nil, 'full' end
    return Storage.addPhoto(owner, data, thumb, at)
end

-- From server.cfg, never config.lua: every player downloads that file.
function Photos.webhook()
    local url = GetConvar('viflare_discord_webhook', '')
    return url:match('^https://') and url or nil
end

local function role(name)
    local id = (Config.PhotoPings or {})[name]
    return type(id) == 'string' and id:match('^%d+$') and id or nil
end

function Photos.pings()
    local out = {}
    for name in pairs(Config.PhotoPings or {}) do
        if role(name) then out[#out + 1] = name end
    end
    table.sort(out)
    return out
end

-- The ids of the chosen roles, each once: nil when any of them is not on the owner's list.
local function chosen(names)
    if names == nil then return {} end
    if type(names) ~= 'table' or #names > 20 then return nil end
    local ids, had = {}, {}
    for _, name in ipairs(names) do
        local id = role(name)
        if not id then return nil end
        if not had[id] then had[id], ids[#ids + 1] = true, id end
    end
    return ids
end

function Photos.share(owner, player, d, now, done)
    local url = Photos.webhook()
    if not url then return done({ error = 'unavailable' }) end
    local message = ''
    if d.message ~= nil and not (type(d.message) == 'string' and d.message:match('^%s*$')) then
        message = Core.text(d.message, 200)
        if not message then return done({ error = 'invalid' }) end
    end
    local ids = chosen(d.pings)
    if math.type(d.id) ~= 'integer' or not ids then return done({ error = 'invalid' }) end
    local data = Storage.photo(owner, d.id)
    local bytes = data and Update.decode(data:sub(#PREFIX + 1))
    if not bytes then return done({ error = 'no photo' }) end
    if not shares(owner, now) then return done({ error = 'too fast' }) end

    local mentions, roles = {}, {}
    for i, id in ipairs(ids) do mentions[i], roles[i] = '<@&' .. id .. '>', '"' .. id .. '"' end
    -- A card holds the message, photo and sender together. A ping only notifies from outside it.
    -- Only the chosen roles can ping: nothing typed does.
    local payload = '{' .. (ids[1] and '"content":"' .. table.concat(mentions, ' ') .. '",' or '') .. '"embeds":[{'
        .. (message ~= '' and '"description":' .. json.encode(message) .. ',' or '')
        .. '"image":{"url":"attachment://photo.jpg"},"footer":{"text":' .. json.encode('Sent by ' .. player)
        .. '},"color":5793266}],"allowed_mentions":{"parse":[],"roles":[' .. table.concat(roles, ',') .. ']}}'
    local body = table.concat({
        '--' .. BOUNDARY,
        'Content-Disposition: form-data; name="payload_json"',
        'Content-Type: application/json', '',
        payload,
        '--' .. BOUNDARY,
        'Content-Disposition: form-data; name="files[0]"; filename="photo.jpg"',
        'Content-Type: image/jpeg', '',
        bytes,
        '--' .. BOUNDARY .. '--', '',
    }, '\r\n')
    PerformHttpRequest(url, function(status)
        done((status >= 200 and status < 300) and {} or { error = 'failed' })
    end, 'POST', body, { ['Content-Type'] = 'multipart/form-data; boundary=' .. BOUNDARY })
end
