import type { Swipe, Outcome, Profile, Match } from "@/lib/contracts";
export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const signal = init.signal ?? AbortSignal.timeout(12000);
  const response = await fetch(url, { ...init, signal, cache: "no-store" });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new RequestError(
      response.status,
      body?.error?.message ?? "Please try again.",
    );
  }
  return response.json();
}
export async function feed() {
  return (await request<{ profiles: Profile[] }>("/feed")).profiles;
}
export async function matches() {
  return (await request<{ matches: Match[] }>("/matches")).matches;
}
export function swipe(input: Swipe) {
  return request<Outcome>("/swipe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
