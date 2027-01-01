local actions = { list = true, post = true, remove = true, photo = true }
local function handle(name, data)
    if not actions[name] then return { error = 'unknown' } end
    data = type(data) == 'table' and data or {}
    if name == 'photo' then TriggerServerEvent('viflare-ads:do', name, data.id)
    else TriggerServerEvent('viflare-ads:do', name, data.text, data.photo) end
    return { ok = true }
end
RegisterNetEvent('viflare-ads:list', function(list)
    exports.viflare:SendToApp('ads', 'list', list)
end)

RegisterNetEvent('viflare-ads:photo', function(photo)
    exports.viflare:SendToApp('ads', 'photo', photo)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('ads', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
