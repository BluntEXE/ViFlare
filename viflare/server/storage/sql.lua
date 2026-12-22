SQL_SCHEMA = {
    'CREATE TABLE IF NOT EXISTS viflare_accounts (identifier TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE)',
    'CREATE TABLE IF NOT EXISTS viflare_contacts (owner TEXT NOT NULL, number TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY (owner, number))',
    'CREATE TABLE IF NOT EXISTS viflare_messages (id INTEGER PRIMARY KEY, sender TEXT NOT NULL, recipient TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, hid_sender INTEGER NOT NULL DEFAULT 0, hid_recipient INTEGER NOT NULL DEFAULT 0)',
    'CREATE TABLE IF NOT EXISTS viflare_blocked (owner TEXT NOT NULL, number TEXT NOT NULL, PRIMARY KEY (owner, number))',
    'CREATE TABLE IF NOT EXISTS viflare_settings (identifier TEXT PRIMARY KEY, mode TEXT NOT NULL, theme TEXT NOT NULL, wallpaper TEXT NOT NULL, icons TEXT NOT NULL, carrier TEXT NOT NULL, frost INTEGER NOT NULL DEFAULT 0, dnd INTEGER NOT NULL DEFAULT 0, layout TEXT NOT NULL DEFAULT \'\')',
    'CREATE TABLE IF NOT EXISTS viflare_apps (identifier TEXT NOT NULL, app TEXT NOT NULL, PRIMARY KEY (identifier, app))',
}

local COLS = 'id, sender, recipient, body, created_at, seen'

SQL = {
    numberOf = 'SELECT number FROM viflare_accounts WHERE identifier = ?',
    identifierOf = 'SELECT identifier FROM viflare_accounts WHERE number = ?',
    createAccount = 'INSERT INTO viflare_accounts (identifier, number) VALUES (?, ?)',
    contacts = 'SELECT number, name FROM viflare_contacts WHERE owner = ? ORDER BY name',
    saveContact = 'REPLACE INTO viflare_contacts (owner, number, name) VALUES (?, ?, ?)',
    deleteContact = 'DELETE FROM viflare_contacts WHERE owner = ? AND number = ?',
    saveMessage = 'INSERT INTO viflare_messages (id, sender, recipient, body, created_at) VALUES (?, ?, ?, ?, ?)',
    lastMessage = 'SELECT MAX(id) FROM viflare_messages',
    conversation = 'SELECT ' .. COLS .. ' FROM viflare_messages WHERE (sender = ? AND recipient = ? AND hid_sender = 0) OR (sender = ? AND recipient = ? AND hid_recipient = 0) ORDER BY id DESC LIMIT 100',
    recent = 'SELECT ' .. COLS .. ' FROM viflare_messages WHERE (sender = ? AND hid_sender = 0) OR (recipient = ? AND hid_recipient = 0) ORDER BY id DESC LIMIT 500',
    markSeen = 'UPDATE viflare_messages SET seen = 1 WHERE recipient = ? AND sender = ?',
    look = 'SELECT mode, theme, wallpaper, icons, carrier, frost, dnd, layout FROM viflare_settings WHERE identifier = ?',
    unread = 'SELECT COUNT(*) FROM viflare_messages WHERE recipient = ? AND seen = 0 AND hid_recipient = 0',
    hideSent = 'UPDATE viflare_messages SET hid_sender = 1 WHERE sender = ? AND recipient = ?',
    hideReceived = 'UPDATE viflare_messages SET hid_recipient = 1, seen = 1 WHERE recipient = ? AND sender = ?',
    isBlocked = 'SELECT 1 FROM viflare_blocked WHERE owner = ? AND number = ?',
    block = 'REPLACE INTO viflare_blocked (owner, number) VALUES (?, ?)',
    unblock = 'DELETE FROM viflare_blocked WHERE owner = ? AND number = ?',
    installed = 'SELECT app FROM viflare_apps WHERE identifier = ?',
    install = 'REPLACE INTO viflare_apps (identifier, app) VALUES (?, ?)',
    uninstall = 'DELETE FROM viflare_apps WHERE identifier = ? AND app = ?',
    saveLook = 'REPLACE INTO viflare_settings (identifier, mode, theme, wallpaper, icons, carrier, frost, dnd, layout) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
}
