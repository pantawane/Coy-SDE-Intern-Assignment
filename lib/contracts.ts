export type Decision = "like" | "pass";
export type Profile = {
  id: string;
  name: string;
  age: number;
  bio: string;
  location: { kind: "city" | "college"; label: string };
  photos: { url: string; alt: string }[];
  interests: string[];
};
export type Match = { id: string; matchedAt: string; profile: Profile };
export type Swipe = {
  profileId: string;
  decision: Decision;
  requestId: string;
};
export type Outcome =
  | { createdMatch: false }
  | { createdMatch: true; match: Match };
export function validSwipe(value: unknown): value is Swipe {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    Object.keys(obj).sort().join(",") === "decision,profileId,requestId" &&
    typeof obj.profileId === "string" &&
    obj.profileId === obj.profileId.trim() &&
    obj.profileId.length >= 1 &&
    obj.profileId.length <= 128 &&
    (obj.decision === "pass" || obj.decision === "like") &&
    typeof obj.requestId === "string" &&
    obj.requestId.length === 36 &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      obj.requestId,
    )
  );
}
