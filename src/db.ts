import { DatabaseSync } from "node:sqlite";

export function openDb(file: string) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY,
      student_id TEXT NOT NULL,
      text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY,
      student_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('skill', 'interest', 'experience', 'goal')),
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active', 'dropped', 'replaced')),
      UNIQUE(student_id, type, key)
    );

    CREATE TABLE IF NOT EXISTS changes (
      id INTEGER PRIMARY KEY,
      note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
      item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
      action TEXT NOT NULL CHECK(action IN ('added', 'dropped', 'replaced', 'reactivated'))
    );

    CREATE INDEX IF NOT EXISTS idx_notes_student_created
      ON notes(student_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_items_student_type_status
      ON items(student_id, type, status);
    CREATE INDEX IF NOT EXISTS idx_changes_note
      ON changes(note_id, id DESC);
  `);
  return db;
}
