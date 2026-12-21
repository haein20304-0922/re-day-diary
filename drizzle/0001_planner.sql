CREATE TABLE plans(id TEXT PRIMARY KEY, created TEXT NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE versions(id TEXT PRIMARY KEY, planId TEXT NOT NULL REFERENCES plans(id), title TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, priority INTEGER NOT NULL, success TEXT NOT NULL, minutes INTEGER NOT NULL, improvement TEXT NOT NULL, saved TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE tasks(id TEXT PRIMARY KEY, planId TEXT NOT NULL REFERENCES plans(id), title TEXT NOT NULL, due TEXT NOT NULL, priority INTEGER NOT NULL, tag TEXT NOT NULL, minutes INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE logs(id TEXT PRIMARY KEY, taskId TEXT NOT NULL REFERENCES tasks(id), start TEXT NOT NULL, end TEXT NOT NULL, minutes INTEGER NOT NULL, reason TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE completions(taskId TEXT PRIMARY KEY REFERENCES tasks(id), saved TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE reviews(planId TEXT PRIMARY KEY REFERENCES plans(id), note TEXT NOT NULL, next TEXT NOT NULL, saved TEXT NOT NULL);
