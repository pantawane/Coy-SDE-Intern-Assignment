"use client";
import { useEffect, useState } from "react";

export function RestartDemo({ disabled = false }: { disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    function onRestart(event: StorageEvent) {
      if (event.key === "coy.restart") window.location.reload();
    }
    window.addEventListener("storage", onRestart);
    return () => window.removeEventListener("storage", onRestart);
  }, []);

  async function restart() {
    if (!window.confirm("Start over with all 30 profiles? This clears the swipes and matches saved for this browser.")) return;
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/demo/restart", { method: "POST" });
      if (!response.ok) throw new Error("Restart failed");
      try {
        localStorage.setItem("coy.restart", String(Date.now()));
      } catch {}
      window.location.assign("/discover");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <div className="restart-demo">
      <button disabled={disabled || busy} onClick={restart}>
        {busy ? "Restarting…" : "Restart my demo"}
      </button>
      {error && <p role="alert">Couldn’t restart your demo. Please try again.</p>}
    </div>
  );
}
