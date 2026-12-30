local function register()
    exports.viflare:RegisterApp({ id = 'myapp', name = 'My App', icon = 'icons/kit/star.svg', description = 'My first app', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

-- A player can send anything, as often as they like: check it here, never only on the screen.
local last = {}
local function answer(src, text)
    if type(text) ~= 'string' then return 'Write something first' end
    text = text:gsub('%c', ' '):match('^%s*(.-)%s*$')
    if text == '' or #text > 100 then return 'Write something first' end
    if last[src] and os.time() - last[src] < 5 then return 'Wait a moment' end
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return 'Your phone is not ready' end
    last[src] = os.time()
    -- Your own work goes here.
    return number .. ' said: ' .. text
end

RegisterNetEvent('viflare-myapp:send', function(text)
    local src = source
    TriggerClientEvent('viflare-myapp:reply', src, answer(src, text))
end)
AddEventHandler('playerDropped', function() last[source] = nil end)
