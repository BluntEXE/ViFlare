local actions = { list = true, post = true, remove = true }
local function handle(name, data)
    if not actions[name] then return { error = 'unknown' } end
    TriggerServerEvent('viflare-ads:do', name, type(data) == 'table' and data.text or nil)
    return { ok = true }
end
RegisterNetEvent('viflare-ads:list', function(list)
    exports.viflare:SendToApp('ads', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('ads', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
