-- One ad a player, newest first, gone when the resource restarts. A photo is a copy of one of the player's own.
local ads, last, fetched, nextId = {}, {}, {}, 1

local function register()
    exports.viflare:RegisterApp({ id = 'ads', name = 'Classifieds', icon = 'icons/kit/news.svg', description = 'Post and read short ads', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local function drop(number)
    for i = #ads, 1, -1 do
        if ads[i].number == number then table.remove(ads, i) end
    end
end

local function post(src, number, text, photo)
    if type(text) ~= 'string' then return 'Write a short ad' end
    text = text:gsub('%c', ' '):match('^%s*(.-)%s*$')
    if text == '' or (utf8.len(text) or math.huge) > 120 then return 'Write a short ad' end
    if last[src] and os.time() - last[src] < 60 then return 'Wait a minute before posting again' end
    local picture
    if photo ~= nil then
        picture = math.type(photo) == 'integer' and exports.viflare:GetPhoto(src, photo)
        if not picture then return 'That photo is gone' end
    end
    last[src] = os.time()
    drop(number)
    table.insert(ads, 1, { number = number, text = text, id = nextId, picture = picture })
    nextId = nextId + 1
    ads[31] = nil
end

-- The pictures stay behind; each is asked for on its own.
local function board()
    local out = {}
    for i, a in ipairs(ads) do out[i] = { number = a.number, text = a.text, id = a.id, photo = a.picture and true or nil } end
    return out
end

local function sendPhoto(src, id)
    local used = fetched[src]
    if not used or os.time() - used.since >= 10 then
        used = { since = os.time(), n = 0 }
        fetched[src] = used
    end
    for _, a in ipairs(ads) do
        if a.id == id and a.picture and used.n < 40 then
            used.n = used.n + 1
            TriggerLatentClientEvent('viflare-ads:photo', src, 500000, { id = id, data = a.picture })
            return
        end
    end
end

local function handle(action, value, photo)
    local src = source
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return end
    local problem
    if action == 'photo' then return sendPhoto(src, value) end
    if action == 'post' then problem = post(src, number, value, photo)
    elseif action == 'remove' then drop(number) end
    TriggerClientEvent('viflare-ads:list', src, { ads = board(), mine = number, problem = problem })
end
RegisterNetEvent('viflare-ads:do', handle)
AddEventHandler('playerDropped', function() last[source], fetched[source] = nil, nil end)
