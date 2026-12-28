"use client";

import { Pause, Play, Volume2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

function formatTime(value: number) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// Deterministic tasteful fallback waveform when cross-origin decoding isn't possible.
function fallbackBars(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    h ^= i * 2654435761;
    h = Math.imul(h, 16777619);
    const wave = Math.sin((i / count) * Math.PI) * 0.45;
    const rand = ((h >>> 0) % 100) / 100;
    bars.push(Math.max(0.18, Math.min(1, 0.25 + wave + rand * 0.45)));
  }
  return bars;
}

const BAR_COUNT = 44;

export function LocalAudioPlayer({
  src,
  title,
  onPlayingChange,
  onProgressChange,
  onEnded
}: {
  src: string;
  title: string;
  onPlayingChange?: (isPlaying: boolean) => void;
  onProgressChange?: (progress: number) => void;
  onEnded?: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(0.84);
  const [speed, setSpeed] = useState(1);
  const [playbackError, setPlaybackError] = useState("");
  const [decodedState, setDecodedState] = useState<{ src: string; bars: number[] } | null>(null);

  const bars = useMemo(
    () => (decodedState?.src === src ? decodedState.bars : fallbackBars(`${title}:${src}`, BAR_COUNT)),
    [decodedState, src, title]
  );

  // Decode real waveform peaks for blob URLs (instant local visual richness).
  useEffect(() => {
    if (!src.startsWith("blob:")) return;
    let alive = true;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    fetch(src)
      .then((res) => res.arrayBuffer())
      .then(async (buf) => {
        const ctx = new AudioCtx();
        try {
          const decoded = await ctx.decodeAudioData(buf);
          const channel = decoded.getChannelData(0);
          const blockSize = Math.floor(channel.length / BAR_COUNT) || 1;
          const peaks: number[] = [];
          let max = 0.01;
          for (let i = 0; i < BAR_COUNT; i += 1) {
            let sum = 0;
            const start = i * blockSize;
            for (let j = 0; j < blockSize; j += 1) {
              sum += Math.abs(channel[start + j] || 0);
            }
            const avg = sum / blockSize;
            if (avg > max) max = avg;
            peaks.push(avg);
          }
          if (alive) {
            setDecodedState({ src, bars: peaks.map((p) => Math.max(0.14, p / max)) });
          }
        } finally {
          void ctx.close().catch(() => undefined);
        }
      })
      .catch(() => {
        // Fallback waveform stays rendered
      });

    return () => {
      alive = false;
    };
  }, [src]);

  useEffect(() => {
    onPlayingChange?.(isPlaying);
  }, [isPlaying, onPlayingChange]);

  useEffect(() => {
    if (duration > 0) {
      onProgressChange?.(Math.min(1, currentTime / duration));
    }
  }, [currentTime, duration, onProgressChange]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  async function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        setPlaybackError("");
        await audio.play();
      } catch {
        setPlaybackError("Press play once more to begin this sound.");
      }
      return;
    }
    audio.pause();
  }

  function seekToFraction(fraction: number) {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    const target = Math.max(0, Math.min(duration, fraction * duration));
    audio.currentTime = target;
    setCurrentTime(target);
  }

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;

  return (
    <div className="rounded-[1.15rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.9)] p-4 shadow-insetpaper sm:p-5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => {
          setIsPlaying(false);
          onEnded?.();
        }}
      >
        <track kind="captions" />
      </audio>

      <div className="grid gap-4">
        {playbackError ? (
          <p className="rounded-[0.85rem] bg-brass/10 px-3 py-2 text-sm text-ink-600">{playbackError}</p>
        ) : null}

        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
            onClick={togglePlayback}
            className="button-lift icon-button shrink-0 rounded-full bg-ink-900 text-paper-100 hover:bg-rosewood"
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
          </button>

          <div className="min-w-0 flex-1">
            {/* Tactile waveform scrubber */}
            <div
              role="slider"
              aria-label={`Seek ${title}`}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                seekToFraction((event.clientX - rect.left) / rect.width);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight") seekToFraction(progress + 0.05);
                if (event.key === "ArrowLeft") seekToFraction(progress - 0.05);
              }}
              className="flex h-11 cursor-pointer items-center gap-[3px]"
            >
              {bars.map((height, index) => {
                const filled = index / bars.length <= progress;
                return (
                  <span
                    key={index}
                    style={{ height: `${Math.round(height * 100)}%` }}
                    className={`flex-1 rounded-full transition-colors duration-150 ${
                      filled ? "bg-rosewood" : "bg-ink-200"
                    }`}
                  />
                );
              })}
            </div>
            <div className="mt-1 flex items-center justify-between font-mono text-[0.68rem] uppercase tracking-[0.14em] text-ink-400">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <label className="flex min-h-10 items-center gap-3 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.6)] px-4 text-sm text-ink-500">
            <Volume2 className="icon-svg h-4 w-4 text-ink-400" />
            <span className="sr-only">Volume</span>
            <input
              aria-label="Volume"
              type="range"
              min={0}
              max={1}
              step="0.01"
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
              className="audio-range w-full"
            />
          </label>

          <label className="flex min-h-10 items-center justify-between gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.6)] px-4 text-sm text-ink-500">
            <span>Speed</span>
            <select
              aria-label="Playback speed"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
              className="bg-transparent font-mono text-xs text-ink-800 focus:outline-none"
            >
              <option value={0.75}>0.75x</option>
              <option value={1}>1x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
