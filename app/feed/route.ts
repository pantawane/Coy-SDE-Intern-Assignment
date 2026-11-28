import { getDb } from "@/lib/server/db";
import { listFeed } from "@/lib/server/discover";
import { failure, json } from "@/lib/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export function GET() {
  try {
    return json({ profiles: listFeed(getDb()) });
  } catch (error) {
    return failure(error);
  }
}
