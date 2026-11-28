"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  MapPin,
  ChevronLeft,
  ChevronRight,
  Heart,
  X,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react";
import type { Profile, Decision } from "@/lib/contracts";
type Props = {
  profile: Profile;
  exit: Decision | null;
  locked: boolean;
  decide: (id: string, d: Decision) => void;
};
export function ProfileCard({ profile, exit, locked, decide }: Props) {
  const [photo, setPhoto] = useState(0),
    [dx, setDx] = useState(0),
    [details, setDetails] = useState(false);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    axis: "waiting" | "horizontal" | "vertical";
  } | null>(null);
  const swallow = useRef(false);
  function choice(d: Decision) {
    if (!locked) decide(profile.id, d);
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        locked ||
        details ||
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        !(e.target instanceof Element) ||
        e.target.closest(
          "button,a,input,textarea,dialog,[contenteditable=true]",
        )
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        decide(profile.id, e.key === "ArrowLeft" ? "pass" : "like");
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  }, [profile.id, decide, locked, details]);
  function down(e: PointerEvent<HTMLDivElement>) {
    swallow.current = false;
    if (
      !e.isPrimary ||
      e.button !== 0 ||
      locked ||
      (e.target as Element).closest("button,a") ||
      details
    )
      return;
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      axis: "waiting",
    };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || d.axis === "vertical") return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (d.axis === "waiting") {
      if (
        Math.max(Math.abs(x), Math.abs(y)) < 10 ||
        Math.abs(x) === Math.abs(y)
      )
        return;
      d.axis = Math.abs(x) > Math.abs(y) ? "horizontal" : "vertical";
      swallow.current = true;
      if (d.axis === "vertical") return;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDx(x);
  }
  function release(e: PointerEvent<HTMLDivElement>, cancel = false) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const x = e.clientX - d.x;
    if (
      !cancel &&
      d.axis === "horizontal" &&
      Math.abs(x) >= e.currentTarget.clientWidth / 4
    )
      choice(x > 0 ? "like" : "pass");
    setDx(0);
  }
  const src = profile.photos[photo];
  return (
    <article
      className={"profile-card" + (details ? " detail-open" : "")}
      aria-label={profile.name + "’s profile"}
      style={{
        transform: exit
          ? "translateX(" +
            (exit === "like" ? 115 : -115) +
            "%) rotate(" +
            (exit === "like" ? 9 : -9) +
            "deg)"
          : dx
            ? "translateX(" + dx + "px) rotate(" + dx / 35 + "deg)"
            : undefined,
        opacity: exit ? 0 : 1,
        transition: dx && !exit ? "none" : undefined,
      }}
    >
      <div
        className="media"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={(e) => release(e)}
        onPointerCancel={(e) => release(e, true)}
        onClick={(e) => {
          if (
            swallow.current ||
            locked ||
            (e.target as Element).closest("button")
          )
            return;
          const r = e.currentTarget.getBoundingClientRect();
          const f = (e.clientX - r.left) / r.width;
          if (f < 0.25) setPhoto((p) => Math.max(0, p - 1));
          if (f > 0.75)
            setPhoto((p) => Math.min(profile.photos.length - 1, p + 1));
        }}
      >
        <img
          className="portrait"
          src={src.url}
          alt={src.alt}
          draggable={false}
          onError={(e) => {
            if (!e.currentTarget.src.endsWith("/profiles/landscape.png"))
              e.currentTarget.src = "/profiles/landscape.png";
          }}
        />
        <div className="photo-bars" aria-hidden="true">
          {profile.photos.map((p, i) => (
            <i key={p.url} className={photo === i ? "selected" : ""} />
          ))}
        </div>
        <div className="photo-nav">
          <button
            aria-label="Previous photo"
            disabled={locked || photo === 0}
            onClick={() => setPhoto((p) => p - 1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next photo"
            disabled={locked || photo === profile.photos.length - 1}
            onClick={() => setPhoto((p) => p + 1)}
          >
            <ChevronRight />
          </button>
        </div>
        {Math.abs(dx) > 15 && (
          <strong className="drag-label">{dx > 0 ? "Like" : "Pass"}</strong>
        )}
      </div>
      <div className="profile-info">
        <div className="ident">
          <div>
            <h2>
              {profile.name}
              <span>, {profile.age}</span>
            </h2>
            <p className="location">
              <MapPin size={16} />
              {profile.location.label}
            </p>
          </div>
          <button
            className="details-toggle"
            aria-expanded={details}
            aria-label={
              details ? "Close profile details" : "Open profile details"
            }
            onClick={() => setDetails(!details)}
          >
            {details ? <ArrowDownLeft /> : <ArrowUpRight />}
          </button>
        </div>
        <div className="details">
          <h3>About me</h3>
          <p>{profile.bio}</p>
          <h3>Interests</h3>
          <div className="tags">
            {profile.interests.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        </div>
        <div className="actions">
          <button
            disabled={locked}
            onClick={() => choice("pass")}
            className="pass"
          >
            <X size={20} />
            Pass
          </button>
          <button
            disabled={locked}
            onClick={() => choice("like")}
            className="like"
          >
            <Heart size={19} />
            Like
          </button>
        </div>
      </div>
    </article>
  );
}
