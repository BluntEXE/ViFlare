-- One ad a player, newest first, gone when the resource restarts.
local ads, last = {}, {}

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

local function post(src, number, text)
    if type(text) ~= 'string' then return 'Write a short ad' end
    text = text:gsub('%c', ' '):match('^%s*(.-)%s*$')
    if text == '' or (utf8.len(text) or math.huge) > 120 then return 'Write a short ad' end
    if last[src] and os.time() - last[src] < 60 then return 'Wait a minute before posting again' end
    last[src] = os.time()
    drop(number)
    table.insert(ads, 1, { number = number, text = text })
    ads[31] = nil
end

local function handle(action, text)
    local src = source
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return end
    local problem
    if action == 'post' then problem = post(src, number, text)
    elseif action == 'remove' then drop(number) end
    TriggerClientEvent('viflare-ads:list', src, { ads = ads, mine = number, problem = problem })
end
RegisterNetEvent('viflare-ads:do', handle)
AddEventHandler('playerDropped', function() last[source] = nil end)
