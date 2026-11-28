import { getDb } from "@/lib/server/db";
import { listMatches } from "@/lib/server/discover";
import { failure, json } from "@/lib/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    return json({ matches: listMatches(getDb()) });
  } catch (error) {
    return failure(error);
  }
}
