Config = {
    Key = 'UP', -- arrow up, the usual phone key
    NumberPrefix = '555',
    -- Admins (the viflare.update permission) can update ViFlare from Settings. false: never.
    Updates = true,
    -- An app shows only if it is true here, add-on apps included.
    Apps = { calls = true, camera = true, photos = true, contacts = true, messages = true, store = true, settings = true, notes = true, calculator = true,
             taxi = true },
    -- People standing close hear your side of a phone call, as they would in real life. false: only the
    -- player you rang hears you.
    CallsHeardNearby = true,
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
    },
    -- The pop-up sound. An entry with no file is the built-in chime; 'none' is silent.
    Sounds = {
        { id = 'chime', name = 'Chime' },
        { id = 'bell', name = 'Bell', file = 'bell.ogg' },  -- sounds/bell.ogg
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
    },
}
