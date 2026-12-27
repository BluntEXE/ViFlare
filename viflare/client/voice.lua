-- Voice for a call: our microphone goes to the other player, and theirs plays at full volume however far away
-- they are. A platform without these natives keeps the call screen and has no sound.
Voice = {}
local TARGET = 30 -- a voice target slot other resources are unlikely to use
local talkingTo, sent

-- A target replaces plain nearby voice, so whoever stands close is added to it: they hear this side of the call.
local function listeners()
    local ids = { talkingTo }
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

-- Again while a call lasts, as people come and go.
function Voice.update()
    if not talkingTo then return end
    local ids = listeners()
    local key = table.concat(ids, ',')
    if key == sent then return end
    sent = key
    MumbleClearVoiceTarget(TARGET)
    for _, id in ipairs(ids) do MumbleAddVoiceTargetPlayerByServerId(TARGET, id) end
end

-- `other` is the server id of the player on the line, or nil when there is none.
function Voice.set(other)
    if other == talkingTo or not MumbleSetVoiceTarget then return end
    if talkingTo then
        MumbleSetVolumeOverrideByServerId(talkingTo, -1.0)
        MumbleSetVoiceTarget(0)
        MumbleClearVoiceTarget(TARGET)
    end
    talkingTo, sent = other, nil
    if other then
        Voice.update()
        MumbleSetVoiceTarget(TARGET)
        MumbleSetVolumeOverrideByServerId(other, 1.0)
    end
end
