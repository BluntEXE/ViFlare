# The Shop

Sell phone cases, themes, wallpapers, icon packs and sounds for your server's money. The Shop app appears once something has a price. Until then everything is free and nothing changes.

ViFlare never handles money. It asks your money script to charge the player, and waits to be told it did.

## 1. Set prices

In `config.lua`, give any line a price:

```lua
{ id = 'leather', name = 'Leather', group = 'Materials', price = 500 },
```

`Currency = '$'` is what is written before it. The first line of each list is the default and is always free.

If you upgraded from an older ViFlare, open **Settings**, then **New in ViFlare**, and choose **Shop** for a group and type a price. You need the `viflare.update` permission.

## 2. Charge the player

Put this in a server script of yours, with your money script's own call:

```lua
AddEventHandler('viflare:purchase', function(src, item)
    -- item.kind: 'case', 'theme', 'wallpaper', 'icons' or 'sound'
    -- item.id, item.name, item.price
    if YourMoney.take(src, item.price) then
        exports.viflare:Unlock(src, item.kind, item.id)
    else
        exports.viflare:Notify(src, { app = 'shop', title = 'Shop', text = 'Not enough money' })
    end
end)
```

Call `Unlock` only after the money is taken. `item.price` comes from your settings, never from the player's phone, so it cannot be edited.

A second press within 30 seconds is ignored, so nobody is charged twice while your script is still working.

## What a player keeps

A purchase is saved against the player's number and lasts across restarts. You can also call `Unlock` without a sale, for a reward or a VIP gift.

Raising a price or turning a group off does not erase what was bought. Something turned off is hidden until you turn it on again.
