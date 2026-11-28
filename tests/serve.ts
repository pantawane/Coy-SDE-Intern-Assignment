import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import next from "next";
import { getDb, closeDb, viewer } from "../lib/server/db";
async function start() {
  const path = process.env.COY_DB_PATH!;
  if (!process.send || !path)
    throw new Error("Start the test server using the Playwright fixture.");
  const db = getDb(path);
  db.prepare("DELETE FROM swipes").run();
  for (const id of ["p1", "p3", "p30"])
    db.prepare(
      "INSERT INTO swipes(actor,target,decision,request_id) VALUES (?,?,'like',?)",
    ).run(id, viewer, randomUUID());
  closeDb(path);
  const app = next({ dev: false, hostname: "127.0.0.1" });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    if (address && typeof address !== "string") process.send?.(address.port);
  });
  process.on("disconnect", () => process.exit(0));
}
start().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
