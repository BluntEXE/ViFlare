local function handle(name, data)
    if name ~= 'send' then return { error = 'unknown' } end
    TriggerServerEvent('viflare-myapp:send', type(data) == 'table' and data.text)
    return { ok = true }
end
RegisterNetEvent('viflare-myapp:reply', function(text)
    exports.viflare:SendToApp('myapp', 'reply', { text = text })
end)

-- The phone may start before or after us, or restart: register now and whenever it says it is ready.
local function register()
    pcall(function() exports.viflare:OnAppRequest('myapp', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
