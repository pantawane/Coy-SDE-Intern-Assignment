import { validSwipe } from "@/lib/contracts";
import { getDb } from "@/lib/server/db";
import { recordSwipe } from "@/lib/server/discover";
import { failure, json } from "@/lib/server/http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  const input: unknown = await request.json().catch(() => null);
  if (!validSwipe(input))
    return json(
      { error: { code: "INVALID_SWIPE", message: "Invalid swipe request." } },
      400,
    );
  try {
    return json(recordSwipe(getDb(), input));
  } catch (error) {
    return failure(error);
  }
}
