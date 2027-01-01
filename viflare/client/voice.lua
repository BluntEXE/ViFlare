-- Voice for a call: our microphone goes to the other player, and theirs plays at full volume however far away
-- they are. FasterMP does this on the server instead. A platform with neither keeps the call screen and has no sound.
Voice = { muted = false }
local TARGET = 30 -- a voice target slot other resources are unlikely to use
local talkingTo, sent

-- A target replaces plain nearby voice, so whoever stands close is added to it: they hear this side of the call.
local function listeners()
    local ids = Voice.muted and {} or { talkingTo }
    -- A config.lua from before this has no line for it.
    if Config.CallsHeardNearby == false then return ids end
    local me, here, range = PlayerId(), GetEntityCoords(PlayerPedId()), MumbleGetTalkerProximity()
    for _, player in ipairs(GetActivePlayers()) do
        local id = player ~= me and GetPlayerServerId(player)
        if id and id ~= talkingTo and #(GetEntityCoords(GetPlayerPed(player)) - here) <= range then ids[#ids + 1] = id end
    end
    table.sort(ids)
    return ids
end

-- Whether a call holds push-to-talk for the player, so they need not.
function Voice.open() return Config.CallsOpenMic ~= false and SetControlNormal ~= nil end

-- Muted with nobody near, there is no one left to send to, so the microphone itself goes off.
local silenced = false
local function silence(value)
    if value == silenced or not MumbleSetActive then return end
    silenced = value
    MumbleSetActive(not value)
end

function Voice.mute(on)
    if not MumbleSetVoiceTarget then
        Voice.muted = on
        return TriggerServerEvent('viflare:callMute', on)
    end
    if not talkingTo then return end
    Voice.muted, sent = on, nil
    Voice.update()
end

-- Again while a call lasts, as people come and go.
function Voice.update()
    if not talkingTo then return end
    local ids = listeners()
    local key = table.concat(ids, ',')
    if key == sent then return end
    sent = key
    MumbleClearVoiceTarget(TARGET)
    for _, id in ipairs(ids) do MumbleAddVoiceTargetPlayerByServerId(TARGET, id) end
    silence(Voice.muted and #ids == 0)
end

-- `other` is the server id of the player on the line, or nil when there is none.
function Voice.set(other)
    if not MumbleSetVoiceTarget then
        if not other then Voice.muted = false end
        return
    end
    if other == talkingTo then return end
    if talkingTo then
        MumbleSetVolumeOverrideByServerId(talkingTo, -1.0)
        MumbleSetVoiceTarget(0)
        MumbleClearVoiceTarget(TARGET)
    end
    talkingTo, sent, Voice.muted = other, nil, false
    silence(false)
    if other then
        Voice.update()
        MumbleSetVoiceTarget(TARGET)
        MumbleSetVolumeOverrideByServerId(other, 1.0)
        if Voice.open() then
            CreateThread(function()
                while talkingTo == other do
                    if not Voice.muted then SetControlNormal(0, 249, 1.0) end
                    Wait(0)
                end
            end)
        end
    end
end
