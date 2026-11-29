"use client";
import { useEffect, useState } from "react";
import { RestartDemo } from "@/features/restart-demo";
import Link from "next/link";
import { Heart, ArrowLeft, MapPin } from "lucide-react";
import { matches } from "@/features/client";
import type { Match } from "@/lib/contracts";
export default function Matches() {
  const [rows, setRows] = useState<Match[] | null>(null),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    setRows(null);
    matches()
      .then((r) => {
        if (active) setRows(r);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <main className="content">
      <header className="page-heading">
        <div>
          <h1>
            Matches<span>.</span>
          </h1>
          <p>People you liked who also liked you.</p>
        </div>
        <Link className="matches-link" href="/discover">
          <ArrowLeft size={16} />
          Discover
        </Link>
      </header>
      {error ? (
        <div className="error" role="alert">
          We couldn’t load your matches.{" "}
          <button onClick={() => setAttempt((n) => n + 1)}>Retry</button>
        </div>
      ) : !rows ? (
        <p role="status">Loading matches…</p>
      ) : rows.length ? (
        <ul className="match-grid">
          {rows.map((m) => (
            <li key={m.id}>
              <img
                src={m.profile.photos[0].url}
                alt={m.profile.photos[0].alt}
              />
              <div>
                <h2>
                  {m.profile.name}, {m.profile.age}
                </h2>
                <p className="location">
                  <MapPin size={15} />
                  {m.profile.location.label}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <Heart />
          <h2>No matches yet</h2>
          <p>When you both like each other, you’ll see them here.</p>
          <Link href="/discover">Back to Discover</Link>
        </div>
      )}
      <RestartDemo disabled={!rows} />
    </main>
  );
}
