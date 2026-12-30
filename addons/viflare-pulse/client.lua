local function handle(name, data)
    if not ({ list = true, profile = true, post = true, edit = true, like = true, remove = true, report = true, repost = true, follow = true, photo = true })[name] then return { error = 'unknown' } end
    TriggerServerEvent('viflare-pulse:do', name, data)
    return { ok = true }
end
RegisterNetEvent('viflare-pulse:photo', function(photo)
    exports.viflare:SendToApp('pulse', 'photo', photo)
end)
RegisterNetEvent('viflare-pulse:list', function(list)
    exports.viflare:SendToApp('pulse', 'list', list)
end)

local function register()
    pcall(function() exports.viflare:OnAppRequest('pulse', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
