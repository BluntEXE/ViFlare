local actions = { list = true, add = true, remind = true, remove = true }
local function handle(name, data)
    if not actions[name] then return { error = 'unknown' } end
    TriggerServerEvent('viflare-events:do', name, data)
    return { ok = true }
end
-- The server has no game clock of its own, so each game tells it the time, four times a game hour.
CreateThread(function()
    local told
    while true do
        local minute = GetClockHours() * 60 + GetClockMinutes()
        if minute // 15 ~= told then
            told = minute // 15
            TriggerServerEvent('viflare-events:clock', minute)
        end
        Wait(2000)
    end
end)

RegisterNetEvent('viflare-events:list', function(list)
    exports.viflare:SendToApp('events', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('events', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
