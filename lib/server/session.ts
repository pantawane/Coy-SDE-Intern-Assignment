import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { NextResponse, NextRequest } from "next/server";
import { getDb, viewer as template } from "./db";

export function demoRequest(
  request: Request,
  action: (db: Database.Database, viewer: string) => unknown,
) {
  const db = getDb();
  const cookie = new NextRequest(request.url, { headers: request.headers }).cookies.get("coy_demo")?.value;
  const known = cookie && /^demo-[0-9a-f-]{36}$/.test(cookie) &&
    db.prepare("SELECT 1 FROM profiles WHERE id=? AND sort_order=-1").get(cookie);
  const viewer = known ? cookie! : "demo-" + randomUUID();
  if (!known) {
    db.transaction(() => {
      db.prepare("INSERT INTO profiles SELECT ?,name,age,bio,city,photos,interests,sort_order FROM profiles WHERE id=?").run(viewer, template);
      db.prepare(`INSERT INTO swipes(actor,target,decision,request_id)
        SELECT actor,?,'like',lower(hex(randomblob(16))) FROM swipes
        WHERE target=? AND decision='like'`).run(viewer, template);
    }).immediate();
  }
  const response = NextResponse.json(action(db, viewer), {
    headers: { "Cache-Control": "no-store", Vary: "Cookie" },
  });
  if (!known) response.cookies.set("coy_demo", viewer, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
    secure: new URL(request.url).protocol === "https:",
  });
  return response;
}
