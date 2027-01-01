-- The game's side of the camera. The page draws the viewfinder itself.
Camera = {}
local cam, zoom = nil, 1.0
-- Where the camera points, in radians, counted from the way the player faces.
local yaw, pitch = 0.0, 0.0
-- Where the drag has asked it to point. It glides there: the mouse's updates arrive far less often than frames.
local toYaw, toPitch = 0.0, 0.0
-- The rear lens: at eye height, far enough ahead of the face not to see it from inside.
local EYES, AHEAD = 0.65, 0.35

local function drop()
    if not cam then return end
    RenderScriptCams(false, false, 0, true, false)
    DestroyCam(cam, false)
    cam = nil
end

function Camera.stop()
    drop()
    zoom = 1.0
end

-- Zoom narrows the lens (half the width at 2x) and 0.5x widens it.
local function lens(base)
    return math.deg(2 * math.atan(math.tan(math.rad(base) / 2) / zoom))
end

local function facing()
    local ped = PlayerPedId()
    local at, ahead = GetEntityCoords(ped, true), GetOffsetFromEntityInWorldCoords(ped, 0.0, 1.0, 0.0)
    return math.atan(at.x - ahead.x, ahead.y - at.y)
end

-- Through the player's eyes.
local function place(mine)
    local glide = math.min(1.0, GetFrameTime() * 14)
    yaw, pitch = yaw + (toYaw - yaw) * glide, pitch + (toPitch - pitch) * glide
    local at = GetEntityCoords(PlayerPedId(), true)
    local turn = facing() + yaw
    local flat = math.cos(pitch)
    local x, y, z = -math.sin(turn) * flat, math.cos(turn) * flat, math.sin(pitch)
    local ex, ey, ez = at.x - math.sin(turn) * AHEAD, at.y + math.cos(turn) * AHEAD, at.z + EYES
    SetCamCoord(mine, ex, ey, ez)
    PointCamAtCoord(mine, ex + x, ey + y, ez + z)
    SetCamFov(mine, lens(60.0))
end

-- A scripted camera, moved every frame for as long as it is the current one.
local function start()
    yaw, pitch, toYaw, toPitch = 0.0, 0.0, 0.0, 0.0
    -- VI:MP names it CreateCamera and takes a hash; FasterMP has FiveM's CreateCam.
    local mine = CreateCamera and CreateCamera(GetHashKey('DEFAULT_SCRIPTED_CAMERA'), true)
        or CreateCam('DEFAULT_SCRIPTED_CAMERA', true)
    cam = mine
    place(mine)
    RenderScriptCams(true, false, 0, true, false)
    CreateThread(function()
        while cam == mine do
            place(mine)
            Wait(0)
        end
    end)
end

function Camera.request(name, data, cb)
    if name == 'open' then
        if not cam then start() end
    elseif name == 'zoom' then
        zoom = math.max(0.5, math.min(4.0, tonumber(data.zoom) or 1.0))
    elseif name == 'turn' and cam then
        -- Dragging the viewfinder, in pixels: right turns right, down looks down.
        local x, y = (tonumber(data.x) or 0) * 0.006, (tonumber(data.y) or 0) * 0.006
        toYaw, toPitch = toYaw - x, math.max(-1.1, math.min(0.9, toPitch - y))
    elseif name == 'snap' then
        if TakeVimpScreenshot then
            return TakeVimpScreenshot({ width = 1920, quality = 0.85 }, function(shot, err)
                cb(shot and { data = shot } or { error = tostring(err) })
            end)
        end
        -- FasterMP: the game's frame as a PNG, ready some frames after it is asked for.
        if not (phone and phone.photo and phone.photo(960)) then return cb({ error = 'unavailable' }) end
        return CreateThread(function()
            local png, why
            repeat
                Wait(0)
                png, why = phone.photo_poll()
            until png or why
            cb(png and { data = 'data:image/png;base64,' .. png } or { error = tostring(why) })
        end)
    elseif name == 'save' then
        TriggerLatentServerEvent('viflare:photoSave', 500000, data.data, data.thumb)
    elseif name == 'close' then
        Camera.stop()
    end
    cb({})
end
