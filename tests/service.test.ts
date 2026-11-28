import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { getDb, closeDb, viewer } from "../lib/server/db";
import { listFeed, listMatches, recordSwipe } from "../lib/server/discover";
import { validSwipe } from "../lib/contracts";
test("only reciprocal interest becomes visible; committed decisions survive replay and restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "coy-"));
  const path = join(dir, "demo.db");
  try {
    const db = getDb(path);
    assert.equal(getDb(path), db);
    const before = listFeed(db);
    assert.equal(before.length, 30);
    db.prepare("DELETE FROM swipes").run();
    for (const id of ["p1", "p3"])
      db.prepare(
        "INSERT INTO swipes(actor,target,decision,request_id) VALUES (?,?,'like',?)",
      ).run(id, viewer, randomUUID());
    assert.deepEqual(listFeed(db), before);
    assert.deepEqual(listMatches(db), []);
    const run = (profileId: string, decision: "pass" | "like") => {
      const swipe = { profileId, decision, requestId: randomUUID() };
      const first = recordSwipe(db, swipe);
      assert.deepEqual(
        recordSwipe(db, { ...swipe, requestId: swipe.requestId.toUpperCase() }),
        first,
      );
      assert.throws(
        () =>
          recordSwipe(db, {
            ...swipe,
            decision: decision === "like" ? "pass" : "like",
          }),
        /Refresh/,
      );
      assert.throws(
        () => recordSwipe(db, { ...swipe, requestId: randomUUID() }),
        /already saved/,
      );
      return first;
    };
    assert.equal(run("p1", "pass").createdMatch, false);
    assert.equal(run("p2", "like").createdMatch, false);
    assert.equal(listMatches(db).length, 0);
    db.exec(
      "CREATE TRIGGER simulate_failure BEFORE INSERT ON matches BEGIN SELECT RAISE(ABORT,'injected failure'); END",
    );
    assert.throws(
      () =>
        recordSwipe(db, {
          profileId: "p3",
          decision: "like",
          requestId: randomUUID(),
        }),
      /injected failure/,
    );
    assert.equal(listFeed(db).length, 28);
    db.exec("DROP TRIGGER simulate_failure");
    const result = run("p3", "like");
    assert.ok(result.createdMatch);
    assert.throws(
      () =>
        recordSwipe(db, {
          profileId: "missing",
          decision: "pass",
          requestId: randomUUID(),
        }),
      /unavailable/,
    );
    assert.throws(
      () =>
        recordSwipe(db, {
          profileId: viewer,
          decision: "pass",
          requestId: randomUUID(),
        }),
      /another/,
    );
    closeDb(path);
    assert.deepEqual(listMatches(getDb(path)), [result.match]);
    assert.equal(listFeed(getDb(path))[0].id, "p4");
  } finally {
    closeDb(path);
    rmSync(dir, { recursive: true, force: true });
  }
});
test("rejects invalid request shapes and UUID variants", () => {
  const ok = { profileId: "p3", decision: "like", requestId: randomUUID() };
  assert.ok(validSwipe(ok));
  for (const value of [
    null,
    [],
    {},
    { ...ok, extra: true },
    { ...ok, profileId: " " },
    { ...ok, profileId: "a".repeat(129) },
    { ...ok, decision: "undo" },
    { ...ok, requestId: "00000000-0000-4000-7000-000000000000" },
  ])
    assert.equal(validSwipe(value), false);
});
