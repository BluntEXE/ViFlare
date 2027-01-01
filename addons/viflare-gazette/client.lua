local actions = { list = true, post = true, remove = true }
local function handle(name, data)
    if not actions[name] then return { error = 'unknown' } end
    TriggerServerEvent('viflare-gazette:do', name, type(data) == 'table' and data or {})
    return { ok = true }
end
RegisterNetEvent('viflare-gazette:list', function(list)
    exports.viflare:SendToApp('gazette', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('gazette', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
