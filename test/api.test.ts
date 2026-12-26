import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.ts";
import { openDb } from "../src/db.ts";
import type { Extractor } from "../src/extract.ts";

async function setup(extractor?: Extractor) {
  const db = openDb(":memory:");
  const server = createApp(db, extractor).listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/students/s1`;
  const post = (note: string) => fetch(`${base}/update`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ note }),
  });
  const profile = () => fetch(`${base}/profile`);
  const close = async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    db.close();
  };
  return { post, profile, close, base };
}

test("creates a profile and returns the current profile plus source note history", async () => {
  const api = await setup();
  const response = await api.post(
    "I built a Discord bot in TypeScript and now want a remote backend internship."
  );
  assert.equal(response.status, 201);

  const result = await (await api.profile()).json() as any;
  assert.deepEqual(result.profile.skills, ["TypeScript"]);
  assert.deepEqual(result.profile.experiences, ["Discord bot in TypeScript"]);
  assert.deepEqual(result.profile.goals, ["remote backend internship"]);
  assert.equal(result.noteHistory.length, 1);
  assert.match(result.recentChanges[0].sourceNote, /Discord bot/);
  await api.close();
});

test("preserves dropped history and records a goal replacement", async () => {
  const api = await setup();
  assert.equal((await api.post("I joined biology club and want a data science internship.")).status, 201);
  assert.equal((await api.post("I dropped biology club, built a Discord bot, and now want a backend internship instead.")).status, 201);

  const result = await (await api.profile()).json() as any;
  assert.deepEqual(result.profile.interests, []);
  assert.deepEqual(result.profile.goals, ["backend internship"]);
  assert.ok(result.history.some((item: any) => item.status === "dropped" && item.value === "biology"));
  assert.ok(result.history.some((item: any) => item.status === "replaced" && item.type === "goal"));
  assert.ok(result.recentChanges.some((item: any) => item.action === "replaced"));
  await api.close();
});

test("detects a duplicate note even when another note was submitted afterwards", async () => {
  const api = await setup();
  const original = "I know Python.";
  assert.equal((await api.post(original)).status, 201);
  assert.equal((await api.post("I enjoy robotics.")).status, 201);
  const duplicate = await api.post("  I know   Python. ");
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json() as any).duplicate, true);
  const result = await (await api.profile()).json() as any;
  assert.equal(result.noteHistory.length, 2);
  await api.close();
});

test("rejects blank, missing, and oversized notes", async () => {
  const api = await setup();
  assert.equal((await api.post("   ")).status, 400);
  const missing = await fetch(`${api.base}/update`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}),
  });
  assert.equal(missing.status, 400);
  assert.equal((await api.post("a".repeat(1001))).status, 400);
  await api.close();
});

test("returns a helpful error for malformed JSON", async () => {
  const api = await setup();
  const response = await fetch(`${api.base}/update`, {
    method: "POST", headers: { "content-type": "application/json" }, body: '{"note":',
  });
  assert.equal(response.status, 400);
  assert.match((await response.json() as any).error, /Invalid JSON/);
  await api.close();
});

test("handles broken JSON and invalid extractor output without crashing", async () => {
  const brokenJson = await setup(async () => '{"items": [');
  assert.equal((await brokenJson.post("I know Python")).status, 502);
  await brokenJson.close();

  const wrongShape = await setup(async () => ({ unexpected: true }));
  assert.equal((await wrongShape.post("I know Python")).status, 502);
  await wrongShape.close();
});

test("returns 422 when a valid note contains no extractable profile information", async () => {
  const api = await setup();
  assert.equal((await api.post("Today was a sunny day.")).status, 422);
  assert.equal((await api.profile()).status, 404);
  await api.close();
});

test("validates student IDs", async () => {
  const api = await setup();
  const response = await fetch(`${api.base.replace("/s1", "/bad%20id")}/profile`);
  assert.equal(response.status, 400);
  await api.close();
});
