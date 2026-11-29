import { demoRequest } from "@/lib/server/session";
import { listMatches } from "@/lib/server/discover";
import { failure, json } from "@/lib/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  try {
    return demoRequest(request, (db, viewer) => ({ matches: listMatches(db, viewer) }));
  } catch (error) {
    return failure(error);
  }
}
