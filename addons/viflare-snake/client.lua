local actions = { list = true, score = true }
local function handle(name, data)
    if not actions[name] then return { error = 'unknown' } end
    TriggerServerEvent('viflare-snake:do', name, type(data) == 'table' and data or {})
    return { ok = true }
end
RegisterNetEvent('viflare-snake:list', function(list)
    exports.viflare:SendToApp('snake', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('snake', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
