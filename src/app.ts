import express, { type ErrorRequestHandler } from "express";
import type { DatabaseSync } from "node:sqlite";
import { extraction, ruleExtractor, type Extractor } from "./extract.ts";

const normalize = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

export function createApp(db: DatabaseSync, extract: Extractor = ruleExtractor) {
  const app = express();

  // Health check for the API root URL.
  app.get("/", (_req, res) => {
    res.status(200).json({
      success: true,
      message: "EduLens Profile API is running!",
    });
  });

  app.use(express.json({ limit: "10kb" }));

  app.param("id", (_req, res, next, id) => {
    if (/^[\w-]{1,64}$/.test(id)) return next();
    return res.status(400).json({ error: "Invalid student id. Use 1–64 letters, numbers, underscores, or hyphens." });
  });

  app.post("/students/:id/update", async (req, res) => {
    const id = req.params.id;
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";

    if (!note) return res.status(400).json({ error: "'note' must be a non-empty string." });
    if (note.length > 1000) return res.status(400).json({ error: "'note' must be at most 1000 characters." });

    let raw: unknown;
    try {
      raw = await extract(note);
      if (typeof raw === "string") raw = JSON.parse(raw);
    } catch {
      return res.status(502).json({ error: "The note extractor failed or returned invalid JSON. Please retry." });
    }

    const parsed = extraction.safeParse(raw);
    if (!parsed.success) {
      return res.status(502).json({ error: "The note extractor returned an invalid response shape." });
    }
    if (parsed.data.items.length === 0) {
      return res.status(422).json({ error: "No profile information was found in this note." });
    }

    // BEGIN IMMEDIATE serializes SQLite writers. All profile and audit changes commit together.
    db.exec("BEGIN IMMEDIATE");
    try {
      // Compare against every previous note, not only the most recent one.
      const previousNotes = db.prepare("SELECT text FROM notes WHERE student_id=?").all(id);
      if (previousNotes.some((row) => normalize(String(row.text)) === normalize(note))) {
        db.exec("COMMIT");
        return res.json({ duplicate: true, message: "This note has already been processed.", changes: [] });
      }

      const noteId = db.prepare(
        "INSERT INTO notes(student_id,text,created_at) VALUES(?,?,?)"
      ).run(id, note, new Date().toISOString()).lastInsertRowid;

      const changes: { type: string; value: string; action: string }[] = [];
      const log = (itemId: number | bigint, type: string, value: string, action: string) => {
        db.prepare("INSERT INTO changes(note_id,item_id,action) VALUES(?,?,?)").run(noteId, itemId, action);
        changes.push({ type, value, action });
      };

      for (const item of parsed.data.items) {
        const key = normalize(item.value);
        const existing = db.prepare(
          "SELECT id,status,value FROM items WHERE student_id=? AND type=? AND key=?"
        ).get(id, item.type, key) as { id: number; status: string; value: string } | undefined;

        const nextStatus = item.action === "add" ? "active" : "dropped";

        // A clearly signalled new goal replaces older active goals but preserves them in history.
        if (item.type === "goal" && item.action === "add" && item.replaces) {
          const oldGoals = db.prepare(
            "SELECT id,value FROM items WHERE student_id=? AND type='goal' AND status='active' AND key<>?"
          ).all(id, key) as { id: number; value: string }[];
          for (const oldGoal of oldGoals) {
            db.prepare("UPDATE items SET status='replaced' WHERE id=?").run(oldGoal.id);
            log(oldGoal.id, "goal", oldGoal.value, "replaced");
          }
        }

        if (!existing) {
          // A note cannot create a dropped item that was never part of the profile.
          if (item.action === "drop") continue;
          const inserted = db.prepare(
            "INSERT INTO items(student_id,type,key,value,status) VALUES(?,?,?,?,?)"
          ).run(id, item.type, key, item.value, nextStatus);
          log(inserted.lastInsertRowid, item.type, item.value, "added");
        } else if (existing.status !== nextStatus) {
          db.prepare("UPDATE items SET status=? WHERE id=?").run(nextStatus, existing.id);
          const action = nextStatus === "active" ? "reactivated" : "dropped";
          log(existing.id, item.type, existing.value, action);
        }
      }

      db.exec("COMMIT");
      return res.status(201).json({ duplicate: false, noteId, changes });
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  });

  app.get("/students/:id/profile", (req, res) => {
    const id = req.params.id;
    const exists = db.prepare("SELECT 1 FROM notes WHERE student_id=? LIMIT 1").get(id);
    if (!exists) return res.status(404).json({ error: "Student not found. Submit a profile update first." });

    const rows = db.prepare(
      "SELECT type,value,status FROM items WHERE student_id=? ORDER BY id"
    ).all(id) as { type: string; value: string; status: string }[];
    const active = (type: string) => rows
      .filter((row) => row.type === type && row.status === "active")
      .map((row) => row.value);

    const recentChanges = db.prepare(
      `SELECT i.type, i.value, c.action, n.id AS noteId, n.text AS sourceNote, n.created_at AS at
       FROM changes c
       JOIN notes n ON n.id=c.note_id
       JOIN items i ON i.id=c.item_id
       WHERE n.student_id=?
       ORDER BY c.id DESC LIMIT 20`
    ).all(id);

    const noteHistory = db.prepare(
      "SELECT id AS noteId, text, created_at AS at FROM notes WHERE student_id=? ORDER BY id DESC LIMIT 20"
    ).all(id);

    return res.json({
      studentId: id,
      profile: {
        skills: active("skill"),
        interests: active("interest"),
        experiences: active("experience"),
        goals: active("goal"),
      },
      history: rows.filter((row) => row.status !== "active"),
      noteHistory,
      recentChanges,
    });
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    const status = Number(error?.status ?? error?.statusCode ?? 500);
    if (status === 500) console.error(error);
    if (status === 413) return res.status(413).json({ error: "Request body is too large. Maximum JSON body size is 10 KB." });
    if (status === 400) return res.status(400).json({ error: "Invalid JSON request body." });
    return res.status(500).json({ error: "Internal server error." });
  };
  app.use(onError);

  return app;
}
