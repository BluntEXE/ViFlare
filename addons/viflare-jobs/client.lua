local function handle(name, data)
    if name ~= 'list' and name ~= 'take' and name ~= 'drop' then return { error = 'unknown' } end
    TriggerServerEvent('viflare-jobs:do', name, type(data) == 'table' and data.id or nil)
    return { ok = true }
end
RegisterNetEvent('viflare-jobs:list', function(list)
    exports.viflare:SendToApp('jobs', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('jobs', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
