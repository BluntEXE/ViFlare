Config = {
    -- The release this file was written for. Lists from an older one are asked about on the phone.
    Release = '0.5.0',
    Key = 'UP', -- arrow up, the usual phone key
    NumberPrefix = '555',
    -- Admins (the viflare.update permission) can update ViFlare from Settings. false: never.
    Updates = true,
    -- An app shows only if it is true here, add-on apps included.
    Apps = { calls = true, camera = true, photos = true, contacts = true, messages = true, store = true, settings = true, notes = true, calculator = true, clock = true,
             shop = true, taxi = true },
    -- Written before a price in the Shop. Anything in the lists below can have one: price = 500. The Shop
    -- app shows once something does. Your money script takes payment: see docs/SHOP.md.
    Currency = '$',
    -- People standing close hear your side of a phone call, as they would in real life. false: only the
    -- player you rang hears you.
    CallsHeardNearby = true,
    -- Your microphone is open during a call, with a Mute button. false: players hold push-to-talk instead.
    CallsOpenMic = true,
    -- Discord roles players may ping when sharing a photo: { PD = 'role id' }. Empty: no Notify row.
    -- The webhook goes in server.cfg: set viflare_discord_webhook "https://discord.com/api/webhooks/..."
    PhotoPings = {},
    -- The home screen a player starts with, before they arrange their own. The dock holds up to five.
    -- A folder is { name = 'Tools', apps = { 'notes', 'calculator' } }. Apps not listed are added at the end.
    Home = {
        dock = { 'calls', 'messages', 'contacts', 'store', 'settings' },
        grid = {},
    },
    -- Add-on apps every player has already. The rest they get from the App Store.
    Preinstalled = {},
    Rate = { count = 20, seconds = 5 },
    -- Where pop-ups appear while the phone is put away, so they stay clear of your own screen items:
    -- 'top-left', 'top', 'top-right', 'bottom-left' or 'bottom-right'.
    Notifications = 'top-right',
    -- Show the small lock screen as soon as a player joins. false: nothing until they open the phone.
    StartMinimised = true,
    -- Keep the game's own phone from opening, as it usually shares the arrow up key.
    BlockGamePhone = true,
    -- Walk about with the phone open (not while typing).
    WalkWhileOpen = true,
    -- What players can pick in Settings. The first of each is the default.
    -- To add your own, drop the file in the folder and add a line here.
    Themes = {
        { id = 'default', name = 'Flare' },
        { id = 'neon', name = 'Neon' },           -- themes/neon.css
        { id = 'ocean', name = 'Ocean' },
        { id = 'forest', name = 'Forest' },
        { id = 'candy', name = 'Candy' },
        { id = 'gold', name = 'Gold' },
        { id = 'ember', name = 'Ember' },
        { id = 'slate', name = 'Slate' },
    },
    -- Seconds the phone stays hidden after the game says the player is in the world. Raise it if the
    -- world is still drawing when the phone appears.
    ShowDelay = 5,
    -- The ViFlare logo for about a second, the first time a player opens the phone. false: none.
    BootScreen = true,
    Wallpapers = {
        { id = 'sunset', name = 'Sunset', file = 'sunset.svg' },  -- wallpapers/sunset.svg
        { id = 'grid', name = 'Grid', file = 'grid.svg' },
        { id = 'flare', name = 'Flare', file = 'flare.svg' },
        { id = 'aurora', name = 'Aurora', file = 'aurora.svg' },
        { id = 'peaks', name = 'Peaks', file = 'peaks.svg' },
        { id = 'rain', name = 'Night rain', file = 'rain.svg' },
        { id = 'waves', name = 'Waves', file = 'waves.svg' },
        { id = 'dunes', name = 'Dunes', file = 'dunes.svg' },
        { id = 'contour', name = 'Contour', file = 'contour.svg' },
        { id = 'bloom', name = 'Bloom', file = 'bloom.svg' },
        { id = 'hive', name = 'Hive', file = 'hive.svg' },
    },
    -- Phone cases. 'none' is the bare phone; each other id is themes/case-<id>.css.
    -- All are free. To keep one for some players, add permission = 'viflare.case.gold' to its line and
    -- grant it in server.cfg: add_ace group.vip viflare.case.gold allow
    Cases = {
        { id = 'none', name = 'None' },
        { id = 'midnight', name = 'Midnight', group = 'Colours' },
        { id = 'coral', name = 'Coral', group = 'Colours' },
        { id = 'gold', name = 'Gold', group = 'Colours' },
        { id = 'carbon', name = 'Carbon', group = 'Materials' },
        { id = 'stripes', name = 'Stripes', group = 'Patterns' },
        { id = 'camo', name = 'Camo', group = 'Patterns' },
        { id = 'leather', name = 'Leather', group = 'Materials' },
        { id = 'clear', name = 'Clear', group = 'Clear and light' },
        { id = 'holo', name = 'Holo', group = 'Clear and light' },
        { id = 'rose-gold', name = 'Rose gold', group = 'Colours' },
        { id = 'titanium', name = 'Titanium', group = 'Materials' },
        { id = 'marble', name = 'Marble', group = 'Materials' },
        { id = 'walnut', name = 'Walnut', group = 'Materials' },
        { id = 'denim', name = 'Denim', group = 'Materials' },
        { id = 'tartan', name = 'Tartan', group = 'Patterns' },
        { id = 'checker', name = 'Checker', group = 'Patterns' },
        { id = 'hazard', name = 'Hazard', group = 'Patterns' },
        { id = 'leopard', name = 'Leopard', group = 'Patterns' },
        { id = 'sunset-fade', name = 'Sunset', group = 'Colours' },
        { id = 'neon-tube', name = 'Neon tube', group = 'Clear and light' },
        { id = 'polka', name = 'Polka', group = 'Patterns' },
        { id = 'bumper-coral', name = 'Bumper Coral', group = 'Bumpers' },
        { id = 'bumper-teal', name = 'Bumper Teal', group = 'Bumpers' },
        { id = 'bumper-lime', name = 'Bumper Lime', group = 'Bumpers' },
        { id = 'glow-cyan', name = 'Glow Cyan', group = 'Glow' },
        { id = 'glow-pink', name = 'Glow Pink', group = 'Glow' },
        { id = 'glow-lime', name = 'Glow Lime', group = 'Glow' },
    },
    -- The pop-up sound. An entry with no file is the built-in chime; 'none' is silent.
    Sounds = {
        { id = 'chime', name = 'Chime' },
        { id = 'bell', name = 'Bell', file = 'bell.ogg' },  -- sounds/bell.ogg
        { id = 'pop', name = 'Pop', file = 'pop.ogg' },
        { id = 'drop', name = 'Drop', file = 'drop.ogg' },
        { id = 'marimba', name = 'Marimba', file = 'marimba.ogg' },
        { id = 'pulse', name = 'Pulse', file = 'pulse.ogg' },
        { id = 'glass', name = 'Glass', file = 'glass.ogg' },
        { id = 'flare', name = 'Flare', file = 'flare.ogg' },
        { id = 'none', name = 'None' },
    },
    -- Network names shown in the status bar. Use made-up names, not real brands.
    Carriers = {
        { id = 'flare', name = 'FlareCell' },
        { id = 'tide', name = 'Tide' },
    },
    IconPacks = {
        { id = 'default', name = 'Colour' },
        { id = 'mono', name = 'Mono', ext = 'svg' },  -- icons/mono/<app id>.svg
        { id = 'outline', name = 'Outline', ext = 'svg' },
        { id = 'glow', name = 'Glow', ext = 'svg' },
    },
}
