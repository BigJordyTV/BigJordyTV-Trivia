CREATE TABLE IF NOT EXISTS profiles (token TEXT PRIMARY KEY, name TEXT NOT NULL, questions TEXT NOT NULL DEFAULT '[]');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, rev INTEGER NOT NULL, state TEXT NOT NULL, updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS results (id TEXT PRIMARY KEY, token TEXT NOT NULL, name TEXT NOT NULL, correct INTEGER NOT NULL, attempts INTEGER NOT NULL, wins INTEGER NOT NULL, tournament_wins INTEGER NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS results_token ON results(token);
