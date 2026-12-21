CREATE TABLE subscriptions (
  uid TEXT NOT NULL,
  id TEXT NOT NULL,
  subscription TEXT NOT NULL,
  PRIMARY KEY (uid, id)
);
CREATE TABLE reminders (
  uid TEXT NOT NULL,
  card_id TEXT NOT NULL,
  todo_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  text TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  lease TEXT,
  lease_until INTEGER NOT NULL DEFAULT 0,
  sent_ids TEXT NOT NULL DEFAULT '[]',
  PRIMARY KEY (uid, card_id, todo_id)
);
CREATE INDEX reminders_due ON reminders(due_at, lease_until);
