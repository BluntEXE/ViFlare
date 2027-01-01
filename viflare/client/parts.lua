-- FasterMP refuses a message over 32 KB between the game and the phone page, and a picture
-- is several times that. Longer ones cross in pieces. Nothing here runs elsewhere.
if not (GetGameName and GetGameName() == 'sixm') then return end

-- A piece is sent inside more JSON, which can double it.
local PIECE, WHOLE = 12000, 30000
local send, register = SendNUIMessage, RegisterNUICallback
local count, incoming, handlers = 0, {}, {}
local queue, pumping = {}, false

-- FasterMP drops messages past 32 waiting for the page, so a few go out each frame.
local function push(piece)
    queue[#queue + 1] = piece
    if pumping then return end
    pumping = true
    CreateThread(function()
        while queue[1] do
            for _ = 1, 8 do
                if not queue[1] then break end
                send(table.remove(queue, 1))
            end
            Wait(0)
        end
        pumping = false
    end)
end

local function split(text)
    count = count + 1
    local i = 1
    while i <= #text do
        local j = math.min(i + PIECE - 1, #text)
        -- Never cut inside a UTF-8 character: its later bytes are 128 to 191.
        while j < #text and text:byte(j + 1) >= 128 and text:byte(j + 1) < 192 do j = j - 1 end
        push({ type = 'part', id = count, s = text:sub(i, j), last = j == #text })
        i = j + 1
    end
    return count
end

function SendNUIMessage(message)
    -- The page splits what it sends only once told that this end joins pieces.
    if message.type == 'open' then message.pieces = true end
    local text = json.encode(message)
    if #text <= WHOLE then return send(message) end
    split(text)
end

local function wrap(cb)
    return function(value)
        local text = json.encode(value or {})
        if #text <= WHOLE then return cb(value) end
        cb({ viflarePart = split(text) })
    end
end

function RegisterNUICallback(name, fn)
    handlers[name] = fn
    register(name, function(data, cb) fn(data, wrap(cb)) end)
end

register('part', function(d, cb)
    incoming[d.id] = (incoming[d.id] or '') .. d.s
    if not d.last then return cb({}) end
    local body = json.decode(incoming[d.id])
    incoming[d.id] = nil
    handlers.app(body, wrap(cb))
end)
