local function handle(name)
    if name ~= 'order' then return { error = 'unknown' } end
    TriggerServerEvent('viflare-taxi:order')
    return { ok = true }
end

-- The phone may start before or after us, or restart: register now and whenever it says it is ready.
local function register()
    pcall(function() exports.viflare:OnAppRequest('taxi', handle) end)
end
AddEventHandler('viflare:clientReady', register)
register()
