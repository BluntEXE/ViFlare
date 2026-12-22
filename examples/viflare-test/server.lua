-- For testing: Bank texts you 30 s after you appear; text Taxi and it answers.
local function register() exports.viflare:RegisterService('Taxi') end
register()
AddEventHandler('viflare:ready', register)

AddEventHandler('viflare:serviceMessage', function(service, m)
    if service ~= 'Taxi' then return end
    print('viflare-test: Taxi got a message')
    SetTimeout(3000, function() exports.viflare:SendMessage(m.src, 'Taxi', 'A cab is on the way') end)
end)

CreateThread(function()
    while #GetPlayers() == 0 do Wait(1000) end
    Wait(30000)
    for _, p in ipairs(GetPlayers()) do
        local sent = exports.viflare:SendMessage(tonumber(p), 'Bank', 'You received $500')
        print('viflare-test: Bank message ' .. tostring(sent))
    end
end)
