-- The town paper. Who may print: add_ace group.admin news.writer allow
-- Your scripts can print too: exports['viflare-gazette']:AddStory({ headline = 'Bridge closed', body = 'Until noon.' })
local name = GetCurrentResourceName()
local saved = LoadResourceFile(name, 'state.json')
local stories = saved and json.decode(saved) or {} -- newest first
local nextId, last = 1, {}
for _, s in ipairs(stories) do nextId = math.max(nextId, s.id + 1) end

local function register()
    exports.viflare:RegisterApp({ id = 'gazette', name = 'News', icon = 'icons/kit/paper.svg', description = "The town's front page", api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local function line(s, max)
    if type(s) ~= 'string' then return nil end
    s = s:gsub('%c', ' '):match('^%s*(.-)%s*$')
    local len = utf8.len(s)
    if not len or len == 0 or len > max then return nil end
    return s
end

local function save() SaveResourceFile(name, 'state.json', json.encode(stories), -1) end

local function print_story(headline, body)
    headline, body = line(headline, 60), body == nil and '' or body == '' and '' or line(body, 400)
    if not headline or not body then return nil end
    local id = nextId
    nextId = id + 1
    table.insert(stories, 1, { id = id, headline = headline, body = body, at = os.time() })
    stories[21] = nil
    save()
    for _, p in ipairs(GetPlayers()) do
        exports.viflare:Notify(tonumber(p), { app = 'gazette', title = 'Extra! Extra!', text = headline })
    end
    return id
end
exports('AddStory', function(story) return type(story) == 'table' and print_story(story.headline, story.body) or nil end)

RegisterNetEvent('viflare-gazette:do', function(action, d)
    local src = source
    if not exports.viflare:GetPlayerNumber(src) then return end
    local writer, problem = IsPlayerAceAllowed(src, 'news.writer'), nil
    d = type(d) == 'table' and d or {}
    if action == 'post' and writer then
        if last[src] and os.time() - last[src] < 30 then problem = 'The presses are still warm. Try again shortly'
        elseif not print_story(d.headline, d.body) then problem = 'A story needs a headline'
        else last[src] = os.time() end
    elseif action == 'remove' and writer then
        for i = #stories, 1, -1 do
            if stories[i].id == d.id then table.remove(stories, i) end
        end
        save()
    end
    TriggerClientEvent('viflare-gazette:list', src, { stories = stories, writer = writer, problem = problem })
end)
AddEventHandler('playerDropped', function() last[source] = nil end)
