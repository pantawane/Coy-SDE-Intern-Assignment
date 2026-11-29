import type Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type { Decision, Match, Outcome, Profile, Swipe } from "../contracts";
import { viewer as defaultViewer } from "./db";
type Row = {
  id: string;
  name: string;
  age: number;
  bio: string;
  city: string;
  photos: string;
  interests: string;
};
type MatchRow = Row & { match_id: string; matched_at: string };
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
function publicProfile(row: Row): Profile {
  return {
    id: row.id,
    name: row.name,
    age: row.age,
    bio: row.bio,
    location: { kind: "city", label: row.city },
    photos: JSON.parse(row.photos),
    interests: JSON.parse(row.interests),
  };
}
function publicMatch(row: MatchRow): Match {
  return {
    id: row.match_id,
    matchedAt: row.matched_at,
    profile: publicProfile(row),
  };
}
export function listFeed(db: Database.Database, viewer = defaultViewer) {
  const rows = db
    .prepare(
      `SELECT p.* FROM profiles p WHERE p.sort_order >= 0 AND id <> ? AND NOT EXISTS
    (SELECT 1 FROM swipes s WHERE s.actor=? AND s.target=p.id) ORDER BY sort_order,id`,
    )
    .all(viewer, viewer) as Row[];
  return rows.map(publicProfile);
}
export function listMatches(db: Database.Database, viewer = defaultViewer) {
  const rows = db
    .prepare(
      `SELECT p.*, m.id AS match_id,m.created_at AS matched_at FROM matches m
    JOIN profiles p ON p.id=m.b WHERE m.a=?
    UNION ALL SELECT p.*, m.id AS match_id,m.created_at AS matched_at FROM matches m
    JOIN profiles p ON p.id=m.a WHERE m.b=? ORDER BY matched_at DESC,match_id DESC`,
    )
    .all(viewer, viewer) as MatchRow[];
  return rows.map(publicMatch);
}
export function recordSwipe(db: Database.Database, input: Swipe, viewer = defaultViewer): Outcome {
  const { profileId, decision } = input;
  const key = input.requestId.toLowerCase();
  if (profileId === viewer)
    throw new ApiError(400, "INVALID_SWIPE", "Choose another profile.");
  return db
    .transaction((): Outcome => {
      const prior = db
        .prepare("SELECT actor,target,decision FROM swipes WHERE request_id=?")
        .get(key) as
        | { actor: string; target: string; decision: Decision }
        | undefined;
      if (prior) {
        if (
          prior.actor !== viewer ||
          prior.target !== profileId ||
          prior.decision !== decision
        )
          throw new ApiError(
            409,
            "REQUEST_ID_REUSED",
            "Refresh to see your current deck.",
          );
        if (decision === "pass") return { createdMatch: false };
        const row = db
          .prepare(
            `SELECT p.*, m.id AS match_id,m.created_at AS matched_at FROM matches m
        JOIN profiles p ON p.id=? WHERE m.request_id=?`,
          )
          .get(profileId, key) as MatchRow | undefined;
        return row
          ? { createdMatch: true, match: publicMatch(row) }
          : { createdMatch: false };
      }
      const row = db
        .prepare("SELECT * FROM profiles WHERE id=? AND sort_order >= 0")
        .get(profileId) as Row | undefined;
      if (!row)
        throw new ApiError(
          404,
          "PROFILE_NOT_FOUND",
          "This profile is unavailable.",
        );
      if (
        db
          .prepare("SELECT 1 FROM swipes WHERE actor=? AND target=?")
          .get(viewer, profileId)
      )
        throw new ApiError(
          409,
          "SWIPE_ALREADY_RECORDED",
          "Your decision was already saved.",
        );
      db.prepare(
        "INSERT INTO swipes(actor,target,decision,request_id) VALUES (?,?,?,?)",
      ).run(viewer, profileId, decision, key);
      if (
        decision === "pass" ||
        !db
          .prepare(
            "SELECT 1 FROM swipes WHERE actor=? AND target=? AND decision='like'",
          )
          .get(profileId, viewer)
      )
        return { createdMatch: false };
      const [a, b] = [viewer, profileId].sort();
      const id = randomUUID(),
        matchedAt = new Date().toISOString();
      db.prepare(
        "INSERT INTO matches(id,a,b,request_id,created_at) VALUES (?,?,?,?,?)",
      ).run(id, a, b, key, matchedAt);
      return {
        createdMatch: true,
        match: { id, matchedAt, profile: publicProfile(row) },
      };
    })
    .immediate();
}
