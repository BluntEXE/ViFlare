-- Who may send invoices from the phone, in server.cfg: add_ace group.mechanic invoice.send allow
--
-- This app never touches money. Pressing Pay raises an event for your money script, which takes
-- the money and then says so:
--   AddEventHandler('viflare-invoices:pay', function(src, invoice)     -- invoice.id, .amount, .reason, .from
--       if yourMoney.take(src, invoice.amount) then exports['viflare-invoices']:MarkPaid(invoice.id) end
--   end)
-- Scripts can bill too, for fines and the like: exports['viflare-invoices']:AddInvoice(number, amount, reason, from)

local function register()
    exports.viflare:RegisterApp({ id = 'invoices', name = 'Invoices', icon = 'icons/kit/bank.svg', description = 'Send and pay bills', api = 1 })
end
AddEventHandler('viflare:ready', register)
register()

local state = json.decode(LoadResourceFile(GetCurrentResourceName(), 'state.json') or '{}') or {}
local bills, nextId = state.bills or {}, state.nextId or 0
local asked, last = {}, {}

local function save()
    SaveResourceFile(GetCurrentResourceName(), 'state.json', json.encode({ bills = bills, nextId = nextId }), -1)
end

local function owed(number)
    local out = {}
    for _, b in ipairs(bills) do
        if b.to == number then out[#out + 1] = b end
    end
    return out
end

local function add(number, amount, reason, from)
    if type(number) ~= 'string' or not number:match('^%d%d%d%-%d%d%d%d$') then return nil end
    if math.type(amount) ~= 'integer' or amount < 1 or amount > 1000000 then return nil end
    if type(reason) ~= 'string' then return nil end
    reason = reason:gsub('%c', ' '):match('^%s*(.-)%s*$')
    if reason == '' or (utf8.len(reason) or math.huge) > 60 then return nil end
    if #owed(number) >= 10 then return nil, 'They already have 10 unpaid bills' end
    nextId = nextId + 1
    bills[#bills + 1] = { id = nextId, to = number, amount = amount, reason = reason, from = tostring(from or '') }
    save()
    local src = exports.viflare:GetPlayerByNumber(number)
    if src then exports.viflare:Notify(src, { app = 'invoices', title = 'New invoice', text = ('$%d: %s'):format(amount, reason) }) end
    return nextId
end
exports('AddInvoice', add)

local function view(src, note)
    local number = exports.viflare:GetPlayerNumber(src)
    return { bills = number and owed(number) or {}, sender = IsPlayerAceAllowed(src, 'invoice.send'), note = note }
end

exports('MarkPaid', function(id)
    for i, b in ipairs(bills) do
        if b.id == id then
            table.remove(bills, i)
            asked[id] = nil
            save()
            -- A money script can answer late, after the list was last sent: send it again.
            local payer = exports.viflare:GetPlayerByNumber(b.to)
            if payer then TriggerClientEvent('viflare-invoices:list', payer, view(payer)) end
            local sender = exports.viflare:GetPlayerByNumber(b.from)
            if sender then
                exports.viflare:Notify(sender, { app = 'invoices', title = 'Invoice paid', text = ('$%d from %s'):format(b.amount, b.to) })
            end
            return true
        end
    end
    return false
end)

RegisterNetEvent('viflare-invoices:do', function(action, data)
    local src, note = source, nil
    data = type(data) == 'table' and data or {}
    local number = exports.viflare:GetPlayerNumber(src)
    if action == 'send' then
        if not IsPlayerAceAllowed(src, 'invoice.send') or not number then
            note = 'You cannot send invoices'
        elseif last[src] and os.time() - last[src] < 5 then
            note = 'Wait a moment'
        else
            last[src] = os.time()
            local id, why = add(data.number, data.amount, data.reason, number)
            note = id and (exports.viflare:GetPlayerByNumber(data.number) and 'Invoice sent' or 'Sent, but nobody online has that number. Check it')
                or why or 'Check the number, amount and reason'
        end
    elseif action == 'pay' then
        for _, b in ipairs(bills) do
            if b.id == data.id and b.to == number then
                if asked[b.id] and os.time() - asked[b.id] < 30 then
                    note = 'Already being paid'
                else
                    asked[b.id], note = os.time(), 'Payment asked for'
                    TriggerEvent('viflare-invoices:pay', src, { id = b.id, amount = b.amount, reason = b.reason, from = b.from })
                end
                break
            end
        end
    end
    TriggerClientEvent('viflare-invoices:list', src, view(src, note))
end)
AddEventHandler('playerDropped', function() last[source] = nil end)
