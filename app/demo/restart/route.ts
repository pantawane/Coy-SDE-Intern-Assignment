import { demoRequest } from "@/lib/server/session";
import { failure } from "@/lib/server/http";

export function POST(request: Request) {
  try {
    return demoRequest(request, (db, viewer) => {
      db.transaction(() => {
        db.prepare("DELETE FROM matches WHERE a=? OR b=?").run(viewer, viewer);
        db.prepare("DELETE FROM swipes WHERE actor=?").run(viewer);
      }).immediate();
      return { restarted: true };
    });
  } catch (error) {
    return failure(error);
  }
}
