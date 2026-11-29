"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  validSwipe,
  type Swipe,
  type Profile,
  type Match,
  type Decision,
} from "@/lib/contracts";
import { feed, swipe, RequestError } from "./client";
function pendingKey() {
  return "coy.pending.v2." + (localStorage.getItem("coy.restart") ?? "initial");
}
function newSwipeId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Phones opening the laptop's HTTP address can still use getRandomValues.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}
function stored(): Swipe | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(pendingKey()) ?? "null");
    if (validSwipe(value)) return value;
    sessionStorage.removeItem(pendingKey());
  } catch {}
  return null;
}
function keep(input: Swipe | null) {
  try {
    if (input) sessionStorage.setItem(pendingKey(), JSON.stringify(input));
    else sessionStorage.removeItem(pendingKey());
  } catch {}
}
export function useDeck() {
  const [profiles, setProfiles] = useState<Profile[]>([]),
    [loading, setLoading] = useState(true);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [match, setMatch] = useState<Match | null>(null);
  const [exit, setExit] = useState<Decision | null>(null),
    [pending, setPending] = useState<Swipe | null>(null);
  const op = useRef<Swipe | null>(null),
    busy = useRef(false),
    generation = useRef(0),
    reads = useRef(0),
    booted = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const refresh = useCallback(async () => {
    const seq = ++reads.current,
      gen = generation.current;
    try {
      const rows = await feed();
      if (seq === reads.current && gen === generation.current) {
        setProfiles(rows);
        setError("");
      }
    } catch {
      if (seq === reads.current && gen === generation.current)
        setError("We couldn’t load your profiles.");
    } finally {
      if (seq === reads.current && gen === generation.current)
        setLoading(false);
    }
  }, []);
  const settle = useCallback(
    async (input: Swipe, boot: boolean) => {
      const gen = generation.current;
      busy.current = true;
      op.current = input;
      setPending(input);
      setError("");
      setNotice("");
      reads.current++;
      if (!boot) setExit(input.decision);
      try {
        const [result] = await Promise.all([
          swipe(input),
          new Promise<void>((r) =>
            setTimeout(
              r,
              boot ||
                window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ? 0
                : 240,
            ),
          ),
        ]);
        if (gen !== generation.current) return;
        keep(null);
        op.current = null;
        setPending(null);
        setExit(null);
        setProfiles((rows) => rows.filter((p) => p.id !== input.profileId));
        if (result.createdMatch) setMatch(result.match);
        setNotice(input.decision === "like" ? "Like saved." : "Pass saved.");
        channel.current?.postMessage("swipe");
        if (boot) await refresh();
      } catch (e) {
        if (gen !== generation.current) return;
        setExit(null);
        if (e instanceof RequestError && [400, 404, 409].includes(e.status)) {
          keep(null);
          op.current = null;
          setPending(null);
          setNotice(e.message);
          await refresh();
        } else {
          setLoading(false);
          setError("We couldn’t confirm your swipe.");
        }
      } finally {
        if (gen === generation.current) {
          busy.current = false;
          booted.current = !op.current;
        }
      }
    },
    [refresh],
  );
  useEffect(() => {
    generation.current++;
    booted.current = false;
    const start = async () => {
      const saved = stored();
      const gen = generation.current;
      if (saved) {
        await settle(saved, true);
      } else {
        await refresh();
        if (gen === generation.current) booted.current = true;
      }
    };
    void start();
    const sync = () => {
      if (booted.current && !busy.current && !op.current) void refresh();
    };
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("coy-discover");
      channel.current.onmessage = sync;
    }
    window.addEventListener("focus", sync);
    return () => {
      generation.current++;
      reads.current++;
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("focus", sync);
    };
  }, [refresh, settle]);
  function decide(id: string, decision: Decision) {
    if (
      !booted.current ||
      busy.current ||
      op.current ||
      match ||
      profiles[0]?.id !== id
    )
      return;
    const input = { profileId: id, decision, requestId: newSwipeId() };
    keep(input);
    void settle(input, false);
  }
  function retry() {
    if (busy.current) return;
    if (op.current)
      void settle(op.current, !booted.current && !profiles.length);
    else {
      setLoading(true);
      void refresh();
    }
  }
  return {
    profiles,
    loading,
    error,
    notice,
    match,
    closeMatch: () => setMatch(null),
    exit,
    pending,
    decide,
    retry,
  };
}
