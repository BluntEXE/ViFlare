-- A board your own scripts fill. A player takes a job; your script hears who, and finishes it when the work is done.
--
--   local id = exports['viflare-jobs']:AddJob({ title = 'Deliver to the docks', pay = '$400' })
--   exports['viflare-jobs']:RemoveJob(id)
--   AddEventHandler('viflare-jobs:taken', function(src, job) ... end)   -- job.id, job.title, job.pay
--   AddEventHandler('viflare-jobs:dropped', function(src, job) ... end) -- given up: it is back on the board
--   exports['viflare-jobs']:FinishJob(job.id)                           -- done: off the player's list
local jobs, last, nextId = {}, {}, 0
local held = {} -- number -> the jobs they took and have not finished

local function register()
    exports.viflare:RegisterApp({ id = 'jobs', name = 'Jobs', icon = 'icons/kit/job.svg', description = 'Find work', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local function words(v, max)
    if type(v) ~= 'string' then return nil end
    v = v:gsub('%c', ' '):match('^%s*(.-)%s*$')
    return v ~= '' and (utf8.len(v) or math.huge) <= max and v or nil
end

exports('AddJob', function(job)
    local title = type(job) == 'table' and words(job.title, 80)
    if not title or #jobs >= 30 then return nil end
    nextId = nextId + 1
    jobs[#jobs + 1] = { id = nextId, title = title, pay = words(job.pay, 16) or '' }
    return nextId
end)

local function remove(id)
    for i, job in ipairs(jobs) do
        if job.id == id then return table.remove(jobs, i) end
    end
end
exports('RemoveJob', function(id) return remove(id) ~= nil end)

exports('FinishJob', function(id)
    for _, list in pairs(held) do
        for i, job in ipairs(list) do
            if job.id == id then table.remove(list, i) return true end
        end
    end
    return false
end)

RegisterNetEvent('viflare-jobs:do', function(action, id)
    local src = source
    local number = exports.viflare:GetPlayerNumber(src)
    if not number then return end
    local mine = held[number] or {}
    held[number] = mine
    local note
    if action == 'drop' then
        for i, job in ipairs(mine) do
            if job.id == id then
                jobs[#jobs + 1] = table.remove(mine, i)
                TriggerEvent('viflare-jobs:dropped', src, job)
                break
            end
        end
    elseif action == 'take' then
        if #mine >= 3 then
            note = 'Finish or give up a job first'
        elseif last[src] and os.time() - last[src] < 10 then
            note = 'Wait a moment'
        else
            local job = remove(id)
            if job then
                last[src] = os.time()
                mine[#mine + 1] = job
                TriggerEvent('viflare-jobs:taken', src, job)
                note = 'Job taken: ' .. job.title
            else
                note = 'Someone else got that one'
            end
        end
    end
    TriggerClientEvent('viflare-jobs:list', src, { jobs = jobs, mine = mine, note = note })
end)
AddEventHandler('playerDropped', function() last[source] = nil end)
