local actions = { list = true, send = true, pay = true }
local function handle(name, data)
    if not actions[name] then return { error = 'unknown' } end
    TriggerServerEvent('viflare-invoices:do', name, data)
    return { ok = true }
end
RegisterNetEvent('viflare-invoices:list', function(list)
    exports.viflare:SendToApp('invoices', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('invoices', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
