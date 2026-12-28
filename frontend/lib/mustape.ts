import { Archive, CassetteTape, Feather } from "lucide-react";
import { apiBaseUrl, appBaseUrl, clientConfig } from "@/lib/config";
import type { ShellThemeId } from "@/lib/design-tokens";
import { apiUnavailableMessage, userFacingApiError } from "@/lib/errors";

export type SavedSong =
  | {
      id: string;
      type: "spotify";
      title: string;
      artist: string;
      memory: string;
      spotifyUrl: string;
      spotifyTrackId: string;
      embedUrl: string;
      thumbnailUrl?: string;
    }
  | {
      id: string;
      type: "youtube";
      title: string;
      artist: string;
      memory: string;
      youtubeUrl: string;
      youtubeVideoId: string;
      embedUrl: string;
      thumbnailUrl?: string;
    }
  | {
      id: string;
      type: "local";
      title: string;
      artist: string;
      memory: string;
      audioUrl: string;
      audioPath: string;
    };

export type TapeReply = {
  message: string;
  author: string;
  createdAt: string;
};

export type SavedTape = {
  id: string;
  shareId: string;
  title: string;
  recipient: string;
  inscription: string;
  senderNote: string;
  shellTheme: ShellThemeId;
  hidePreview: boolean;
  allowReply: boolean;
  hasReply: boolean;
  reply?: TapeReply | null;
  hasPasscode: boolean;
  isTimeLocked: boolean;
  isPasscodeLocked: boolean;
  openAt: string | null;
  expiresAt: string | null;
  maxOpens: number | null;
  openCount: number;
  sideBreakIndex: number | null;
  songCount: number;
  songs: SavedSong[];
  createdAt: string;
  updatedAt: string;
};

export type TapePreviewMeta = {
  shareId: string;
  hidden: boolean;
  title: string;
  recipient: string;
  shellTheme: ShellThemeId;
  songCount: number;
  isTimeLocked: boolean;
  hasPasscode: boolean;
  openAt?: string | null;
};

export type ComposerSong =
  | {
      clientId: string;
      type: "spotify";
      title: string;
      artist: string;
      memory: string;
      spotifyUrl: string;
      spotifyTrackId: string;
      embedUrl: string;
      thumbnailUrl?: string;
    }
  | {
      clientId: string;
      type: "youtube";
      title: string;
      artist: string;
      memory: string;
      youtubeUrl: string;
      youtubeVideoId: string;
      embedUrl: string;
      thumbnailUrl?: string;
    }
  | {
      clientId: string;
      type: "local";
      title: string;
      artist: string;
      memory: string;
      file?: File;
      existingSongId?: string;
      audioUrl?: string;
      isVoiceMemo?: boolean;
    };

export type ComposerDraft = {
  recipient: string;
  title: string;
  inscription: string;
  senderNote: string;
  shellTheme: ShellThemeId;
  sideBreakIndex: number | null;
  hidePreview: boolean;
  allowReply: boolean;
  passcode: string;
  removePasscode: boolean;
  openAt: string;
  expiresAt: string;
  maxOpens: number | null;
  songs: ComposerSong[];
};

export type CreateTapeResult = {
  tape: SavedTape;
  shareUrl: string;
  managementToken: string;
};

export type UpdateTapeResult = {
  tape: SavedTape;
  shareUrl: string;
};

export type ResolvedMediaMetadata =
  | {
      type: "spotify";
      spotifyTrackId: string;
      canonicalUrl: string;
      embedUrl: string;
      title: string;
      artist: string;
      thumbnailUrl: string;
    }
  | {
      type: "youtube";
      youtubeVideoId: string;
      canonicalUrl: string;
      embedUrl: string;
      title: string;
      artist: string;
      thumbnailUrl: string;
    };

export const rituals = [
  {
    title: "Compose",
    text: "Place Spotify, YouTube, songs, or a whispered voice memo in the order the memory belongs.",
    icon: CassetteTape
  },
  {
    title: "Trace",
    text: "Inscribe a multi-paragraph letter and leave a quiet note beside every song on Side A and Side B.",
    icon: Feather
  },
  {
    title: "Seal",
    text: "Lock with a passcode or time-capsule date, share a rich cassette card, and keep a private key.",
    icon: Archive
  }
];

export function newClientId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function extractSpotifyTrackId(input: string) {
  const value = input.trim();
  const uriMatch = value.match(/^spotify:track:([A-Za-z0-9]{16,32})$/);
  if (uriMatch) return uriMatch[1];

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (url.hostname !== "open.spotify.com") return null;
    const segments = url.pathname.split("/").filter(Boolean);
    const trackIdx = segments[0]?.startsWith("intl-") ? 1 : 0;
    const kind = segments[trackIdx];
    const trackId = segments[trackIdx + 1];
    if (kind !== "track" || !trackId) return null;
    return /^[A-Za-z0-9]{16,32}$/.test(trackId) ? trackId : null;
  } catch {
    return null;
  }
}

export function extractYouTubeVideoId(input: string) {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");

    if (host === "youtu.be") {
      const [videoId] = url.pathname.split("/").filter(Boolean);
      return isYouTubeVideoId(videoId) ? videoId : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (url.pathname === "/watch") {
        const videoId = url.searchParams.get("v");
        return isYouTubeVideoId(videoId) ? videoId : null;
      }

      const [kind, videoId] = url.pathname.split("/").filter(Boolean);
      if (kind === "embed" || kind === "shorts" || kind === "live") {
        return isYouTubeVideoId(videoId) ? videoId : null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

function isYouTubeVideoId(value: string | null | undefined) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);
}

export function youtubeEmbedUrl(videoId: string) {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&enablejsapi=1`;
}

export function validateAudioFile(file: File) {
  const allowedTypes = new Set<string>(clientConfig.acceptedAudioMimeTypes);
  const baseMime = file.type.split(";")[0].trim().toLowerCase();
  const lowerName = file.name.toLowerCase();
  return allowedTypes.has(baseMime) || clientConfig.acceptedAudioExtensions.some((extension) => lowerName.endsWith(extension));
}

export function resolveAudioUrl(audioUrl: string, audioPath: string) {
  if (/^https?:\/\//i.test(audioUrl) || audioUrl.startsWith("blob:")) return audioUrl;
  const path = audioUrl || audioPath;
  if (!path) return "";
  return `${apiBaseUrl}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function savedTapeToComposerDraft(tape: SavedTape): ComposerDraft {
  return {
    recipient: tape.recipient,
    title: tape.title,
    inscription: tape.inscription,
    senderNote: tape.senderNote || "",
    shellTheme: tape.shellTheme || "ivory",
    sideBreakIndex: tape.sideBreakIndex ?? null,
    hidePreview: Boolean(tape.hidePreview),
    allowReply: Boolean(tape.allowReply),
    passcode: "",
    removePasscode: false,
    openAt: tape.openAt ? toLocalDateTimeInput(tape.openAt) : "",
    expiresAt: tape.expiresAt ? toLocalDateTimeInput(tape.expiresAt) : "",
    maxOpens: tape.maxOpens ?? null,
    songs: tape.songs.map((song): ComposerSong => {
      if (song.type === "spotify") {
        return {
          clientId: song.id,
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
          clientId: song.id,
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
      // P0 fix: KEEP existing server-side local songs so editing a tape never deletes audio!
      return {
        clientId: song.id,
        type: "local",
        title: song.title,
        artist: song.artist,
        memory: song.memory,
        existingSongId: song.id,
        audioUrl: resolveAudioUrl(song.audioUrl, song.audioPath)
      };
    })
  };
}

function toLocalDateTimeInput(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function tapeFormData(draft: ComposerDraft) {
  const formData = new FormData();
  const localFiles: File[] = [];

  const songs = draft.songs.map((song) => {
    if (song.type === "spotify") {
      return {
        type: "spotify",
        title: song.title,
        artist: song.artist,
        memory: song.memory,
        spotifyUrl: song.spotifyUrl,
        thumbnailUrl: song.thumbnailUrl
      };
    }

    if (song.type === "youtube") {
      return {
        type: "youtube",
        title: song.title,
        artist: song.artist,
        memory: song.memory,
        youtubeUrl: song.youtubeUrl,
        thumbnailUrl: song.thumbnailUrl
      };
    }

    if (song.existingSongId && !song.file) {
      return {
        type: "local",
        existingSongId: song.existingSongId,
        title: song.title,
        artist: song.artist,
        memory: song.memory
      };
    }

    const localFileIndex = localFiles.length;
    if (song.file) localFiles.push(song.file);
    return {
      type: "local",
      title: song.title,
      artist: song.artist,
      memory: song.memory,
      localFileIndex
    };
  });

  localFiles.forEach((file) => formData.append("localFiles", file));
  formData.append(
    "tape",
    JSON.stringify({
      recipient: draft.recipient,
      title: draft.title,
      inscription: draft.inscription,
      senderNote: draft.senderNote,
      shellTheme: draft.shellTheme,
      sideBreakIndex: draft.sideBreakIndex,
      hidePreview: draft.hidePreview,
      allowReply: draft.allowReply,
      ...(draft.passcode.trim() ? { passcode: draft.passcode.trim() } : {}),
      removePasscode: draft.removePasscode,
      openAt: draft.openAt ? new Date(draft.openAt).toISOString() : null,
      expiresAt: draft.expiresAt ? new Date(draft.expiresAt).toISOString() : null,
      maxOpens: draft.maxOpens ?? null,
      songs
    })
  );

  return formData;
}

export async function resolveMediaMetadata(url: string): Promise<ResolvedMediaMetadata> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/metadata/resolve?url=${encodeURIComponent(url.trim())}`);
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(userFacingApiError(body, "Could not inspect that link."));
  }
  return body.metadata as ResolvedMediaMetadata;
}

export async function createTape(draft: ComposerDraft): Promise<CreateTapeResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/tapes`, {
      method: "POST",
      body: tapeFormData(draft)
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(userFacingApiError(body, "The tape could not be sealed."));
  }

  return body as CreateTapeResult;
}

export async function updateTape(shareId: string, managementToken: string, draft: ComposerDraft): Promise<UpdateTapeResult> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/tapes/${encodeURIComponent(shareId)}`, {
      method: "PUT",
      headers: {
        "X-Management-Token": managementToken
      },
      body: tapeFormData(draft)
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(userFacingApiError(body, "The tape could not be saved."));
  }

  return body as UpdateTapeResult;
}

export async function deleteTape(shareId: string, managementToken: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/tapes/${encodeURIComponent(shareId)}`, {
      method: "DELETE",
      headers: {
        "X-Management-Token": managementToken
      }
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(userFacingApiError(body, "The tape could not be deleted."));
  }
}

export async function fetchTape(
  shareId: string,
  options: { unlockGrant?: string; count?: boolean } = {}
): Promise<SavedTape> {
  let response: Response;
  const query = options.count === false ? "?count=0" : "";
  try {
    response = await fetch(`${apiBaseUrl}/api/tapes/${encodeURIComponent(shareId)}${query}`, {
      cache: "no-store",
      headers: options.unlockGrant ? { "X-Unlock-Grant": options.unlockGrant } : undefined
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(userFacingApiError(body, "This tape could not be opened."));
  }

  return body.tape as SavedTape;
}

export async function fetchTapePreview(shareId: string): Promise<TapePreviewMeta | null> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/tapes/${encodeURIComponent(shareId)}/preview`, {
      next: { revalidate: 60 }
    });
    if (!response.ok) return null;
    const body = await response.json().catch(() => null);
    return (body?.preview as TapePreviewMeta) || null;
  } catch {
    return null;
  }
}

export async function unlockTape(shareId: string, passcode: string): Promise<{ grant: string; tape: SavedTape }> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/tapes/${encodeURIComponent(shareId)}/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode })
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(userFacingApiError(body, "That passcode does not open this tape."));
  }
  return body as { grant: string; tape: SavedTape };
}

export async function submitTapeReply(
  shareId: string,
  message: string,
  author: string,
  unlockGrant = ""
): Promise<TapeReply> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/tapes/${encodeURIComponent(shareId)}/reply`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(unlockGrant ? { "X-Unlock-Grant": unlockGrant } : {})
      },
      body: JSON.stringify({ message, author })
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(userFacingApiError(body, "Your note could not be sent."));
  }
  return body.reply as TapeReply;
}

// Header-only management fetch — secret token is NEVER sent in the request URL path.
export async function fetchManageTape(managementToken: string): Promise<SavedTape> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/manage`, {
      cache: "no-store",
      headers: {
        "X-Management-Token": managementToken
      }
    });
  } catch {
    throw new Error(apiUnavailableMessage(apiBaseUrl));
  }
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(userFacingApiError(body, "This management link could not be found."));
  }

  return body.tape as SavedTape;
}

export function buildShareUrl(sharePath: string) {
  if (/^https?:\/\//i.test(sharePath)) return sharePath;
  const baseUrl = appBaseUrl || (typeof window !== "undefined" ? window.location.origin : "");
  return baseUrl ? new URL(sharePath, baseUrl).toString() : sharePath;
}

// Hash-fragment management URL so the secret NEVER hits server logs, CDNs, or Referer headers.
export function buildManagementUrl(managementToken: string) {
  const baseUrl = appBaseUrl || (typeof window !== "undefined" ? window.location.origin : "");
  const path = `/manage#${managementToken}`;
  return baseUrl ? new URL(path, baseUrl).toString() : path;
}
