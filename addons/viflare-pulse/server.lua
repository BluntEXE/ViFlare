-- A small social network: profiles, posts, replies, likes, reposts, follows, trending tags and alerts. Kept in state.json across restarts.
-- A photo on a post is a copy of one of the player's own, kept in photo-<post>.txt.
-- A profile belongs to a phone number; the number itself is never sent to a phone.
-- Staff delete any post: add_ace group.admin pulse.staff allow
-- Your scripts hear every post, and reports on 'viflare-pulse:reported', for moderation: AddEventHandler('viflare-pulse:posted', function(src, post) end)
local KEEP, SHOWN, ALERTS, COLOURS, TRENDS, TREND_AGE = 200, 50, 20, 6, 10, 24 * 60 * 60

local function register()
    exports.viflare:RegisterApp({ id = 'pulse', name = 'Pulse', icon = 'icons/kit/pulse.svg', description = 'What the city is saying', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local state = json.decode(LoadResourceFile(GetCurrentResourceName(), 'state.json') or '{}') or {}
local profiles, posts, alerts = state.profiles or {}, state.posts or {}, state.alerts or {} -- posts: newest first
local follows = state.follows or {} -- follows[a][b]: a follows b
local nextId = state.nextId or 0
local last, fetched = {}, {}

local function save()
    SaveResourceFile(GetCurrentResourceName(), 'state.json', json.encode({ profiles = profiles, posts = posts, alerts = alerts, follows = follows, nextId = nextId }), -1)
end

local function words(v, max)
    if type(v) ~= 'string' then return nil end
    v = v:gsub('%c', ' '):match('^%s*(.-)%s*$')
    return v ~= '' and (utf8.len(v) or math.huge) <= max and v or nil
end

local function isStaff(src) return IsPlayerAceAllowed(src, 'pulse.staff') end

local function find(id)
    for i, p in ipairs(posts) do
        if p.id == id then return p, i end
    end
end

local function keepPhoto(id, data)
    SaveResourceFile(GetCurrentResourceName(), 'photo-' .. id .. '.txt', data, -1)
end

local function size(set)
    local n = 0
    for _ in pairs(set) do n = n + 1 end
    return n
end

local function byHandle(handle)
    for number, p in pairs(profiles) do
        if p.handle == handle then return number, p end
    end
end

-- A post goes with its replies and any alert about either.
local function drop(id)
    local gone = { [id] = true }
    for i = #posts, 1, -1 do
        local p = posts[i]
        if p.id == id or p.to == id then
            if p.photo then keepPhoto(p.id, '') end
            gone[p.id] = true
            table.remove(posts, i)
        end
    end
    for _, list in pairs(alerts) do
        for i = #list, 1, -1 do
            if gone[list[i].post] then table.remove(list, i) end
        end
    end
end

local function alert(number, kind, by, post, text)
    local list = alerts[number] or {}
    alerts[number] = list
    table.insert(list, 1, { kind = kind, by = by, post = post, text = text, at = os.time(), new = true })
    list[ALERTS + 1] = nil
end

local function card(src, me, p, staff)
    local who = profiles[p.by] or {}
    local replies = 0
    for _, other in ipairs(posts) do
        if other.to == p.id then replies = replies + 1 end
    end
    return { id = p.id, name = who.name, handle = who.handle, colour = who.colour, text = p.text, age = os.time() - p.at,
             photo = p.photo, likes = size(p.likes), liked = p.likes[me] == true, reposts = size(p.reposts or {}), reposted = (p.reposts or {})[me] ~= nil, replies = replies, mine = p.by == me, edited = p.edited,
             reports = staff and size(p.reports) > 0 and size(p.reports) or nil }
end

local function tagsIn(text)
    local set = {}
    for tag in text:gmatch('#([%w_]+)') do set[tag:lower()] = true end
    return set
end

-- Tags from the last day, by how many different people used them, so one person cannot push a tag up alone.
local function trending()
    local people = {}
    for _, p in ipairs(posts) do
        if os.time() - p.at < TREND_AGE then
            for tag in pairs(tagsIn(p.text)) do
                people[tag] = people[tag] or {}
                people[tag][p.by] = true
            end
        end
    end
    local out = {}
    for tag, set in pairs(people) do out[#out + 1] = { tag = tag, people = size(set) } end
    table.sort(out, function(a, b)
        if a.people ~= b.people then return a.people > b.people end
        return a.tag < b.tag
    end)
    for i = #out, TRENDS + 1, -1 do out[i] = nil end
    return out
end

-- Posts written or reposted by these people, newest of either first.
local function timeline(who)
    local found = {}
    for _, p in ipairs(posts) do
        if not p.to then
            local at, by = who[p.by] and p.at, nil
            for number, when in pairs(p.reposts or {}) do
                if who[number] and (not at or when > at) then at, by = when, number end
            end
            if at then found[#found + 1] = { p = p, at = at, by = by } end
        end
    end
    table.sort(found, function(a, b)
        if a.at ~= b.at then return a.at > b.at end
        return a.p.id > b.p.id
    end)
    return found
end

-- What the phone is looking at decides what it is sent.
local function view(src, me, data, note)
    local staff, screen = isStaff(src), data.view
    local out = { view = screen or 'home', note = note, staff = staff, posts = {}, replies = {}, alerts = {}, tags = {}, unread = 0 }
    local mine = profiles[me]
    out.me = mine and { name = mine.name, handle = mine.handle, bio = mine.bio, colour = mine.colour }
    if screen == 'post' then
        local p = find(data.at)
        if p then
            out.post = card(src, me, p, staff)
            for i = #posts, 1, -1 do
                if posts[i].to == p.id then out.replies[#out.replies + 1] = card(src, me, posts[i], staff) end
            end
        end
    elseif screen == 'alerts' then
        for i, a in ipairs(alerts[me] or {}) do
            local who = profiles[a.by] or {}
            local answered = a.kind == 'reply' and find(a.post)
            out.alerts[i] = { kind = a.kind, post = a.post, text = a.text, age = os.time() - a.at, new = a.new,
                              name = who.name, handle = who.handle, colour = who.colour,
                              quote = answered and (answered.text ~= '' and answered.text or 'Photo') or nil }
            a.new = nil
        end
        save()
    elseif screen == 'trending' then
        out.tags = trending()
    else
        local number, who = me, mine
        if screen == 'profile' and data.who then number, who = byHandle(data.who) end
        local list = {}
        if screen == 'following' then
            local set = { [me] = true }
            for other in pairs(follows[me] or {}) do set[other] = true end
            list = timeline(set)
        elseif screen == 'profile' then
            if number then list = timeline({ [number] = true }) end
        else
            for _, p in ipairs(posts) do
                if not p.to and (screen ~= 'tag' or tagsIn(p.text)[data.who]) then list[#list + 1] = { p = p } end
            end
        end
        for i = 1, math.min(#list, SHOWN) do
            local c = card(src, me, list[i].p, staff)
            c.by = list[i].by and (profiles[list[i].by] or {}).name
            out.posts[i] = c
        end
        if screen == 'tag' then out.tag = data.who end
        if screen == 'profile' and who then
            local followers, count = 0, 0
            for _, set in pairs(follows) do
                if set[number] then followers = followers + 1 end
            end
            for _, p in ipairs(posts) do
                if not p.to and p.by == number then count = count + 1 end
            end
            out.profile = { name = who.name, handle = who.handle, bio = who.bio, colour = who.colour, mine = number == me, count = count,
                            followers = followers, follows = size(follows[number] or {}), following = (follows[me] or {})[number] == true }
        end
    end
    for _, a in ipairs(alerts[me] or {}) do
        if a.new then out.unread = out.unread + 1 end
    end
    return out
end

local function setProfile(me, d)
    local name = words(d.name, 20)
    local handle = type(d.handle) == 'string' and d.handle:gsub('^@', ''):lower() or ''
    local bio = d.bio == nil and '' or words(d.bio, 100) or (d.bio == '' and '') or nil
    if not name then return 'Add a name' end
    if not handle:match('^[a-z0-9_]+$') or #handle < 3 or #handle > 15 then return 'Handle: 3 to 15 letters, numbers or _' end
    if not bio then return 'Keep your bio under 100 characters' end
    local owner = byHandle(handle)
    if owner and owner ~= me then return 'That handle is taken' end
    local colour = math.type(d.colour) == 'integer' and d.colour >= 1 and d.colour <= COLOURS and d.colour or 1
    profiles[me] = { name = name, handle = handle, bio = bio, colour = colour }
    save()
end

local function publish(src, me, d)
    local photo
    if d.photo ~= nil and not d.to then
        photo = math.type(d.photo) == 'integer' and exports.viflare:GetPhoto(src, d.photo)
        if not photo then return 'That photo is gone' end
    end
    local text = words(d.text, 240) or (photo and (d.text == nil or d.text == '') and '')
    if not text then return 'Say something, up to 240 characters' end
    local parent = d.to and find(d.to)
    if d.to and (not parent or parent.to) then return 'That post is gone' end
    local wait = parent and 10 or 30
    if last[me] and os.time() - last[me] < wait then return 'Wait a little before posting again' end
    last[me], nextId = os.time(), nextId + 1
    if photo then keepPhoto(nextId, photo) end
    table.insert(posts, 1, { photo = photo and true or nil, id = nextId, to = parent and parent.id, by = me, text = text, at = os.time(), likes = {}, reports = {} })
    while #posts > KEEP do drop(posts[#posts].id) end
    if parent and parent.by ~= me then
        alert(parent.by, 'reply', me, parent.id, text)
        local them = exports.viflare:GetPlayerByNumber(parent.by)
        if them then exports.viflare:Notify(them, { app = 'pulse', title = '@' .. profiles[me].handle .. ' replied', text = text }) end
    end
    save()
    TriggerEvent('viflare-pulse:posted', src, { id = nextId, name = profiles[me].name, text = text })
end

local edited = {}
-- The words only; a photo stays with its post. A reported post stays as staff were asked to look at it.
local function rewrite(src, me, d)
    local p = find(d.id)
    if not p or p.by ~= me then return 'That post is gone' end
    if next(p.reports) then return "This post can't be edited. Delete it and post again" end
    local text = words(d.text, 240) or (p.photo and (d.text == nil or d.text == '') and '')
    if not text then return 'Say something, up to 240 characters' end
    if text == p.text then return end
    if edited[me] and os.time() - edited[me] < 10 then return 'Wait a little before editing again' end
    edited[me], p.text, p.edited = os.time(), text, true
    save()
    TriggerEvent('viflare-pulse:posted', src, { id = p.id, name = profiles[me].name, text = text, edited = true })
end

local function like(me, p)
    p.likes[me] = not p.likes[me] or nil
    p.told = p.told or {}
    if p.likes[me] and p.by ~= me and not p.told[me] then
        p.told[me] = true
        alert(p.by, 'like', me, p.to or p.id, p.text ~= '' and p.text or 'Photo')
    end
    save()
end

-- Tell someone once, however often the other person taps.
local function tell(number, kind, by, post, text, told, phrase)
    if told[by] then return end
    told[by] = true
    alert(number, kind, by, post, text ~= '' and text or 'Photo')
    local them = exports.viflare:GetPlayerByNumber(number)
    if them and phrase then exports.viflare:Notify(them, { app = 'pulse', title = '@' .. profiles[by].handle .. phrase, text = text }) end
end

local function repost(me, p)
    if p.by == me or p.to then return end
    p.reposts = p.reposts or {}
    if p.reposts[me] then
        p.reposts[me] = nil
    else
        p.reposts[me] = os.time()
        p.shared = p.shared or {}
        tell(p.by, 'repost', me, p.id, p.text, p.shared)
    end
    save()
end

local told = {} -- follow alerts already sent since the last restart
local function follow(me, handle)
    local number = byHandle(handle)
    if not number or number == me then return end
    follows[me] = follows[me] or {}
    if follows[me][number] then
        follows[me][number] = nil
    else
        follows[me][number] = true
        told[number] = told[number] or {}
        tell(number, 'follow', me, nil, profiles[me].bio or '', told[number], ' followed you')
    end
    save()
end

local function report(src, me, p)
    if p.by == me then return end
    if not p.reports[me] then
        p.reports[me] = true
        save()
        TriggerEvent('viflare-pulse:reported', src, { id = p.id, name = (profiles[p.by] or {}).name, text = p.text })
        for _, id in ipairs(GetPlayers()) do
            local player = tonumber(id)
            if isStaff(player) then exports.viflare:Notify(player, { app = 'pulse', title = 'Pulse report', text = p.text }) end
        end
    end
    return 'Reported. Staff will look'
end

RegisterNetEvent('viflare-pulse:do', function(action, data)
    local src, note, sent = source, nil, nil
    data = type(data) == 'table' and data or {}
    local me = exports.viflare:GetPlayerNumber(src)
    if not me then return end
    if action == 'photo' then
        local p = find(data.id)
        local used = fetched[me]
        if not used or os.time() - used.since >= 10 then
            used = { since = os.time(), n = 0 }
            fetched[me] = used
        end
        if p and p.photo and used.n < 60 then
            used.n = used.n + 1
            TriggerLatentClientEvent('viflare-pulse:photo', src, 500000, { id = p.id, data = LoadResourceFile(GetCurrentResourceName(), 'photo-' .. p.id .. '.txt') })
        end
        return
    end
    if action == 'profile' then
        note = setProfile(me, data)
        sent = not note
    elseif action == 'post' or action == 'like' or action == 'repost' or action == 'follow' or action == 'report' then
        if not profiles[me] then
            note = 'Set up your profile first'
        elseif action == 'post' then
            note = publish(src, me, data)
            sent = not note
        elseif action == 'follow' then
            follow(me, data.who)
        else
            local p = find(data.id)
            if p and action == 'like' then like(me, p)
            elseif p and action == 'repost' then repost(me, p)
            elseif p then note = report(src, me, p) end
        end
    elseif action == 'edit' then
        note = rewrite(src, me, data)
        sent = not note
    elseif action == 'remove' then
        local p = find(data.id)
        if p and (p.by == me or isStaff(src)) then
            drop(p.id)
            save()
        end
    end
    local out = view(src, me, data, note)
    out.sent = sent
    TriggerClientEvent('viflare-pulse:list', src, out)
end)
