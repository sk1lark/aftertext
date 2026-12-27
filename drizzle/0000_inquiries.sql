CREATE TABLE IF NOT EXISTS inquiries (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  organization TEXT NOT NULL DEFAULT '',
  service TEXT NOT NULL,
  deadline TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL
);
