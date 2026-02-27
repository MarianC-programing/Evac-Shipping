CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    firstName TEXT NOT NULL,
    lastName TEXT NOT NULL,
    phone TEXT NOT NULL,
    plan TEXT DEFAULT 'basic',
    mailboxId TEXT UNIQUE NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userId INTEGER NOT NULL,
    trackingId TEXT UNIQUE NOT NULL,
    description TEXT NOT NULL,
    weight REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'received',
    receivedDate TEXT NOT NULL,
    transitDate TEXT,
    arrivedDate TEXT,
    readyDate TEXT,
    deliveredDate TEXT,
    FOREIGN KEY (userId) REFERENCES users(id)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    createdAt TEXT NOT NULL DEFAULT (datetime('now'))
);
