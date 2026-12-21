CREATE TABLE accounts (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, verifier TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0, diary TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX session_owner ON sessions(owner);
