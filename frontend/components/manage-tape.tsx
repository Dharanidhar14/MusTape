"use client";

import { Loader2 } from "lucide-react";
import NextLink from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ErrorBoundary } from "@/components/error-boundary";
import { TapeComposer } from "@/components/tape-composer";
import { fetchManageTape, type SavedTape } from "@/lib/mustape";

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getHashToken(): string | null {
  try {
    const hash = window.location.hash.replace(/^#/, "").trim();
    return hash ? decodeURIComponent(hash) : "";
  } catch {
    return "";
  }
}

export function ManageTape({ managementToken: propToken }: { managementToken?: string }) {
  const hashToken = useSyncExternalStore(subscribeHash, getHashToken, () => null);
  const token = propToken || hashToken || "";
  const ready = Boolean(propToken) || hashToken !== null;

  const [state, setState] = useState<{ token: string; loading: boolean; error: string; tape: SavedTape | null }>({
    token: "",
    loading: true,
    error: "",
    tape: null
  });

  useEffect(() => {
    if (propToken) {
      // Immediately move legacy path tokens into the URL fragment so secrets leave the address bar path.
      window.history.replaceState(null, "", `/manage#${encodeURIComponent(propToken)}`);
    }
  }, [propToken]);

  useEffect(() => {
    if (!ready || !token) return;
    let alive = true;
    fetchManageTape(token)
      .then((nextTape) => {
        if (alive) {
          setState({ token, loading: false, error: "", tape: nextTape });
        }
      })
      .catch((err) => {
        if (alive) {
          setState({
            token,
            loading: false,
            error: err instanceof Error ? err.message : "This management link could not be found.",
            tape: null
          });
        }
      });

    return () => {
      alive = false;
    };
  }, [ready, token]);

  const missingKey = ready && !token;
  const loading = !missingKey && (!ready || state.token !== token || state.loading);
  const loadError = missingKey ? "No management key was found in this link." : state.token === token ? state.error : "";
  const tape = state.token === token ? state.tape : null;

  if (loading) {
    return (
      <main className="min-h-screen overflow-x-hidden text-ink-800">
        <section className="paper-grain cinematic-room grid min-h-screen place-items-center px-5 py-10">
          <div className="relative z-10 mx-auto flex items-center gap-3 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.76)] px-6 py-4 text-ink-600 shadow-insetpaper">
            <Loader2 className="h-4 w-4 animate-spin text-rosewood" />
            Opening your private desk…
          </div>
        </section>
      </main>
    );
  }

  if (loadError || !tape) {
    return (
      <main className="min-h-screen overflow-x-hidden text-ink-800">
        <section className="paper-grain cinematic-room grid min-h-screen place-items-center px-5 py-10">
          <div className="relative z-10 mx-auto max-w-xl rounded-[2rem] border border-oxblood/30 bg-[rgb(var(--surface)/0.84)] p-8 text-center shadow-object">
            <p className="font-display text-4xl text-ink-900">The envelope is quiet.</p>
            <p className="mt-4 leading-7 text-ink-500">{loadError || "This management link could not be found."}</p>
            <NextLink
              href="/"
              className="button-lift touch-target mt-7 inline-flex items-center justify-center rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900"
            >
              Return to studio
            </NextLink>
          </div>
        </section>
      </main>
    );
  }

  return (
    <ErrorBoundary label="Something slipped while loading the management studio.">
      <TapeComposer mode="manage" initialTape={tape} managementToken={token} />
    </ErrorBoundary>
  );
}
