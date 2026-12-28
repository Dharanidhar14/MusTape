"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  Clock,
  FileAudio,
  Heart,
  Lock,
  Moon,
  Send,
  Sparkles,
  Sun,
  Volume2,
  VolumeX
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { CassetteObject } from "@/components/cassette-object";
import { EndingFooter } from "@/components/ending-footer";
import { ExternalMediaEmbed } from "@/components/external-media-embed";
import { LocalAudioPlayer } from "@/components/local-audio-player";
import { Button, IconButton } from "@/components/ui/button";
import { useFoley, useTheme } from "@/hooks/use-theme";
import { motionTokens, shellThemes, typographyTokens } from "@/lib/design-tokens";
import { playFoley } from "@/lib/foley";
import { submitTapeReply, unlockTape, type SavedTape } from "@/lib/mustape";

function splitSides(tape: SavedTape) {
  const songs = tape.songs;
  if (songs.length < 2) return { sideA: songs, sideB: [] as SavedTape["songs"] };
  const splitIdx =
    tape.sideBreakIndex && tape.sideBreakIndex > 0 && tape.sideBreakIndex < songs.length
      ? tape.sideBreakIndex
      : Math.ceil(songs.length / 2);
  return {
    sideA: songs.slice(0, splitIdx),
    sideB: songs.slice(splitIdx)
  };
}

function useCountdown(targetIso: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!targetIso) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetIso]);

  if (!targetIso) return { done: true, label: "" };
  const diff = new Date(targetIso).getTime() - now;
  if (diff <= 0) return { done: true, label: "" };
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  const parts = [
    days > 0 ? `${days}d` : null,
    `${String(hours).padStart(2, "0")}h`,
    `${String(mins).padStart(2, "0")}m`,
    `${String(secs).padStart(2, "0")}s`
  ].filter(Boolean);
  return { done: false, label: parts.join(" · ") };
}

export function ReceiverExperience({
  tape: initialTape,
  preview = false,
  onReturn,
  onTapeUnlocked,
  initialUnlockGrant = ""
}: {
  tape: SavedTape;
  preview?: boolean;
  onReturn?: () => void;
  onTapeUnlocked?: (tape: SavedTape, grant: string) => void;
  initialUnlockGrant?: string;
}) {
  const [tape, setTape] = useState<SavedTape>(initialTape);
  const [unlockGrant, setUnlockGrant] = useState(initialUnlockGrant);
  const sessionKey = useMemo(() => `mustape-opened-${tape.shareId}`, [tape.shareId]);
  const [openedState, setOpenedState] = useState(false);
  const [activeSongId, setActiveSongId] = useState(initialTape.songs[0]?.id || "");
  const [reelsActive, setReelsActive] = useState(false);
  const [progress, setProgress] = useState(0.22);
  const [side, setSide] = useState<"A" | "B">("A");
  const { theme, toggleTheme } = useTheme();
  const { foleyEnabled, toggleFoley } = useFoley();
  const shouldReduceMotion = useReducedMotion();

  const countdown = useCountdown(tape.isTimeLocked ? tape.openAt : null);
  const shellMeta = shellThemes[tape.shellTheme] || shellThemes.ivory;
  const { sideA, sideB } = useMemo(() => splitSides(tape), [tape]);
  const canFlip = sideB.length > 0;
  const visibleSongs = side === "A" ? sideA : sideB;

  const activeSongIndex = Math.max(0, tape.songs.findIndex((s) => s.id === activeSongId));
  const activeSong = tape.songs[activeSongIndex] || tape.songs[0];

  const opened =
    openedState ||
    (!preview && typeof window !== "undefined" && (() => {
      try {
        return window.sessionStorage.getItem(sessionKey) === "true";
      } catch {
        return false;
      }
    })());

  function openTape() {
    playFoley("seal", foleyEnabled);
    setOpenedState(true);
    if (!preview) {
      try {
        window.sessionStorage.setItem(sessionKey, "true");
      } catch {
        // Ignore storage errors
      }
    }
  }

  function selectSong(songId: string) {
    playFoley("click", foleyEnabled);
    setActiveSongId(songId);
    setReelsActive(false);
    setProgress(0.08);
    if (sideB.some((s) => s.id === songId)) setSide("B");
    else setSide("A");
  }

  function flipSide() {
    if (!canFlip) return;
    playFoley("flip", foleyEnabled);
    const nextSide = side === "A" ? "B" : "A";
    setSide(nextSide);
    const target = nextSide === "A" ? sideA[0] : sideB[0];
    if (target) {
      setActiveSongId(target.id);
      setReelsActive(false);
      setProgress(0.08);
    }
  }

  function stepSong(direction: -1 | 1) {
    if (!tape.songs.length) return;
    const nextIndex = (activeSongIndex + direction + tape.songs.length) % tape.songs.length;
    selectSong(tape.songs[nextIndex].id);
  }

  const showTimeLock = !preview && tape.isTimeLocked && !countdown.done;
  const showPasscodeLock = !preview && !showTimeLock && tape.isPasscodeLocked;

  const createdLabel = useMemo(() => {
    const d = new Date(tape.createdAt);
    if (Number.isNaN(d.getTime()) || d.getFullYear() < 2000) return undefined;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }, [tape.createdAt]);

  return (
    <main data-theme={theme} className="relative min-h-screen w-full overflow-x-hidden text-ink-800">
      {/* Soft ambient aura tinted to the cassette shell & active song */}
      <div
        aria-hidden
        style={{
          background: `radial-gradient(ellipse 60% 45% at 62% 28%, ${shellMeta.accent}24, transparent 70%)`
        }}
        className="pointer-events-none fixed inset-0 z-0 transition-colors duration-700"
      />

      <section className="paper-grain cinematic-room relative z-10 min-h-[104vh] px-5 py-6 sm:px-8 sm:py-7 lg:px-10">
        <div className="mx-auto flex min-h-[calc(104vh-3rem)] w-full max-w-[80rem] flex-col">
          <header className="relative z-10 flex items-center justify-between gap-3">
            <BrandLogo href="/" />
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={foleyEnabled ? "Mute cassette sound effects" : "Enable cassette sound effects"}
                onClick={toggleFoley}
                title={foleyEnabled ? "Cassette clicks on" : "Cassette clicks off"}
                className="button-lift icon-button rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.72)] text-ink-600 hover:border-brass hover:text-ink-900"
              >
                {foleyEnabled ? <Volume2 className="h-4 w-4 text-rosewood" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
                onClick={toggleTheme}
                className="button-lift icon-button rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.72)] text-ink-600 hover:border-brass hover:text-ink-900"
              >
                {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
              {preview ? (
                <button
                  type="button"
                  onClick={onReturn}
                  className="button-lift touch-target inline-flex items-center gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.8)] px-4 text-sm text-ink-700 hover:border-brass hover:text-ink-900"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">Back to Studio</span>
                </button>
              ) : (
                <Link
                  href="/"
                  className="button-lift touch-target inline-flex items-center gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.8)] px-4 text-sm text-ink-700 hover:border-brass hover:text-ink-900"
                >
                  <Sparkles className="h-3.5 w-3.5 text-rosewood" />
                  <span className="hidden sm:inline">Make one</span>
                </Link>
              )}
            </div>
          </header>

          <div className="relative z-10 grid flex-1 items-center py-12 sm:py-16">
            <AnimatePresence mode="wait">
              {showTimeLock ? (
                <TimeLockedView key="time-locked" tape={tape} countdown={countdown.label} />
              ) : showPasscodeLock ? (
                <PasscodeLockedView
                  key="passcode-locked"
                  tape={tape}
                  onUnlocked={(unlockedTape, grant) => {
                    playFoley("seal", foleyEnabled);
                    setTape(unlockedTape);
                    setUnlockGrant(grant);
                    setActiveSongId(unlockedTape.songs[0]?.id || "");
                    onTapeUnlocked?.(unlockedTape, grant);
                    openTape();
                  }}
                />
              ) : !opened ? (
                <SealedSleeve
                  key="sealed"
                  tape={tape}
                  dateLabel={createdLabel}
                  onOpen={openTape}
                  shouldReduceMotion={Boolean(shouldReduceMotion)}
                />
              ) : (
                <motion.div
                  key="opened"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 20, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: motionTokens.durations.reveal, ease: motionTokens.gentleEase }}
                  className="grid gap-12"
                >
                  <div className="grid gap-12 lg:grid-cols-[0.84fr_1.16fr] lg:items-start">
                    {/* Left: Title + Tactile Cassette */}
                    <section className="grid gap-8 lg:sticky lg:top-8">
                      <div>
                        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.65)] px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-ink-500">
                          <Sparkles className="h-3.5 w-3.5 text-rosewood" />
                          A tape for {tape.recipient}
                        </p>
                        <h1 className={typographyTokens.receiverTitle}>{tape.title}</h1>
                        {tape.senderNote ? (
                          <p className="mt-5 max-w-xl whitespace-pre-line break-words text-lg leading-8 text-ink-500">
                            {tape.senderNote}
                          </p>
                        ) : null}
                      </div>

                      <CassetteObject
                        title={tape.title}
                        recipient={tape.recipient}
                        shellTheme={tape.shellTheme}
                        active={reelsActive}
                        progress={progress}
                        side={side}
                        songCount={tape.songs.length}
                        activeIndex={activeSongIndex}
                        thumbnailUrl={activeSong && "thumbnailUrl" in activeSong ? activeSong.thumbnailUrl : undefined}
                        canFlip={canFlip}
                        onFlip={flipSide}
                        dateLabel={createdLabel}
                      />

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <IconButton aria-label="Previous song" onClick={() => stepSong(-1)} disabled={tape.songs.length < 2}>
                            <ChevronLeft className="h-4 w-4" />
                          </IconButton>
                          <IconButton aria-label="Next song" onClick={() => stepSong(1)} disabled={tape.songs.length < 2}>
                            <ArrowRight className="h-4 w-4" />
                          </IconButton>
                        </div>
                        <p className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-ink-400">
                          {reelsActive ? "Now spinning" : "Paused"} · Side {side}
                        </p>
                      </div>
                    </section>

                    {/* Right: Active Player + Tracklist */}
                    <div className="grid gap-6">
                      {activeSong ? (
                        <div className="rounded-[1.8rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.92)] p-5 shadow-object shadow-insetpaper sm:p-7">
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className={typographyTokens.caption}>
                                Track {String(activeSongIndex + 1).padStart(2, "0")} · {activeSong.type}
                              </p>
                              <h2 className="mt-2 break-words font-display text-3xl text-ink-900 sm:text-4xl">
                                {activeSong.title}
                              </h2>
                              {activeSong.artist ? (
                                <p className="mt-1 break-words text-sm text-ink-500">{activeSong.artist}</p>
                              ) : null}
                            </div>
                          </div>

                          {activeSong.memory ? (
                            <p className="mt-4 whitespace-pre-line break-words rounded-[1rem] border-l-2 border-rosewood/50 bg-[rgb(var(--surface-muted)/0.75)] px-4 py-3 text-base leading-7 text-ink-700">
                              {activeSong.memory}
                            </p>
                          ) : null}

                          {activeSong.type === "local" ? (
                            <div className="mt-5">
                              <LocalAudioPlayer
                                src={activeSong.audioUrl}
                                title={activeSong.title}
                                onPlayingChange={setReelsActive}
                                onProgressChange={setProgress}
                                onEnded={() => {
                                  if (tape.songs.length > 1) stepSong(1);
                                }}
                              />
                            </div>
                          ) : (
                            <ExternalMediaEmbed
                              provider={activeSong.type === "spotify" ? "Spotify" : "YouTube"}
                              embedUrl={activeSong.embedUrl}
                              sourceUrl={activeSong.type === "spotify" ? activeSong.spotifyUrl : activeSong.youtubeUrl}
                              title={activeSong.title}
                              onPlayingChange={setReelsActive}
                              onProgressChange={setProgress}
                              onEnded={() => {
                                if (tape.songs.length > 1) stepSong(1);
                              }}
                            />
                          )}
                        </div>
                      ) : null}

                      {/* Side A / Side B Tracklist */}
                      <div className="rounded-[1.6rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.78)] p-4 shadow-insetpaper sm:p-5">
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => (side !== "A" ? flipSide() : undefined)}
                              className={`rounded-full px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.18em] transition ${
                                side === "A"
                                  ? "bg-ink-900 text-paper-100"
                                  : "border border-[rgb(var(--border))] text-ink-500 hover:border-brass"
                              }`}
                            >
                              Side A ({sideA.length})
                            </button>
                            {canFlip ? (
                              <button
                                type="button"
                                onClick={() => (side !== "B" ? flipSide() : undefined)}
                                className={`rounded-full px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.18em] transition ${
                                  side === "B"
                                    ? "bg-ink-900 text-paper-100"
                                    : "border border-[rgb(var(--border))] text-ink-500 hover:border-brass"
                                }`}
                              >
                                Side B ({sideB.length})
                              </button>
                            ) : null}
                          </div>
                          <span className="font-mono text-[0.68rem] uppercase tracking-[0.16em] text-ink-400">
                            {tape.songs.length} total
                          </span>
                        </div>

                        <div className="grid gap-2.5">
                          {visibleSongs.map((song, idx) => {
                            const globalIndex = side === "A" ? idx : sideA.length + idx;
                            const isCurrent = song.id === activeSong?.id;
                            return (
                              <button
                                type="button"
                                key={song.id}
                                onClick={() => selectSong(song.id)}
                                className={`button-lift group flex items-center justify-between gap-3 rounded-[1rem] border p-3.5 text-left ${
                                  isCurrent
                                    ? "border-rosewood bg-rosewood/[0.08]"
                                    : "border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.65)] hover:border-brass"
                                }`}
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="font-mono text-xs text-ink-400">
                                    {String(globalIndex + 1).padStart(2, "0")}
                                  </span>
                                  {"thumbnailUrl" in song && song.thumbnailUrl ? (
                                    <img
                                      src={song.thumbnailUrl}
                                      alt=""
                                      className="h-9 w-9 shrink-0 rounded-[0.4rem] object-cover"
                                    />
                                  ) : (
                                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[0.4rem] bg-ink-100 text-rosewood">
                                      <FileAudio className="h-4 w-4" />
                                    </span>
                                  )}
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm font-medium text-ink-900 sm:text-base">
                                      {song.title}
                                    </span>
                                    <span className="block truncate text-xs text-ink-500">
                                      {song.artist || (song.type === "local" ? "Uploaded sound" : `${song.type} trace`)}
                                    </span>
                                  </span>
                                </div>
                                {isCurrent && reelsActive ? (
                                  <span className="flex shrink-0 items-end gap-[2px] pr-1">
                                    <span className="h-3 w-[3px] animate-pulse rounded-full bg-rosewood" />
                                    <span className="h-4 w-[3px] animate-pulse rounded-full bg-rosewood [animation-delay:120ms]" />
                                    <span className="h-2.5 w-[3px] animate-pulse rounded-full bg-rosewood [animation-delay:240ms]" />
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Multi-paragraph keepsake letter */}
                  <section className="letter-card rounded-[1.8rem] border p-7 sm:p-10" aria-labelledby="note-for-them">
                    <p className={typographyTokens.caption}>Liner notes</p>
                    <p id="note-for-them" className="mt-2 font-display text-[clamp(2.2rem,3.6vw,3.4rem)] leading-none text-ink-900">
                      A Note for Them
                    </p>
                    <p className="mt-7 max-w-3xl whitespace-pre-line break-words text-lg leading-9 text-ink-600 sm:text-xl">
                      {tape.inscription}
                    </p>
                  </section>

                  {/* Optional quiet reply note */}
                  {!preview && tape.allowReply ? (
                    <ReplyCard
                      shareId={tape.shareId}
                      unlockGrant={unlockGrant}
                      alreadyReplied={tape.hasReply}
                      defaultAuthor={tape.recipient}
                    />
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>
      <EndingFooter />
    </main>
  );
}

function SealedSleeve({
  tape,
  dateLabel,
  onOpen,
  shouldReduceMotion
}: {
  tape: SavedTape;
  dateLabel?: string;
  onOpen: () => void;
  shouldReduceMotion: boolean;
}) {
  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -22, scale: 0.97, filter: "blur(8px)" }}
      transition={{ duration: motionTokens.durations.reveal, ease: motionTokens.gentleEase }}
      className="mx-auto grid w-full max-w-3xl place-items-center text-center"
    >
      <div className="relative w-full rounded-[2.4rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.82)] p-7 shadow-object shadow-insetpaper sm:p-11">
        <motion.div
          animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: motionTokens.durations.drift, repeat: Infinity, ease: "easeInOut" }}
          className="relative mx-auto max-w-[26rem]"
        >
          <CassetteObject
            title={tape.title}
            recipient={tape.recipient}
            shellTheme={tape.shellTheme}
            active={false}
            progress={0.18}
            songCount={tape.songCount || tape.songs.length}
            activeIndex={0}
            dateLabel={dateLabel}
          />
          {/* Paper wax-seal band across the sealed cassette */}
          <div className="pointer-events-none absolute inset-x-4 top-1/2 flex -translate-y-1/2 items-center justify-center">
            <div className="h-[2px] flex-1 bg-rosewood/45" />
            <span className="mx-2 grid h-11 w-11 place-items-center rounded-full border-2 border-[#f4e4ce]/80 bg-rosewood font-display text-sm text-[#fdf6ec] shadow-lg">
              M
            </span>
            <div className="h-[2px] flex-1 bg-rosewood/45" />
          </div>
        </motion.div>

        <p className="mt-9 inline-flex items-center gap-2 rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.72)] px-4 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-ink-500">
          This tape is still sealed
        </p>
        <h1 className={typographyTokens.sealedTitle}>{tape.title}</h1>
        <p className="mt-5 text-xl leading-8 text-ink-600">Left quietly for {tape.recipient}.</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-ink-400">Open when the room gets quiet.</p>
        <Button onClick={onOpen} className="mt-9 gap-2.5 px-8">
          Break the Seal & Listen
        </Button>
      </div>
    </motion.section>
  );
}

function TimeLockedView({ tape, countdown }: { tape: SavedTape; countdown: string }) {
  const unlockDate = tape.openAt
    ? new Date(tape.openAt).toLocaleString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      })
    : "";

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto w-full max-w-2xl rounded-[2.2rem] border border-brass/40 bg-[rgb(var(--surface)/0.86)] p-8 text-center shadow-object sm:p-12"
    >
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-brass/40 bg-brass/10 text-brass">
        <Clock className="h-6 w-6" />
      </span>
      <p className="mt-6 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-ink-400">Time-capsule sealed</p>
      <h1 className="mt-3 font-display text-4xl text-ink-900 sm:text-5xl">{tape.title}</h1>
      <p className="mt-4 text-lg text-ink-500">
        A tape for <strong className="text-ink-800">{tape.recipient}</strong> is waiting patiently.
      </p>
      <p className="mt-7 rounded-[1.2rem] border border-brass/30 bg-[rgb(var(--paper-100))] px-5 py-4 font-mono text-2xl tracking-[0.12em] text-ink-900 sm:text-3xl">
        {countdown}
      </p>
      <p className="mt-4 text-sm text-ink-400">Opens on {unlockDate}</p>
    </motion.section>
  );
}

function PasscodeLockedView({
  tape,
  onUnlocked
}: {
  tape: SavedTape;
  onUnlocked: (tape: SavedTape, grant: string) => void;
}) {
  const [passcode, setPasscode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!passcode.trim()) {
      setError("Enter the passcode to open this tape.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await unlockTape(tape.shareId, passcode);
      onUnlocked(result.tape, result.grant);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That passcode does not open this tape.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto w-full max-w-xl rounded-[2.2rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.86)] p-8 text-center shadow-object sm:p-11"
    >
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-rosewood/30 bg-rosewood/[0.08] text-rosewood">
        <Lock className="h-6 w-6" />
      </span>
      <p className="mt-6 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-ink-400">Locked keepsake</p>
      <h1 className="mt-3 font-display text-4xl text-ink-900">{tape.title}</h1>
      <p className="mt-3 text-base text-ink-500">
        For <strong className="text-ink-800">{tape.recipient}</strong>. Enter the secret word to break the seal.
      </p>
      <form onSubmit={handleSubmit} className="mt-7 grid gap-3">
        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="Secret word or passcode"
          autoFocus
          className="journal-field w-full rounded-full border px-6 text-center text-base text-ink-900"
        />
        {error ? <p role="alert" className="text-sm text-oxblood">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900 disabled:opacity-60"
        >
          {busy ? "Checking…" : "Unlock Tape"}
        </button>
      </form>
    </motion.section>
  );
}

function ReplyCard({
  shareId,
  unlockGrant,
  alreadyReplied,
  defaultAuthor
}: {
  shareId: string;
  unlockGrant: string;
  alreadyReplied: boolean;
  defaultAuthor: string;
}) {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(alreadyReplied);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    setBusy(true);
    setError("");
    try {
      await submitTapeReply(shareId, message.trim(), defaultAuthor, unlockGrant);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your note.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[1.6rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.78)] p-6 shadow-insetpaper sm:p-8">
      <div className="flex items-center gap-2 text-rosewood">
        <Heart className="h-4 w-4" />
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.2em]">Quiet reply</p>
      </div>
      {sent ? (
        <p className="mt-3 font-display text-2xl text-ink-900">Your note has been tucked back inside their tape.</p>
      ) : (
        <form onSubmit={handleSend} className="mt-4 grid gap-3">
          <p className="text-sm text-ink-500">Leave a single quiet line back for the sender, if you want to.</p>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Write what this tape made you feel…"
            className="journal-field w-full resize-none rounded-[1.1rem] border px-5 py-4 text-base text-ink-800"
          />
          {error ? <p role="alert" className="text-sm text-oxblood">{error}</p> : null}
          <div>
            <button
              type="submit"
              disabled={busy || !message.trim()}
              className="button-lift touch-target inline-flex items-center gap-2 rounded-full bg-ink-900 px-6 text-sm text-paper-100 hover:bg-rosewood disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {busy ? "Sending…" : "Send Quiet Note"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
