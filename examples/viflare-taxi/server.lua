local function register()
    exports.viflare:RegisterApp({ id = 'taxi', name = 'Taxi', icon = 'icons/kit/car.svg', description = 'Call a cab', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local last = {}
RegisterNetEvent('viflare-taxi:order', function()
    local src = source
    if last[src] and os.time() - last[src] < 30 then return end
    last[src] = os.time()
    local number = exports.viflare:GetPlayerNumber(src)
    if number then
        exports.viflare:Notify(src, { app = 'taxi', title = 'Taxi', text = 'A taxi was called for ' .. number })
    end
end)
