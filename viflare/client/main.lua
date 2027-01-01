local open, nextId = false, 0
local pending, handlers, owners = {}, {}, {}

-- FasterMP cannot be relied on to hold the camera still while the game keeps its input.
if GetGameName and GetGameName() == 'sixm' then Config.WalkWhileOpen = false end

local function request(app, name, data, cb)
    nextId = nextId + 1
    local id = nextId
    pending[id] = cb
    TriggerServerEvent('viflare:req', id, app, name, data)
    SetTimeout(10000, function()
        if pending[id] then pending[id] = nil; cb({ error = 'timeout' }) end
    end)
end

RegisterNetEvent('viflare:res', function(id, result)
    local cb = pending[id]
    pending[id] = nil
    if cb then cb(result) end
end)

local function refresh()
    request('phone', 'apps', {}, function(r)
        -- Closed again before the answer came: do not put the phone back on screen.
        if r.error or not open then return end
        if not (CreateCamera or CreateCam) then
            for i = #r.apps, 1, -1 do
                if r.apps[i].id == 'camera' then table.remove(r.apps, i) end
            end
        end
        owners = {}
        for _, a in ipairs(r.apps) do owners[a.id] = a.resource end
        SendNUIMessage({ type = 'open', apps = r.apps, number = r.number, look = r.look, choices = r.choices })
    end)
end

-- No phone over the pause menu or while dead. VI has no native for the big map: check in game (Task 8).
local off = {} -- resources that have switched the phone off
-- Nothing of the phone shows until the player is in the world: ped there, loading screen gone, faded in.
-- Once in, it stays in, so a later fade does not hide the phone. A platform without these checks, or one
-- that never says yes, gets the phone anyway.
-- The game says so while the world is still drawing in, so the phone then waits Config.ShowDelay seconds.
local arrived, since, ready_at = false, GetGameTimer(), nil
local function inWorld()
    if arrived then return true end
    local ok, ready = pcall(function()
        return PlayerPedId() ~= 0 and not GetIsLoadingScreenActive() and IsScreenFadedIn()
    end)
    if not ready_at and (not ok or ready) then ready_at = GetGameTimer() end
    arrived = (ready_at ~= nil and GetGameTimer() - ready_at >= (Config.ShowDelay or 5) * 1000) or GetGameTimer() - since > 180000
    return arrived
end

local function blocked()
    return not inWorld() or next(off) ~= nil or IsPauseMenuActive() or IsPlayerDead(PlayerId())
end

local minimised = false
local waiting -- a press that may yet turn out to be the first of two
local pressedAt = -1000 -- when the game last heard the phone key

-- mini: closing to the small lock screen, not away altogether.
local function setOpen(value, mini)
    if value and blocked() then return end
    open = value
    minimised = not value and mini == true
    waiting = nil
    if not open then Camera.stop() end
    SetNuiFocus(open, open)
    SetNuiFocusKeepInput(open and Config.WalkWhileOpen)
    -- VI:MP: keeping the game's input keeps its mouse too, and disabling controls leaves some clicks through.
    if SetGameMouseBlocked then SetGameMouseBlocked(open and Config.WalkWhileOpen) end
    if open then refresh() else SendNUIMessage({ type = 'close', mini = mini == true }) end
end

-- One press opens or minimises; two quick presses close completely. A closed phone opens at once.
-- Otherwise wait a moment, so a double press does not flash the other view on its way out.
RegisterCommand('viflare', function()
    pressedAt = GetGameTimer()
    if not open and not minimised then return setOpen(true) end
    if waiting then return setOpen(false) end
    local mine = {}
    waiting = mine
    SetTimeout(200, function()
        if waiting ~= mine then return end
        waiting = nil
        if open then setOpen(false, true) else setOpen(true) end
    end)
end, false)
RegisterKeyMapping('viflare', 'Open the phone', 'keyboard', Config.Key)

-- FiveM takes a control's number; VI:MP ignores those and takes its name.
local function disable(controls)
    for _, control in ipairs(controls) do DisableControlAction(0, control, true) end
end

if Config.BlockGamePhone then
    CreateThread(function()
        while true do
            disable({ 27, 'INPUT_PHONE' }) -- the game's phone button
            Wait(0)
        end
    end)
end

-- The game's clock for the phone, also while closed so notifications are stamped with it.
CreateThread(function()
    while true do
        SendNUIMessage({ type = 'time', hours = GetClockHours(), minutes = GetClockMinutes(), day = GetClockDayOfWeek(), blocked = blocked(), corner = Config.Notifications,
            -- Some clients give the open phone the whole keyboard even while walking, so the page watches too.
            key = Config.Key })
        if open and blocked() then setOpen(false) end
        Wait(500)
    end
end)

local function setDisabled(by, value)
    off[by] = value or nil
    if value and open then setOpen(false) end
end
exports('SetPhoneDisabled', function(value) setDisabled(GetInvokingResource() or 'viflare', value == true) end)
RegisterNetEvent('viflare:disabled', setDisabled)

RegisterNUICallback('typing', function(d, cb)
    if open and Config.WalkWhileOpen then SetNuiFocusKeepInput(not d.on) end
    cb({})
end)

-- Walking with the phone open: no looking about, punching, aiming or weapon changes from the mouse.
local MOUSE = { 1, 2, 14, 15, 16, 17, 24, 25, 'INPUT_LOOK_LR', 'INPUT_LOOK_UD', 'INPUT_ATTACK', 'INPUT_AIM',
    'INPUT_MELEE_ATTACK_LIGHT', 'INPUT_SELECT_NEXT_WEAPON', 'INPUT_SELECT_PREV_WEAPON',
    'INPUT_WEAPON_WHEEL_NEXT', 'INPUT_WEAPON_WHEEL_PREV' }
CreateThread(function()
    while true do
        if open and Config.WalkWhileOpen then
            disable(MOUSE)
            Wait(0)
        else
            Wait(250)
        end
    end
end)

RegisterNUICallback('close', function(data, cb)
    -- The game heard the same press and is dealing with it: acting twice would open the phone again.
    if not (data.key and GetGameTimer() - pressedAt < 600) then setOpen(false, data.mini) end
    cb({})
end)

RegisterNUICallback('app', function(req, cb)
    -- The page times this for its signal bars.
    if req.app == 'phone' and req.name == 'hello' then return request('phone', 'hello', {}, cb) end
    local resource = owners[req.app]
    if not resource then return cb({ error = 'unavailable' }) end
    if req.app == 'camera' and resource == GetCurrentResourceName() then return Camera.request(req.name, req.data or {}, cb) end
    if resource == GetCurrentResourceName() and req.app == 'calls' then
        if req.name == 'mute' then
            Voice.mute(req.data ~= nil and req.data.on == true)
            return cb({ muted = Voice.muted })
        end
        if req.name == 'state' then
            return request(req.app, req.name, req.data, function(r)
                r.muted, r.openMic = Voice.muted, Voice.open()
                cb(r)
            end)
        end
    end
    if resource == GetCurrentResourceName() then return request(req.app, req.name, req.data, cb) end
    local h = handlers[req.app]
    if not h or h.resource ~= resource then return cb({ error = 'no handler' }) end
    local ok, result = pcall(h.fn, req.name, req.data)
    if not ok then print(('viflare: %s handler failed: %s'):format(req.app, tostring(result))) end
    cb(ok and result or { error = 'failed' })
end)

RegisterNetEvent('viflare:notify', function(n)
    SendNUIMessage({ type = 'notify', app = n.app, title = n.title, text = n.text, data = n.data })
end)

local callState = 'idle'
local function hangup() request('calls', 'hangup', {}, function() end) end
-- Dead, or a script has switched the phone off: no call rings or carries on.
local function cannotCall() return next(off) ~= nil or IsPlayerDead(PlayerId()) end

RegisterNetEvent('viflare:call', function(call)
    callState = call.state
    Voice.set(call.other)
    call.muted, call.openMic = Voice.muted, Voice.open()
    SendNUIMessage({ type = 'call', call = call })
    if callState ~= 'idle' and cannotCall() then hangup() end
end)

CreateThread(function()
    while true do
        if callState ~= 'idle' and cannotCall() then hangup() end
        Voice.update()
        Wait(500)
    end
end)

RegisterCommand('answer', function() request('calls', 'answer', {}, function() end) end, false)
RegisterCommand('hangup', hangup, false)

RegisterNetEvent('viflare:event', function(app, event, data)
    SendNUIMessage({ type = 'event', app = app, event = event, data = data })
end)

RegisterNetEvent('viflare:appsChanged', function()
    if open then refresh() end
end)

exports('OnAppRequest', function(appId, fn)
    handlers[appId] = { fn = fn, resource = GetInvokingResource() }
end)

exports('SendToApp', function(appId, event, data)
    if owners[appId] == GetInvokingResource() then
        SendNUIMessage({ type = 'event', app = appId, event = event, data = data })
    end
end)

AddEventHandler('onResourceStop', function(resource)
    if resource == GetCurrentResourceName() then
        SetNuiFocus(false, false)
        Camera.stop()
        Voice.set(nil)
    end
    for id, h in pairs(handlers) do
        if h.resource == resource then handlers[id] = nil end
    end
end)

-- Tells the server we are here, so it knows our number before the phone is first opened.
local function hello()
    request('phone', 'join', {}, function(r)
        if r.error then return SetTimeout(5000, hello) end
        -- Do not disturb first, so the unread notice respects it.
        SendNUIMessage({ type = 'quiet', on = r.dnd })
        -- Their wallpaper and positions, which the small view needs before the phone is ever opened.
        SendNUIMessage({ type = 'look', look = r.look, choices = r.choices })
        if Config.StartMinimised and not open then
            minimised = true
            SendNUIMessage({ type = 'close', mini = true })
        end
        if r.unread > 0 then
            CreateThread(function()
                while not inWorld() do Wait(500) end
                SendNUIMessage({ type = 'notify', app = 'messages', title = 'Messages', text = r.unread .. ' unread' })
            end)
        end
    end)
end
SetTimeout(3000, hello) -- after the page has loaded, so it hears about unread messages

-- Add-ons that started before this script hand over their handlers when they hear this.
TriggerEvent('viflare:clientReady')
