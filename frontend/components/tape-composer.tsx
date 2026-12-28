"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  Clock,
  Disc3,
  EyeOff,
  FileAudio,
  Heart,
  Link as LinkIcon,
  Loader2,
  Lock,
  Mic,
  Moon,
  Plus,
  RotateCcw,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { CassetteObject } from "@/components/cassette-object";
import { EndingFooter } from "@/components/ending-footer";
import { ExternalMediaEmbed } from "@/components/external-media-embed";
import { LocalAudioPlayer } from "@/components/local-audio-player";
import { ReceiverExperience } from "@/components/receiver-experience";
import { ShareKit } from "@/components/share-kit";
import { VoiceRecorder } from "@/components/voice-recorder";
import { IconButton } from "@/components/ui/button";
import { HeroTitle, SectionTitle } from "@/components/ui/typography";
import { useBlobUrls } from "@/hooks/use-blob-urls";
import { useFoley, useTheme } from "@/hooks/use-theme";
import { clientConfig } from "@/lib/config";
import { motionTokens, shellThemeList, typographyTokens } from "@/lib/design-tokens";
import { playFoley } from "@/lib/foley";
import {
  buildManagementUrl,
  buildShareUrl,
  createTape,
  deleteTape,
  extractSpotifyTrackId,
  extractYouTubeVideoId,
  newClientId,
  resolveMediaMetadata,
  rituals,
  savedTapeToComposerDraft,
  updateTape,
  validateAudioFile,
  youtubeEmbedUrl,
  type ComposerDraft,
  type ComposerSong,
  type SavedTape
} from "@/lib/mustape";

const emptyDraft: ComposerDraft = {
  recipient: "",
  title: "",
  inscription: "",
  senderNote: "",
  shellTheme: "ivory",
  sideBreakIndex: null,
  hidePreview: false,
  allowReply: true,
  passcode: "",
  removePasscode: false,
  openAt: "",
  expiresAt: "",
  maxOpens: null,
  songs: []
};

export function TapeComposer({
  mode = "create",
  initialTape,
  managementToken: initialManagementToken = ""
}: {
  mode?: "create" | "manage";
  initialTape?: SavedTape;
  managementToken?: string;
}) {
  const isManage = mode === "manage";
  const [draft, setDraft] = useState<ComposerDraft>(() =>
    initialTape ? savedTapeToComposerDraft(initialTape) : emptyDraft
  );
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [linkInput, setLinkInput] = useState("");
  const [resolvingLink, setResolvingLink] = useState(false);
  const [localTitle, setLocalTitle] = useState("");
  const [localArtist, setLocalArtist] = useState("");
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [activeSong, setActiveSong] = useState(0);
  const [previewSide, setPreviewSide] = useState<"A" | "B">("A");
  const [receiverPreviewOpen, setReceiverPreviewOpen] = useState(false);
  const [reelsActive, setReelsActive] = useState(false);
  const [progress, setProgress] = useState(0.24);
  const [privacyOpen, setPrivacyOpen] = useState(isManage && Boolean(initialTape?.hasPasscode || initialTape?.openAt || initialTape?.hidePreview));
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [sharePath, setSharePath] = useState(initialTape ? `/tape/${initialTape.shareId}` : "");
  const [savedShareId, setSavedShareId] = useState(initialTape?.shareId || "");
  const [savedManagementToken, setSavedManagementToken] = useState(initialManagementToken);
  const [hasPasscodeOnServer, setHasPasscodeOnServer] = useState(Boolean(initialTape?.hasPasscode));
  const [isSealing, setIsSealing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const { theme, toggleTheme } = useTheme();
  const { foleyEnabled, toggleFoley } = useFoley();
  const blobUrls = useBlobUrls();

  // Opt-in draft recovery for create mode (text & streaming links only; browser cannot persist File objects).
  useEffect(() => {
    if (isManage) return;
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(clientConfig.draftStorageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<ComposerDraft>;
        if (parsed.title || parsed.recipient || parsed.inscription || (parsed.songs && parsed.songs.length > 0)) {
          setDraft({
            ...emptyDraft,
            ...parsed,
            passcode: "",
            songs: (parsed.songs || []).filter((s) => s.type !== "local") as ComposerSong[]
          });
          setRestoredDraft(true);
        }
      } catch {
        // Ignore corrupt draft
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isManage]);

  useEffect(() => {
    if (isManage || savedShareId) return;
    const id = window.setTimeout(() => {
      try {
        const persistable = {
          ...draft,
          passcode: "", // never persist passcodes in localStorage
          songs: draft.songs.filter((s) => s.type !== "local")
        };
        const hasContent =
          persistable.recipient || persistable.title || persistable.inscription || persistable.songs.length > 0;
        if (hasContent) {
          window.localStorage.setItem(clientConfig.draftStorageKey, JSON.stringify(persistable));
        }
      } catch {
        // Ignore storage quota errors
      }
    }, 500);
    return () => window.clearTimeout(id);
  }, [draft, isManage, savedShareId]);

  const currentSong = draft.songs[activeSong];
  const localSrc = currentSong?.type === "local" ? blobUrls.get(currentSong) : "";
  const absoluteShareLink = useMemo(() => (sharePath ? buildShareUrl(sharePath) : ""), [sharePath]);
  const absoluteManagementLink = useMemo(
    () => (savedManagementToken ? buildManagementUrl(savedManagementToken) : ""),
    [savedManagementToken]
  );

  const previewTape = useMemo<SavedTape>(
    () => ({
      id: savedShareId || "preview",
      shareId: savedShareId || "preview",
      title: draft.title || "Untitled tape",
      recipient: draft.recipient || "Recipient",
      inscription: draft.inscription || "A note for them will appear here when the tape is opened.",
      senderNote: draft.senderNote,
      shellTheme: draft.shellTheme,
      hidePreview: draft.hidePreview,
      allowReply: draft.allowReply,
      hasReply: false,
      hasPasscode: Boolean(draft.passcode || hasPasscodeOnServer),
      isTimeLocked: false,
      isPasscodeLocked: false,
      openAt: draft.openAt || null,
      expiresAt: draft.expiresAt || null,
      maxOpens: draft.maxOpens,
      openCount: initialTape?.openCount || 0,
      sideBreakIndex: draft.sideBreakIndex,
      songCount: draft.songs.length,
      createdAt: initialTape?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      songs: draft.songs.map((song) => {
        if (song.type === "spotify") {
          return {
            id: song.clientId,
            type: "spotify",
            title: song.title,
            artist: song.artist,
            memory: song.memory,
            spotifyUrl: song.spotifyUrl,
            spotifyTrackId: song.spotifyTrackId,
            embedUrl: song.embedUrl,
            thumbnailUrl: song.thumbnailUrl
          };
        }
        if (song.type === "youtube") {
          return {
            id: song.clientId,
            type: "youtube",
            title: song.title,
            artist: song.artist,
            memory: song.memory,
            youtubeUrl: song.youtubeUrl,
            youtubeVideoId: song.youtubeVideoId,
            embedUrl: song.embedUrl,
            thumbnailUrl: song.thumbnailUrl
          };
        }
        return {
          id: song.clientId,
          type: "local",
          title: song.title,
          artist: song.artist,
          memory: song.memory,
          audioPath: "",
          audioUrl: blobUrls.getOrCreate(song)
        };
      })
    }),
    [blobUrls, draft, hasPasscodeOnServer, initialTape, savedShareId]
  );

  function updateDraft<K extends keyof ComposerDraft>(key: K, value: ComposerDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSavedNotice("");
  }

  function resetDraft() {
    draft.songs.forEach((s) => blobUrls.revoke(s.clientId));
    setDraft(emptyDraft);
    setActiveSong(0);
    setRestoredDraft(false);
    setError("");
    setSavedNotice("");
    window.localStorage.removeItem(clientConfig.draftStorageKey);
  }

  async function addStreamingLink() {
    setError("");
    const trimmed = linkInput.trim();
    const trackId = extractSpotifyTrackId(trimmed);
    const youtubeVideoId = extractYouTubeVideoId(trimmed);

    if (!trackId && !youtubeVideoId) {
      setError("Paste a valid HTTPS Spotify track link, spotify:track URI, or YouTube link.");
      return;
    }

    if (draft.songs.length >= clientConfig.maxSongs) {
      setError(`Keep this tape to ${clientConfig.maxSongs} songs or fewer.`);
      return;
    }

    setResolvingLink(true);
    let song: ComposerSong;
    try {
      const meta = await resolveMediaMetadata(trimmed);
      if (meta.type === "spotify") {
        song = {
          clientId: newClientId(),
          type: "spotify",
          title: meta.title,
          artist: meta.artist,
          memory: "",
          spotifyUrl: meta.canonicalUrl,
          spotifyTrackId: meta.spotifyTrackId,
          embedUrl: meta.embedUrl,
          thumbnailUrl: meta.thumbnailUrl
        };
      } else {
        song = {
          clientId: newClientId(),
          type: "youtube",
          title: meta.title,
          artist: meta.artist,
          memory: "",
          youtubeUrl: meta.canonicalUrl,
          youtubeVideoId: meta.youtubeVideoId,
          embedUrl: meta.embedUrl,
          thumbnailUrl: meta.thumbnailUrl
        };
      }
    } catch {
      // Graceful fallback if metadata lookup is temporarily unavailable
      if (trackId) {
        song = {
          clientId: newClientId(),
          type: "spotify",
          title: "Spotify Track",
          artist: "",
          memory: "",
          spotifyUrl: `https://open.spotify.com/track/${trackId}`,
          spotifyTrackId: trackId,
          embedUrl: `https://open.spotify.com/embed/track/${trackId}`
        };
      } else {
        song = {
          clientId: newClientId(),
          type: "youtube",
          title: "YouTube Track",
          artist: "",
          memory: "",
          youtubeUrl: `https://www.youtube.com/watch?v=${youtubeVideoId}`,
          youtubeVideoId: youtubeVideoId!,
          embedUrl: youtubeEmbedUrl(youtubeVideoId!)
        };
      }
    } finally {
      setResolvingLink(false);
    }

    playFoley("click", foleyEnabled);
    setDraft((current) => ({ ...current, songs: [...current.songs, song] }));
    setActiveSong(draft.songs.length);
    setLinkInput("");
  }

  function onChooseLocalFile(event: ChangeEvent<HTMLInputElement>) {
    setError("");
    const file = event.target.files?.[0];
    if (!file) return;
    if (!validateAudioFile(file)) {
      setError("Only mp3, wav, m4a, ogg, and webm audio files can be placed on a tape.");
      event.target.value = "";
      return;
    }
    if (file.size > clientConfig.maxUploadSizeMb * 1024 * 1024) {
      setError(`Each audio file must be under ${clientConfig.maxUploadSizeMb} MB.`);
      event.target.value = "";
      return;
    }
    setLocalFile(file);
    if (!localTitle) {
      setLocalTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  }

  function addLocalSong() {
    setError("");
    if (!localFile) {
      setError("Choose a song file before placing it on the tape.");
      return;
    }
    if (!localTitle.trim()) {
      setError("Give the local song a name before placing it on the tape.");
      return;
    }
    if (draft.songs.length >= clientConfig.maxSongs) {
      setError(`Keep this tape to ${clientConfig.maxSongs} songs or fewer.`);
      return;
    }

    const song: ComposerSong = {
      clientId: newClientId(),
      type: "local",
      title: localTitle.trim(),
      artist: localArtist.trim(),
      memory: "",
      file: localFile
    };
    blobUrls.getOrCreate(song);
    playFoley("click", foleyEnabled);
    setDraft((current) => ({ ...current, songs: [...current.songs, song] }));
    setActiveSong(draft.songs.length);
    setLocalFile(null);
    setLocalTitle("");
    setLocalArtist("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function addVoiceMemo(file: File, suggestedTitle: string) {
    setError("");
    const count = draft.songs.filter((s) => s.type === "local" && s.isVoiceMemo).length + 1;
    const song: ComposerSong = {
      clientId: newClientId(),
      type: "local",
      title: count === 1 ? suggestedTitle : `${suggestedTitle} #${count}`,
      artist: "Recorded live",
      memory: "",
      file,
      isVoiceMemo: true
    };
    blobUrls.getOrCreate(song);
    playFoley("click", foleyEnabled);
    setDraft((current) => ({ ...current, songs: [...current.songs, song] }));
    setActiveSong(draft.songs.length);
  }

  function updateSong(clientId: string, patch: Partial<ComposerSong>) {
    setDraft((current) => ({
      ...current,
      songs: current.songs.map((song) =>
        song.clientId === clientId ? ({ ...song, ...patch } as ComposerSong) : song
      )
    }));
    setSavedNotice("");
  }

  function removeSong(clientId: string) {
    blobUrls.revoke(clientId);
    playFoley("eject", foleyEnabled);
    setDraft((current) => {
      const nextSongs = current.songs.filter((song) => song.clientId !== clientId);
      setActiveSong((idx) => Math.max(0, Math.min(idx, nextSongs.length - 1)));
      return { ...current, songs: nextSongs };
    });
  }

  function moveSong(index: number, direction: -1 | 1) {
    setDraft((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.songs.length) return current;
      const songs = [...current.songs];
      [songs[index], songs[target]] = [songs[target], songs[index]];
      setActiveSong(target);
      return { ...current, songs };
    });
  }

  function validateDraft() {
    if (!draft.recipient.trim()) return "Add the recipient before sealing the tape.";
    if (!draft.title.trim()) return "Give this memory a title before sealing it.";
    if (!draft.inscription.trim()) return "Write a note for them before sealing the tape.";
    if (!draft.songs.length) return "Place at least one song or voice note on the tape.";
    if (draft.passcode.trim() && draft.passcode.trim().length < 3) {
      return "Passcode must be at least 3 characters.";
    }
    return "";
  }

  async function sealTape() {
    setError("");
    setSavedNotice("");
    const message = validateDraft();
    if (message) {
      setError(message);
      return;
    }

    setIsSealing(true);
    try {
      if (savedShareId && savedManagementToken) {
        const result = await updateTape(savedShareId, savedManagementToken, draft);
        setSavedShareId(result.tape.shareId);
        setSharePath(result.shareUrl);
        setHasPasscodeOnServer(result.tape.hasPasscode);
        setDraft(savedTapeToComposerDraft(result.tape));
        setSavedNotice("Changes saved to the same private link.");
      } else {
        const result = await createTape(draft);
        setSavedShareId(result.tape.shareId);
        setSavedManagementToken(result.managementToken);
        setSharePath(result.shareUrl);
        setHasPasscodeOnServer(result.tape.hasPasscode);
        window.localStorage.removeItem(clientConfig.draftStorageKey);
        setRestoredDraft(false);
        setSavedNotice("Your tape is sealed and ready to share.");
      }
      playFoley("seal", foleyEnabled);
    } catch (sealError) {
      setError(sealError instanceof Error ? sealError.message : "The tape could not be sealed.");
    } finally {
      setIsSealing(false);
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) {
      setDeleteConfirm(true);
      return;
    }
    if (!savedShareId || !savedManagementToken) return;
    setIsDeleting(true);
    setError("");
    try {
      await deleteTape(savedShareId, savedManagementToken);
      if (isManage) {
        setDeleted(true);
      } else {
        resetDraft();
        setSavedShareId("");
        setSavedManagementToken("");
        setSharePath("");
        setDeleteConfirm(false);
        setHasPasscodeOnServer(false);
      }
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "The tape could not be deleted.");
      setDeleteConfirm(false);
    } finally {
      setIsDeleting(false);
    }
  }

  function openPreview() {
    const message = validateDraft();
    if (message) {
      setError(message);
      return;
    }
    setError("");
    setReceiverPreviewOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (deleted) {
    return (
      <main data-theme={theme} className="min-h-screen overflow-x-hidden text-ink-800">
        <section className="paper-grain cinematic-room grid min-h-screen place-items-center px-5 py-10">
          <div className="relative z-10 mx-auto max-w-xl rounded-[2rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.86)] p-9 text-center shadow-object shadow-insetpaper">
            <p className="font-display text-4xl text-ink-900">The tape is gone.</p>
            <p className="mt-4 leading-7 text-ink-500">
              It has been permanently erased along with any uploaded audio. The receiver link no longer opens.
            </p>
            <Link
              href="/"
              className="button-lift touch-target mt-7 inline-flex items-center justify-center rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900"
            >
              Make a new tape
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (receiverPreviewOpen) {
    return <ReceiverExperience tape={previewTape} preview onReturn={() => setReceiverPreviewOpen(false)} />;
  }

  return (
    <main data-theme={theme} className="min-h-screen w-full overflow-x-hidden text-ink-800">
      {/* Hero & Live Tactile Cassette Stage */}
      <section className="paper-grain cinematic-room min-h-[100vh] px-5 py-6 sm:px-8 sm:py-7 lg:px-10">
        <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-[84rem] flex-col">
          <header className="relative z-10 flex items-center justify-between gap-4">
            <BrandLogo href={isManage ? "/" : "#compose"} />

            <nav aria-label="Primary" className="hidden items-center gap-8 text-sm text-ink-500 md:flex">
              {isManage ? (
                <span className="rounded-full border border-rosewood/30 bg-rosewood/[0.08] px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.18em] text-rosewood">
                  Managing tape · {initialTape?.openCount ?? 0} opens
                </span>
              ) : (
                <>
                  <a className="rounded-full px-1 py-2 transition hover:text-ink-900" href="#compose">Compose</a>
                  <a className="rounded-full px-1 py-2 transition hover:text-ink-900" href="#ritual">Ritual</a>
                  <a className="rounded-full px-1 py-2 transition hover:text-ink-900" href="#seal">Seal</a>
                </>
              )}
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={foleyEnabled ? "Mute cassette sound effects" : "Enable cassette sound effects"}
                onClick={toggleFoley}
                title={foleyEnabled ? "Cassette clicks on" : "Cassette clicks off"}
                className="button-lift icon-button rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.76)] text-ink-600 hover:border-brass hover:text-ink-900"
              >
                {foleyEnabled ? <Volume2 className="h-4 w-4 text-rosewood" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
                onClick={toggleTheme}
                className="button-lift icon-button rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.76)] text-ink-600 hover:border-brass hover:text-ink-900"
              >
                {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={sealTape}
                disabled={isSealing}
                className="button-lift touch-target inline-flex items-center gap-2 rounded-full bg-ink-900 px-5 text-sm font-medium text-paper-100 hover:bg-rosewood disabled:opacity-60"
              >
                <Share2 className="icon-svg h-4 w-4" />
                <span className="hidden sm:inline">{isSealing ? "Saving…" : savedShareId ? "Save tape" : "Seal tape"}</span>
              </button>
            </div>
          </header>

          <div className="relative z-10 grid flex-1 items-center gap-12 py-12 lg:grid-cols-[0.86fr_1.14fr] lg:py-8">
            <section className="max-w-xl" aria-labelledby="studio-title">
              <motion.p
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: motionTokens.durations.calm, ease: "easeOut" }}
                className={`mb-5 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-[0.2em] ${
                  isManage
                    ? "border-rosewood/35 bg-rosewood/[0.08] text-rosewood"
                    : "border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.65)] text-ink-500"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {isManage ? "Editing your sealed keepsake" : "A keepsake for sound"}
              </motion.p>

              <HeroTitle as={motion.h1} id="studio-title">
                {isManage ? draft.title || "Edit your tape" : "Make a tape that feels held."}
              </HeroTitle>

              <p className="mt-6 max-w-xl text-lg leading-8 text-ink-500">
                {isManage
                  ? `A tape for ${draft.recipient || "someone dear"}. Save anytime — uploaded songs stay safely intact unless you remove them.`
                  : "Compose a private cassette letter with songs, voice memos, a handwritten label, and a sealed link that opens like an envelope."}
              </p>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <a
                  href="#compose"
                  className="button-lift touch-target inline-flex items-center justify-center gap-2.5 rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900"
                >
                  {isManage ? "Edit composition" : "Begin the letter"}
                  <ArrowRight className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={openPreview}
                  className="button-lift touch-target inline-flex items-center justify-center rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.64)] px-6 text-sm font-medium text-ink-700 hover:border-brass hover:text-ink-900"
                >
                  Preview unboxing
                </button>
              </div>

              {/* Shell finish picker right beneath hero actions */}
              <div className="mt-9">
                <p className="mb-2.5 font-mono text-[0.68rem] uppercase tracking-[0.2em] text-ink-400">
                  Cassette shell · {shellThemeList.find((t) => t.id === draft.shellTheme)?.name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {shellThemeList.map((shell) => (
                    <button
                      key={shell.id}
                      type="button"
                      title={`${shell.name} — ${shell.tagline}`}
                      onClick={() => {
                        playFoley("click", foleyEnabled);
                        updateDraft("shellTheme", shell.id);
                      }}
                      className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                        draft.shellTheme === shell.id
                          ? "border-brass bg-[rgb(var(--surface))] text-ink-900 shadow-sm"
                          : "border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.5)] text-ink-500 hover:border-brass/60"
                      }`}
                    >
                      <span
                        style={{ background: shell.swatch }}
                        className="h-3.5 w-3.5 rounded-full border border-black/20"
                      />
                      {shell.name}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Right: Live 3D Tactile Cassette Preview + Active Track Player */}
            <div className="relative mx-auto grid w-full max-w-[36rem] gap-5">
              <Image
                src="/images/memory-strip.webp"
                alt="A small archival strip of music memories"
                width={360}
                height={520}
                priority
                className="pointer-events-none absolute -bottom-10 -right-8 z-0 hidden w-32 rotate-3 rounded-[0.9rem] border border-[rgb(var(--border))] opacity-80 shadow-object xl:block"
              />
              <CassetteObject
                title={draft.title}
                recipient={draft.recipient}
                shellTheme={draft.shellTheme}
                active={reelsActive}
                progress={progress}
                side={previewSide}
                songCount={draft.songs.length}
                activeIndex={activeSong}
                thumbnailUrl={currentSong && "thumbnailUrl" in currentSong ? currentSong.thumbnailUrl : undefined}
                canFlip={draft.songs.length > 1}
                onFlip={() => {
                  playFoley("flip", foleyEnabled);
                  setPreviewSide((s) => (s === "A" ? "B" : "A"));
                }}
              />

              <div className="relative z-10 rounded-[1.5rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.9)] p-5 shadow-object shadow-insetpaper">
                {currentSong ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={typographyTokens.caption}>
                          Side {previewSide} / {String(activeSong + 1).padStart(2, "0")} · {currentSong.type}
                        </p>
                        <h3 className="mt-1 truncate text-xl font-medium text-ink-900">{currentSong.title}</h3>
                        {currentSong.artist ? (
                          <p className="truncate text-sm text-ink-500">{currentSong.artist}</p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <IconButton
                          aria-label="Previous song"
                          onClick={() => setActiveSong((i) => (i <= 0 ? draft.songs.length - 1 : i - 1))}
                          disabled={draft.songs.length < 2}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </IconButton>
                        <IconButton
                          aria-label="Next song"
                          onClick={() => setActiveSong((i) => (i + 1 >= draft.songs.length ? 0 : i + 1))}
                          disabled={draft.songs.length < 2}
                        >
                          <ArrowRight className="h-4 w-4" />
                        </IconButton>
                      </div>
                    </div>

                    {currentSong.type === "local" ? (
                      localSrc ? (
                        <div className="mt-4">
                          <LocalAudioPlayer
                            src={localSrc}
                            title={currentSong.title}
                            onPlayingChange={setReelsActive}
                            onProgressChange={setProgress}
                          />
                        </div>
                      ) : null
                    ) : (
                      <ExternalMediaEmbed
                        provider={currentSong.type === "spotify" ? "Spotify" : "YouTube"}
                        embedUrl={currentSong.embedUrl}
                        sourceUrl={currentSong.type === "spotify" ? currentSong.spotifyUrl : currentSong.youtubeUrl}
                        title={currentSong.title}
                        onPlayingChange={setReelsActive}
                        onProgressChange={setProgress}
                      />
                    )}
                  </>
                ) : (
                  <div className="py-3 text-center">
                    <p className="font-display text-2xl text-ink-900">Your cassette awaits its first song.</p>
                    <p className="mt-1 text-sm text-ink-500">Paste a Spotify/YouTube link, upload audio, or record a voice memo below.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Composition Desk */}
      <section id="compose" className="relative bg-[rgb(var(--surface))] px-5 py-24 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[84rem]">
          {/* Receiver quiet reply shown inside manage mode */}
          {isManage && initialTape?.reply?.message ? (
            <div className="mb-10 rounded-[1.5rem] border border-moss/35 bg-moss/[0.08] p-6">
              <p className="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.2em] text-moss">
                <Heart className="h-3.5 w-3.5" />
                Quiet reply from {initialTape.reply.author || initialTape.recipient}
              </p>
              <p className="mt-3 whitespace-pre-line text-lg leading-8 text-ink-800">{initialTape.reply.message}</p>
            </div>
          ) : null}

          {restoredDraft ? (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-[1.2rem] border border-brass/40 bg-brass/[0.08] px-5 py-3 text-sm text-ink-700">
              <span>We kept your unfinished draft from your last visit.</span>
              <button
                type="button"
                onClick={resetDraft}
                className="inline-flex items-center gap-1.5 font-medium text-rosewood hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start fresh
              </button>
            </div>
          ) : null}

          <div className="grid gap-12 lg:grid-cols-[0.76fr_1.24fr]">
            <div>
              <p className={typographyTokens.eyebrow}>Composition desk</p>
              <SectionTitle className="mt-4 max-w-md">
                {isManage ? "Edit gently, keep the link." : "Place only what deserves to be remembered."}
              </SectionTitle>
              <p className="mt-5 max-w-md text-base leading-8 text-ink-500">
                Paragraph breaks in your letter are preserved. Pasting a Spotify or YouTube link automatically pulls the real song title, artist, and album cover.
              </p>
            </div>

            <div className="grid gap-5">
              <Field
                label="Recipient"
                value={draft.recipient}
                placeholder="Who is this for?"
                onChange={(v) => updateDraft("recipient", v)}
              />
              <Field
                label="Tape title"
                value={draft.title}
                placeholder="The night we kept driving"
                onChange={(v) => updateDraft("title", v)}
              />
              <label className="block">
                <span className="mb-2 block text-sm text-ink-500">A Note for Them</span>
                <textarea
                  value={draft.inscription}
                  onChange={(e) => updateDraft("inscription", e.target.value)}
                  rows={5}
                  placeholder={"Write the letter that opens the tape.\n\nParagraph breaks stay exactly as you write them."}
                  className="journal-field w-full resize-y rounded-[1.35rem] border px-6 py-4 text-base leading-8 text-ink-800 sm:text-lg"
                />
              </label>
              <Field
                label="Closing sign-off (optional)"
                value={draft.senderNote}
                placeholder="From the window seat, always."
                onChange={(v) => updateDraft("senderNote", v)}
              />
            </div>
          </div>

          {/* Add Songs Grid */}
          <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-2">
            {/* Spotify / YouTube */}
            <div className="grid h-full grid-rows-[auto_1fr_auto] gap-4 rounded-[1.6rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.78)] p-5 shadow-insetpaper">
              <div className="flex items-center gap-3">
                <LinkIcon className="h-5 w-5 text-rosewood" />
                <h3 className={typographyTokens.panelTitle}>Add Spotify or YouTube</h3>
              </div>
              <div className="grid content-start gap-3">
                <input
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void addStreamingLink();
                    }
                  }}
                  placeholder="https://open.spotify.com/track/... or YouTube link"
                  className="journal-field w-full rounded-full border px-5 text-sm text-ink-800 sm:text-base"
                />
                <button
                  type="button"
                  onClick={() => void addStreamingLink()}
                  disabled={resolvingLink}
                  className="button-lift touch-target inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink-900 px-5 text-sm font-medium text-paper-100 hover:bg-rosewood disabled:opacity-60"
                >
                  {resolvingLink ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {resolvingLink ? "Reading song details…" : "Add Track"}
                </button>
              </div>
              <p className="text-xs text-ink-400">Supports Spotify tracks, URIs, YouTube watch, Shorts, Music, and youtu.be links.</p>
            </div>

            {/* Local Audio + Voice Memo */}
            <div className="grid h-full grid-rows-[auto_1fr_auto] gap-4 rounded-[1.6rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.78)] p-5 shadow-insetpaper">
              <div className="flex items-center gap-3">
                <Upload className="h-5 w-5 text-rosewood" />
                <h3 className={typographyTokens.panelTitle}>Upload Audio or Voice Memo</h3>
              </div>
              <div className="grid gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                  onChange={onChooseLocalFile}
                  className="journal-field min-h-[3.2rem] w-full rounded-full border px-4 py-2 text-xs text-ink-600 file:mr-3 file:rounded-full file:border-0 file:bg-rosewood file:px-3.5 file:py-1.5 file:text-xs file:font-medium file:text-paper-100 sm:text-sm"
                />
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    value={localTitle}
                    onChange={(e) => setLocalTitle(e.target.value)}
                    placeholder="Song or memo title"
                    className="journal-field w-full rounded-full border px-5 text-sm text-ink-800"
                  />
                  <input
                    value={localArtist}
                    onChange={(e) => setLocalArtist(e.target.value)}
                    placeholder="Artist (optional)"
                    className="journal-field w-full rounded-full border px-5 text-sm text-ink-800"
                  />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={addLocalSong}
                    className="button-lift touch-target inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink-900 px-4 text-sm font-medium text-paper-100 hover:bg-rosewood"
                  >
                    <FileAudio className="h-4 w-4" />
                    Place Audio
                  </button>
                  <VoiceRecorder onRecorded={addVoiceMemo} />
                </div>
              </div>
              <p className="text-xs text-ink-400">
                {localFile
                  ? `${localFile.name} is ready to place.`
                  : `mp3, wav, m4a, ogg, webm · up to ${clientConfig.maxUploadSizeMb} MB each (${clientConfig.maxTotalUploadSizeMb} MB total).`}
              </p>
            </div>
          </div>

          {/* Tracklist Editor */}
          <div className="mt-8">
            <SongList
              songs={draft.songs}
              activeSong={activeSong}
              onSelect={setActiveSong}
              onMove={moveSong}
              onRemove={removeSong}
              onUpdate={updateSong}
            />
          </div>

          {/* Collapsible Privacy & Ritual Locks */}
          <div className="mt-8 rounded-[1.5rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.65)]">
            <button
              type="button"
              onClick={() => setPrivacyOpen((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left"
            >
              <div className="flex items-center gap-3">
                <Lock className="h-4 w-4 text-rosewood" />
                <div>
                  <p className="font-display text-2xl leading-none text-ink-900">Privacy & Keepsake Rituals</p>
                  <p className="mt-1 text-xs text-ink-500">
                    Optional passcode lock, time-capsule unlock date, expiring link, preview privacy, and listener reply.
                  </p>
                </div>
              </div>
              <ChevronDown className={`h-5 w-5 text-ink-400 transition ${privacyOpen ? "rotate-180" : ""}`} />
            </button>

            {privacyOpen ? (
              <div className="grid gap-5 border-t border-[rgb(var(--border))] p-6 md:grid-cols-2">
                <label className="grid gap-2">
                  <span className="flex items-center gap-1.5 text-sm text-ink-600">
                    <Lock className="h-3.5 w-3.5 text-rosewood" />
                    {hasPasscodeOnServer ? "Replace passcode (leave blank to keep current)" : "Passcode lock (optional)"}
                  </span>
                  <input
                    type="password"
                    value={draft.passcode}
                    onChange={(e) => {
                      updateDraft("passcode", e.target.value);
                      if (e.target.value) updateDraft("removePasscode", false);
                    }}
                    placeholder="e.g. a shared word or date"
                    className="journal-field w-full rounded-full border px-5 text-sm text-ink-800"
                  />
                  {hasPasscodeOnServer ? (
                    <label className="mt-1 flex items-center gap-2 text-xs text-ink-500">
                      <input
                        type="checkbox"
                        checked={draft.removePasscode}
                        onChange={(e) => updateDraft("removePasscode", e.target.checked)}
                      />
                      Remove existing passcode on save
                    </label>
                  ) : null}
                </label>

                <label className="grid gap-2">
                  <span className="flex items-center gap-1.5 text-sm text-ink-600">
                    <Clock className="h-3.5 w-3.5 text-brass" />
                    Time-capsule unlock date (optional)
                  </span>
                  <input
                    type="datetime-local"
                    value={draft.openAt}
                    onChange={(e) => updateDraft("openAt", e.target.value)}
                    className="journal-field w-full rounded-full border px-5 text-sm text-ink-800"
                  />
                </label>

                <label className="grid gap-2">
                  <span className="text-sm text-ink-600">Auto-expire after date (optional)</span>
                  <input
                    type="datetime-local"
                    value={draft.expiresAt}
                    onChange={(e) => updateDraft("expiresAt", e.target.value)}
                    className="journal-field w-full rounded-full border px-5 text-sm text-ink-800"
                  />
                </label>

                <label className="grid gap-2">
                  <span className="text-sm text-ink-600">Auto-expire after max opens (optional)</span>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={draft.maxOpens ?? ""}
                    onChange={(e) => updateDraft("maxOpens", e.target.value ? Number(e.target.value) : null)}
                    placeholder="Leave empty for forever"
                    className="journal-field w-full rounded-full border px-5 text-sm text-ink-800"
                  />
                </label>

                <label className="flex items-start gap-3 rounded-[1rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.65)] p-4 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    checked={draft.hidePreview}
                    onChange={(e) => updateDraft("hidePreview", e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <strong className="flex items-center gap-1.5 font-medium text-ink-900">
                      <EyeOff className="h-3.5 w-3.5" />
                      Keep link preview anonymous
                    </strong>
                    <span className="mt-0.5 block text-xs text-ink-500">
                      WhatsApp/iMessage cards show &ldquo;A sealed MusTape&rdquo; instead of the recipient name and title.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 rounded-[1rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.65)] p-4 text-sm text-ink-700">
                  <input
                    type="checkbox"
                    checked={draft.allowReply}
                    onChange={(e) => updateDraft("allowReply", e.target.checked)}
                    className="mt-1"
                  />
                  <span>
                    <strong className="flex items-center gap-1.5 font-medium text-ink-900">
                      <Heart className="h-3.5 w-3.5" />
                      Allow one quiet reply note
                    </strong>
                    <span className="mt-0.5 block text-xs text-ink-500">
                      Lets the recipient tuck a single private reply back inside your management view.
                    </span>
                  </span>
                </label>
              </div>
            ) : null}
          </div>

          {/* Seal & Share Kit */}
          <div id="seal" className="mt-8 grid gap-5 rounded-[1.5rem] border border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.82)] p-6 shadow-insetpaper">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-3xl text-ink-900">{savedShareId ? "Save Changes" : "Seal Tape"}</h3>
                <p className="mt-1 text-sm text-ink-500">
                  {savedShareId
                    ? "Updates go live on the same private receiver link."
                    : "Turn this composition into an unguessable 96-bit private link + QR keepsake card."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={sealTape}
                  disabled={isSealing}
                  className="button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900 disabled:opacity-60"
                >
                  <Share2 className="h-4 w-4" />
                  {isSealing ? "Saving…" : savedShareId ? "Save Tape" : "Seal Tape"}
                </button>
                {savedShareId && savedManagementToken ? (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isDeleting}
                    className={`button-lift touch-target inline-flex items-center justify-center gap-2 rounded-full border px-4 text-sm ${
                      deleteConfirm
                        ? "border-oxblood bg-oxblood text-paper-100"
                        : "border-oxblood/35 text-oxblood hover:bg-oxblood/10"
                    }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    {isDeleting ? "Deleting…" : deleteConfirm ? "Confirm Delete" : "Delete Tape"}
                  </button>
                ) : null}
              </div>
            </div>

            {deleteConfirm && !isDeleting ? (
              <p className="rounded-[1rem] bg-oxblood/10 px-4 py-3 text-sm text-oxblood">
                This permanently destroys the tape and all uploaded audio.{" "}
                <button type="button" onClick={() => setDeleteConfirm(false)} className="underline">
                  Cancel
                </button>
              </p>
            ) : null}
            {error ? <p role="alert" className="rounded-[1rem] bg-oxblood/10 px-4 py-3 text-sm text-oxblood">{error}</p> : null}
            {savedNotice ? <p role="status" className="rounded-[1rem] bg-moss/10 px-4 py-3 text-sm text-moss">{savedNotice}</p> : null}

            {absoluteShareLink ? (
              <ShareKit
                shareUrl={absoluteShareLink}
                managementUrl={isManage ? undefined : absoluteManagementLink}
                title={draft.title || "Untitled tape"}
                recipient={draft.recipient || "Recipient"}
                shellTheme={draft.shellTheme}
                songCount={draft.songs.length}
              />
            ) : null}
          </div>
        </div>
      </section>

      {!isManage ? (
        <section id="ritual" className="px-5 py-28 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-[84rem]">
            <div className="max-w-2xl">
              <p className={typographyTokens.eyebrow}>The ritual</p>
              <SectionTitle className="mt-4">Three gestures. No machinery showing.</SectionTitle>
            </div>
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {rituals.map((ritual, index) => {
                const Icon = ritual.icon;
                return (
                  <motion.article
                    key={ritual.title}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-80px" }}
                    transition={{ delay: index * 0.08, duration: motionTokens.durations.calm, ease: "easeOut" }}
                    className="button-lift rounded-[1.6rem] border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.68)] p-8 shadow-insetpaper"
                  >
                    <Icon className="h-5 w-5 text-rosewood" />
                    <h3 className="mt-7 font-display text-3xl text-ink-900">{ritual.title}</h3>
                    <p className="mt-3 leading-7 text-ink-500">{ritual.text}</p>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      <EndingFooter />
    </main>
  );
}

function Field({
  label,
  value,
  placeholder,
  onChange
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-ink-500">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="journal-field w-full rounded-full border px-6 text-base text-ink-800 sm:text-lg"
      />
    </label>
  );
}

function SongList({
  songs,
  activeSong,
  onSelect,
  onMove,
  onRemove,
  onUpdate
}: {
  songs: ComposerSong[];
  activeSong: number;
  onSelect: (index: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (clientId: string) => void;
  onUpdate: (clientId: string, patch: Partial<ComposerSong>) => void;
}) {
  if (!songs.length) {
    return (
      <div className="rounded-[1.6rem] border border-dashed border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.55)] p-8 text-center">
        <Disc3 className="mx-auto h-6 w-6 text-rosewood" />
        <p className="mt-4 font-display text-3xl text-ink-900">No pulse has been placed yet.</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-ink-500">
          Paste a Spotify or YouTube link, upload an audio file, or record a quick voice memo to start your tape.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3.5 xl:grid-cols-2" aria-label="Songs on this tape">
      {songs.map((song, index) => (
        <article
          key={song.clientId}
          className={`button-lift rounded-[1.25rem] border p-4 ${
            index === activeSong
              ? "border-rosewood bg-rosewood/[0.08]"
              : "border-[rgb(var(--border))] bg-[rgb(var(--paper-100)/0.66)]"
          }`}
        >
          <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
            <button type="button" onClick={() => onSelect(index)} className="flex min-w-0 items-center gap-3 text-left">
              {"thumbnailUrl" in song && song.thumbnailUrl ? (
                <img src={song.thumbnailUrl} alt="" className="h-12 w-12 shrink-0 rounded-[0.55rem] object-cover shadow-sm" />
              ) : (
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[0.55rem] bg-ink-100 text-rosewood">
                  {song.type === "local" && song.isVoiceMemo ? <Mic className="h-5 w-5" /> : <FileAudio className="h-5 w-5" />}
                </span>
              )}
              <span className="min-w-0">
                <span className="block font-mono text-[0.68rem] uppercase tracking-[0.16em] text-ink-400">
                  {String(index + 1).padStart(2, "0")} / {song.type}
                  {song.type === "local" && song.existingSongId ? " · saved" : ""}
                </span>
                <span className="mt-0.5 block truncate text-lg font-medium text-ink-900">{song.title}</span>
                {song.artist ? <span className="block truncate text-xs text-ink-500">{song.artist}</span> : null}
              </span>
            </button>
            <div className="flex flex-wrap gap-1.5 md:justify-end">
              <IconButton aria-label="Move song up" onClick={() => onMove(index, -1)} disabled={index === 0}>
                <ArrowUp className="h-4 w-4" />
              </IconButton>
              <IconButton aria-label="Move song down" onClick={() => onMove(index, 1)} disabled={index === songs.length - 1}>
                <ArrowDown className="h-4 w-4" />
              </IconButton>
              <IconButton
                aria-label="Remove song"
                onClick={() => onRemove(song.clientId)}
                className="border-oxblood/30 text-oxblood hover:border-oxblood hover:bg-oxblood/10 hover:text-oxblood"
              >
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>
          </div>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              value={song.title}
              onChange={(e) => onUpdate(song.clientId, { title: e.target.value })}
              placeholder="Track title"
              className="rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.85)] px-3.5 py-1.5 text-sm text-ink-800"
            />
            <input
              value={song.artist}
              onChange={(e) => onUpdate(song.clientId, { artist: e.target.value })}
              placeholder="Artist"
              className="rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--surface)/0.85)] px-3.5 py-1.5 text-sm text-ink-800"
            />
          </div>

          <label className="mt-2.5 block">
            <span className="mb-1.5 block text-xs text-ink-500">Memory beside this song</span>
            <textarea
              value={song.memory}
              onChange={(e) => onUpdate(song.clientId, { memory: e.target.value })}
              rows={2}
              placeholder="Where does this song still live?"
              className="journal-field min-h-[4.2rem] w-full resize-none rounded-[0.95rem] border px-4 py-2.5 text-sm leading-6 text-ink-800"
            />
          </label>
        </article>
      ))}
    </div>
  );
}
