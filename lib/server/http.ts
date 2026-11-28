import { ApiError } from "./discover";
export function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
export function failure(error: unknown) {
  if (error instanceof ApiError)
    return json(
      { error: { code: error.code, message: error.message } },
      error.status,
    );
  const busy =
    error instanceof Error &&
    "code" in error &&
    String(error.code).startsWith("SQLITE_BUSY");
  if (!busy)
    console.error(
      "Discover request failed",
      error instanceof Error ? error.name : "Unknown error",
    );
  return json(
    {
      error: {
        code: busy ? "TEMPORARILY_UNAVAILABLE" : "INTERNAL_ERROR",
        message: "Please try again.",
      },
    },
    busy ? 503 : 500,
  );
}
