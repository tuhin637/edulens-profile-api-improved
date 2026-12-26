# EduLens Student Profile API

A small REST API that turns a student's short written updates into a structured, evolving student profile. It is built for the EduLens Backend Engineer Intern Assessment.

## Tech stack

- Node.js 22.13+
- TypeScript
- Express 5
- SQLite (`node:sqlite`, built into supported Node.js versions)
- Zod for validating extracted data
- Node's built-in test runner

This submission uses a **rule-based extractor**. It does not require a paid AI key or any external AI service. The extractor is intentionally small and English-language focused; see [Limitations](#limitations).

## Features

- Exactly two assessment endpoints.
- Validates student IDs, note content, request size, and extracted data.
- Keeps source notes, current profile items, and an audit log of changes.
- Prevents duplicate notes across the student's complete note history.
- Avoids duplicate profile items using a normalized unique key.
- Supports dropping an existing item and replacing older active goals when the note clearly signals a new goal.
- Uses a SQLite transaction so a profile update and its change log are saved together.
- Returns useful errors for invalid JSON, oversized bodies, invalid extraction output, and notes with no extractable information.
- Includes automated tests for normal updates and important edge cases.

## Requirements

Install Node.js 22.13 or newer. Check:

```bash
node --version
npm --version
```

## Setup

```bash
npm install
```

Copy `.env.example` to `.env` and adjust values if needed:

```env
PORT=3000
DB_FILE=./profile.db
```

The start and development scripts load `.env` using Node's `--env-file-if-exists` option. You can also set environment variables in your shell.

## Run the API

```bash
npm start
```

Development mode (restarts when source files change):

```bash
npm run dev
```

The default base URL is `http://localhost:3000`.

## API reference

### 1. Update a student's profile

`POST /students/:id/update`

Request:

```bash
curl -X POST http://localhost:3000/students/student-1/update \
  -H "Content-Type: application/json" \
  -d '{"note":"I dropped biology club, built a Discord bot in TypeScript, and now want a remote backend internship."}'
```

Example successful response (the exact changes depend on the note):

```json
{
  "duplicate": false,
  "noteId": 1,
  "changes": [
    { "type": "skill", "value": "TypeScript", "action": "added" },
    { "type": "experience", "value": "Discord bot in TypeScript", "action": "added" },
    { "type": "goal", "value": "remote backend internship", "action": "added" }
  ]
}
```

A repeated note returns HTTP `200` and does not create another note or duplicate changes:

```json
{
  "duplicate": true,
  "message": "This note has already been processed.",
  "changes": []
}
```

Validation and extraction errors:

| Status | Meaning |
|---|---|
| `400` | Missing/blank note, note over 1,000 characters, invalid student ID, or malformed JSON |
| `413` | JSON request body exceeds 10 KB |
| `422` | Note is valid but contains no information the rule-based extractor recognizes |
| `502` | Extractor failed or returned data that does not match the expected schema |
| `500` | Unexpected server error |

### 2. Read a student's profile

`GET /students/:id/profile`

```bash
curl http://localhost:3000/students/student-1/profile
```

The response contains:

- `profile`: currently active skills, interests, experiences, and goals.
- `history`: items that were dropped or replaced.
- `noteHistory`: the latest 20 source notes.
- `recentChanges`: the latest 20 item changes, including the source note and timestamp.

A student is created automatically when their first valid profile note is accepted; no signup endpoint is needed for this assessment. A profile request before the first accepted note returns `404`.

## Data model

The SQLite database has three tables:

- `notes`: every accepted source note, its student ID, and timestamp.
- `items`: one normalized record per student, category, and value; status is `active`, `dropped`, or `replaced`.
- `changes`: an audit trail connecting a note to each item it added, dropped, replaced, or reactivated.

Foreign-key enforcement is enabled. A database transaction wraps each update so profile changes and their audit records cannot be partially committed.

## Extraction behavior

The rule-based helper currently recognizes a fixed set of common programming skills (including TypeScript, JavaScript, Python, Java, React, Node.js, SQL, PostgreSQL, Docker, and Git), a few experience phrases such as “built” or “created”, interest phrases such as “interested in” or “joined”, and goal phrases such as “want” or “aim”.

It recognizes a small set of negative phrases (for example, “dropped”, “quit”, and “no longer”). A goal is treated as replacing older active goals when the note signals a change with wording such as “now” or “instead”.

This is a deterministic helper for a no-key assessment demo, not a general natural-language understanding system. Review the returned profile and test phrases that matter to your use case.

## Tests and type checking

Run the automated tests:

```bash
npm test
```

Run TypeScript type checking:

```bash
npm run typecheck
```

The test suite covers successful profile creation, source-note history, dropped items, goal replacement, duplicate notes (including non-consecutive duplicates), blank and oversized input, malformed JSON, invalid extractor responses, unrecognized notes, and invalid student IDs.

## Project structure

```text
edulens-profile-api/
├── src/
│   ├── app.ts          # Express routes and validation
│   ├── db.ts           # SQLite schema and indexes
│   ├── extract.ts      # Rule-based note extraction and Zod schema
│   └── server.ts       # Server startup and graceful shutdown
├── test/
│   └── api.test.ts     # Automated API tests
├── .env.example
├── .gitignore
├── AI_WORKFLOW.md
├── package.json
├── package-lock.json
├── README.md
└── tsconfig.json
```

## Limitations

- The extractor is rule-based, English-only, and recognizes a limited vocabulary and sentence patterns.
- It is not a paid or live LLM integration and does not need an API key.
- SQLite is suitable for this small assessment. A high-traffic production system would need additional operational and scaling work.
