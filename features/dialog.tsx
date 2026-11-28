"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import type { Match } from "@/lib/contracts";
export function MatchDialog({
  match,
  close,
}: {
  match: Match;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="match-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="match-avatar">
        <img alt="" src={match.profile.photos[0].url} />
        <Heart fill="currentColor" size={28} />
      </div>
      <h2 id="match-title">It’s a match!</h2>
      <p>You and {match.profile.name} both liked each other.</p>
      <button className="like" autoFocus onClick={close}>
        Keep discovering
      </button>
      <Link href="/discover/matches">View matches</Link>
    </dialog>
  );
}
