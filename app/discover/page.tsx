"use client";
import { RestartDemo } from "@/features/restart-demo";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Heart, MoveLeft, MoveRight, LockKeyhole, Check } from "lucide-react";
import { ProfileCard } from "@/features/profile-card";
import { MatchDialog } from "@/features/dialog";
import { useDeck } from "@/features/use-deck";
export default function Discover() {
  const d = useDeck();
  const person = d.profiles[0],
    nextPhoto = d.profiles[1]?.photos[0]?.url;
  const focus = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (nextPhoto) {
      const img = new Image();
      img.src = nextPhoto;
    }
  }, [nextPhoto]);
  return (
    <main className="content">
      <header className="page-heading">
        <div>
          <h1 ref={focus} tabIndex={-1}>
            Discover<span>.</span>
          </h1>
          <p>Swipe right to like, left to pass.</p>
        </div>
        <Link className="matches-link" href="/discover/matches">
          <Heart size={17} />
          Matches
        </Link>
      </header>
      <div className="deck-frame" aria-busy={d.loading}>
        {d.loading ? (
          <div className="empty">
            <p>Loading profiles…</p>
          </div>
        ) : person && (!d.error || d.pending) ? (
          <ProfileCard
            key={person.id}
            profile={person}
            exit={d.exit}
            locked={!!d.pending || !!d.match}
            decide={d.decide}
          />
        ) : !d.error ? (
          <div className="empty">
            <Check />
            <h2>You’re all caught up</h2>
            <p>You’ve seen every profile in your deck.</p>
            <Link href="/discover/matches">View matches</Link>
          </div>
        ) : null}
        {d.exit && (
          <div className="saving" role="status">
            {d.exit === "like" ? "Saving like…" : "Saving pass…"}
          </div>
        )}
      </div>
      {d.error && (
        <div role="alert" className="error">
          {d.error} <button onClick={d.retry}>Retry</button>
        </div>
      )}
      <span className="sr-only" role="status">
        {d.notice}
      </span>
      <footer className="deck-footer">
        <span>
          <LockKeyhole size={14} />
          Likes stay private until they’re mutual.
        </span>
        <span className="shortcuts">
          <kbd>
            <MoveLeft size={13} />
          </kbd>{" "}
          Pass{" "}
          <kbd>
            <MoveRight size={13} />
          </kbd>{" "}
          Like
        </span>
      </footer>
      <RestartDemo disabled={d.loading || !!d.exit || !!d.match} />
      {d.match && (
        <MatchDialog
          match={d.match}
          close={() => {
            d.closeMatch();
            requestAnimationFrame(() => focus.current?.focus());
          }}
        />
      )}
    </main>
  );
}
