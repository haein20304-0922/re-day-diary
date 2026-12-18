CREATE TABLE goal_checks(planId TEXT PRIMARY KEY REFERENCES plans(id), saved TEXT NOT NULL);
