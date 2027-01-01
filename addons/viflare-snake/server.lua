-- The server's high score table, arcade style: three letters a player, their best only.
-- The phone reports its own score, so a player who edits their game can cheat it.
local name = GetCurrentResourceName()
local saved = LoadResourceFile(name, 'state.json')
local scores = saved and json.decode(saved) or {} -- best first: { number, tag, score }

local function register()
    exports.viflare:RegisterApp({ id = 'snake', name = 'Snake', icon = 'icons/kit/snake.svg', description = 'The old favourite, with a high score table', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local function add(number, tag, score)
    if type(tag) ~= 'string' or not tag:match('^%u%u?%u?$') or math.type(score) ~= 'integer' or score < 1 or score > 2000 then return end
    for i, s in ipairs(scores) do
        if s.number == number then
            if s.score >= score then return end
            table.remove(scores, i)
            break
        end
    end
    local at = 1
    while scores[at] and scores[at].score >= score do at = at + 1 end
    table.insert(scores, at, { number = number, tag = tag, score = score })
    scores[11] = nil
    SaveResourceFile(name, 'state.json', json.encode(scores), -1)
end

RegisterNetEvent('viflare-snake:do', function(action, d)
    local src = source
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return end
    d = type(d) == 'table' and d or {}
    if action == 'score' then add(number, d.tag, d.score) end
    -- Numbers stay on the server: the table shows letters only.
    local out = {}
    for i, s in ipairs(scores) do out[i] = { tag = s.tag, score = s.score, mine = s.number == number } end
    TriggerClientEvent('viflare-snake:list', src, { scores = out })
end)
