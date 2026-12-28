"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { ReceiverExperience } from "@/components/receiver-experience";
import { fetchTape, type SavedTape } from "@/lib/mustape";

export function ReceiverTape({ shareId }: { shareId: string }) {
  const [tape, setTape] = useState<SavedTape | null>(null);
  const [unlockGrant, setUnlockGrant] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    const savedGrant = (() => {
      try {
        return window.sessionStorage.getItem(`mustape-grant-${shareId}`) || "";
      } catch {
        return "";
      }
    })();
    fetchTape(shareId, { unlockGrant: savedGrant, count: true })
      .then((nextTape) => {
        if (alive) {
          if (savedGrant) setUnlockGrant(savedGrant);
          setTape(nextTape);
        }
      })
      .catch((fetchError) => {
        if (alive) setError(fetchError instanceof Error ? fetchError.message : "This tape could not be opened.");
      });

    return () => {
      alive = false;
    };
  }, [shareId]);

  if (tape) {
    return (
      <ErrorBoundary label="Something slipped while opening the tape.">
        <ReceiverExperience
          tape={tape}
          initialUnlockGrant={unlockGrant}
          onTapeUnlocked={(unlockedTape, grant) => {
            setTape(unlockedTape);
            setUnlockGrant(grant);
            try {
              window.sessionStorage.setItem(`mustape-grant-${shareId}`, grant);
            } catch {
              // Ignore storage errors
            }
          }}
        />
      </ErrorBoundary>
    );
  }

  return (
    <main className="min-h-screen overflow-x-hidden text-ink-800">
      <section className="paper-grain cinematic-room grid min-h-screen place-items-center px-5 py-10">
        {error ? (
          <div className="relative z-10 mx-auto max-w-xl rounded-[2rem] border border-oxblood/30 bg-[rgb(var(--surface)/0.84)] p-8 text-center shadow-object">
            <p className="font-display text-4xl text-ink-900">The envelope is quiet.</p>
            <p className="mt-4 leading-7 text-ink-500">{error}</p>
            <Link
              href="/"
              className="button-lift touch-target mt-7 inline-flex items-center justify-center rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900"
            >
              Return
            </Link>
          </div>
        ) : (
          <div className="relative z-10 mx-auto flex items-center gap-3 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.76)] px-6 py-4 text-ink-600 shadow-insetpaper">
            <Loader2 className="h-4 w-4 animate-spin text-rosewood" />
            Opening the tape…
          </div>
        )}
      </section>
    </main>
  );
}
