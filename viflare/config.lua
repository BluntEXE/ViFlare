Config = {
    Key = 'UP', -- arrow up, the usual phone key
    NumberPrefix = '555',
    -- An app shows only if it is true here, add-on apps included.
    Apps = { contacts = true, messages = true, store = true, settings = true, taxi = true },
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
    Wallpapers = {
        { id = 'sunset', name = 'Sunset', file = 'sunset.svg' },  -- wallpapers/sunset.svg
        { id = 'grid', name = 'Grid', file = 'grid.svg' },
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
