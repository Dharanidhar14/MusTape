"use client";

import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

type EmbedController = {
  addListener?: (event: string, cb: (payload: { data?: { isPaused?: boolean; position?: number; duration?: number } }) => void) => void;
  loadUri?: (uri: string) => void;
  destroy?: () => void;
};

type SpotifyIframeApi = {
  createController: (
    element: HTMLElement,
    options: { uri: string; width?: string; height?: number },
    callback: (controller: EmbedController) => void
  ) => void;
};

type YouTubePlayer = {
  destroy?: () => void;
  getCurrentTime?: () => number;
  getDuration?: () => number;
};

declare global {
  interface Window {
    SpotifyIframeApi?: SpotifyIframeApi;
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void;
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId: string;
          host?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
          };
        }
      ) => YouTubePlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let spotifyScriptPromise: Promise<SpotifyIframeApi | null> | null = null;
let youtubeScriptPromise: Promise<NonNullable<Window["YT"]> | null> | null = null;

function loadSpotifyApi(): Promise<SpotifyIframeApi | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.SpotifyIframeApi) return Promise.resolve(window.SpotifyIframeApi);
  if (spotifyScriptPromise) return spotifyScriptPromise;

  spotifyScriptPromise = new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), 5000);
    window.onSpotifyIframeApiReady = (api) => {
      window.clearTimeout(timer);
      window.SpotifyIframeApi = api;
      resolve(api);
    };
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    document.body.appendChild(script);
  });
  return spotifyScriptPromise;
}

function loadYouTubeApi(): Promise<NonNullable<Window["YT"]> | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeScriptPromise) return youtubeScriptPromise;

  youtubeScriptPromise = new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), 5000);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      prev?.();
      resolve(window.YT || null);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    document.body.appendChild(script);
  });
  return youtubeScriptPromise;
}

function extractId(provider: "Spotify" | "YouTube", embedUrl: string): string {
  if (provider === "Spotify") {
    const match = embedUrl.match(/\/track\/([A-Za-z0-9]{16,32})/);
    return match?.[1] || "";
  }
  const match = embedUrl.match(/\/embed\/([A-Za-z0-9_-]{11})/);
  return match?.[1] || "";
}

export function ExternalMediaEmbed({
  embedUrl,
  title,
  provider,
  sourceUrl,
  onPlayingChange,
  onProgressChange,
  onEnded
}: {
  embedUrl: string;
  title: string;
  provider: "Spotify" | "YouTube";
  sourceUrl: string;
  onPlayingChange?: (isPlaying: boolean) => void;
  onProgressChange?: (progress: number) => void;
  onEnded?: () => void;
}) {
  const reactId = useId().replace(/:/g, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<{ url: string; loaded: boolean; slow: boolean; fallback: boolean }>({
    url: embedUrl,
    loaded: false,
    slow: false,
    fallback: false
  });
  const loaded = status.url === embedUrl && status.loaded;
  const slow = status.url === embedUrl && status.slow;
  const fallback = status.url === embedUrl && status.fallback;

  const playCbRef = useRef(onPlayingChange);
  const progCbRef = useRef(onProgressChange);
  const endCbRef = useRef(onEnded);
  useEffect(() => {
    playCbRef.current = onPlayingChange;
    progCbRef.current = onProgressChange;
    endCbRef.current = onEnded;
  });

  useEffect(() => {
    let alive = true;
    let spotifyController: EmbedController | null = null;
    let ytPlayer: YouTubePlayer | null = null;
    let ytTimer: number | null = null;

    const patchStatus = (patch: Partial<{ loaded: boolean; slow: boolean; fallback: boolean }>) => {
      if (!alive) return;
      setStatus((prev) =>
        prev.url === embedUrl ? { ...prev, ...patch } : { url: embedUrl, loaded: false, slow: false, fallback: false, ...patch }
      );
    };

    playCbRef.current?.(false);
    progCbRef.current?.(0.15);

    const slowTimer = window.setTimeout(() => {
      patchStatus({ slow: true });
    }, 5500);

    const mediaId = extractId(provider, embedUrl);
    if (!mediaId || !containerRef.current) {
      queueMicrotask(() => patchStatus({ fallback: true }));
      return () => {
        alive = false;
        window.clearTimeout(slowTimer);
      };
    }

    const hostEl = containerRef.current;
    hostEl.innerHTML = "";
    const mountEl = document.createElement("div");
    mountEl.id = `mustape-${provider.toLowerCase()}-${reactId}`;
    hostEl.appendChild(mountEl);

    if (provider === "Spotify") {
      loadSpotifyApi().then((api) => {
        if (!alive) return;
        if (!api) {
          patchStatus({ fallback: true });
          return;
        }
        try {
          api.createController(
            mountEl,
            { uri: `spotify:track:${mediaId}`, width: "100%", height: 152 },
            (controller) => {
              if (!alive) {
                controller.destroy?.();
                return;
              }
              spotifyController = controller;
              patchStatus({ loaded: true });
              controller.addListener?.("ready", () => {
                patchStatus({ loaded: true });
              });
              controller.addListener?.("playback_update", (event) => {
                if (!alive || !event?.data) return;
                const { isPaused, position, duration } = event.data;
                if (typeof isPaused === "boolean") {
                  playCbRef.current?.(!isPaused);
                }
                if (typeof position === "number" && typeof duration === "number" && duration > 0) {
                  progCbRef.current?.(position / duration);
                }
              });
            }
          );
        } catch {
          patchStatus({ fallback: true });
        }
      });
    } else {
      loadYouTubeApi().then((YT) => {
        if (!alive) return;
        if (!YT?.Player) {
          patchStatus({ fallback: true });
          return;
        }
        try {
          ytPlayer = new YT.Player(mountEl, {
            videoId: mediaId,
            host: "https://www.youtube-nocookie.com",
            playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
            events: {
              onReady: () => {
                patchStatus({ loaded: true });
              },
              onStateChange: (event) => {
                if (!alive) return;
                // 1 = playing, 2 = paused, 0 = ended
                if (event.data === 1) {
                  playCbRef.current?.(true);
                  if (ytTimer) window.clearInterval(ytTimer);
                  ytTimer = window.setInterval(() => {
                    const cur = ytPlayer?.getCurrentTime?.() || 0;
                    const dur = ytPlayer?.getDuration?.() || 0;
                    if (dur > 0) progCbRef.current?.(cur / dur);
                  }, 450);
                } else if (event.data === 2) {
                  playCbRef.current?.(false);
                  if (ytTimer) window.clearInterval(ytTimer);
                } else if (event.data === 0) {
                  playCbRef.current?.(false);
                  progCbRef.current?.(1);
                  if (ytTimer) window.clearInterval(ytTimer);
                  endCbRef.current?.();
                }
              }
            }
          });
        } catch {
          patchStatus({ fallback: true });
        }
      });
    }

    return () => {
      alive = false;
      window.clearTimeout(slowTimer);
      if (ytTimer) window.clearInterval(ytTimer);
      spotifyController?.destroy?.();
      ytPlayer?.destroy?.();
    };
  }, [embedUrl, provider, reactId]);

  const height = provider === "Spotify" ? 152 : 220;

  return (
    <div className="relative mt-4 overflow-hidden rounded-[1rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.88)] shadow-insetpaper">
      {!loaded && !fallback ? (
        <div
          style={{ minHeight: height }}
          className="absolute inset-0 z-10 grid place-items-center bg-[rgb(var(--paper-100)/0.94)] px-5 text-center"
        >
          <div>
            <Loader2 className="mx-auto h-4 w-4 animate-spin text-rosewood" />
            <p className="mt-3 text-sm text-ink-500">{provider} is threading this track.</p>
            {slow ? (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="button-lift mt-4 inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-[rgb(var(--border))] px-4 text-sm text-ink-700 hover:border-brass"
              >
                <ExternalLink className="icon-svg h-4 w-4" />
                Open {provider}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      {fallback ? (
        <iframe
          title={`${provider} player for ${title}`}
          src={embedUrl}
          width="100%"
          height={height}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          onLoad={() => setStatus({ url: embedUrl, loaded: true, slow: false, fallback: true })}
          className="block w-full border-0"
        />
      ) : (
        <div
          ref={containerRef}
          style={{ minHeight: height }}
          className="w-full [&_iframe]:block [&_iframe]:w-full [&_iframe]:border-0"
        />
      )}
    </div>
  );
}
