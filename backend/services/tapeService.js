import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { paths } from "../config/paths.js";
import { serverConfig } from "../config/server.js";
import { mutateTapes, readTapes } from "../storage/tapeStore.js";
import { logger } from "./logger.js";
import {
  createUnlockGrant,
  generateManagementToken,
  generateShareId,
  hashPasscode,
  hashToken,
  safeEqualHex,
  safeEqualString,
  verifyPasscode,
  verifyUnlockGrant
} from "./securityService.js";
import {
  canonicalSpotifyTrackUrl,
  canonicalYouTubeUrl,
  extractSpotifyTrackId,
  extractYouTubeVideoId,
  spotifyEmbedUrl,
  spotifyTrackMetadata,
  youtubeEmbedUrl,
  youtubeTrackMetadata
} from "./spotifyService.js";
import { cleanText, fail } from "./textService.js";

const MAX_TEXT = 700;
const MAX_TITLE = 120;
const MAX_INSCRIPTION = 1800;

export const SHELL_THEMES = ["ivory", "smoked", "oxblood", "moss", "midnight"];

const songInputSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("spotify"),
    title: z.string().max(200).optional(),
    artist: z.string().max(200).optional(),
    memory: z.string().max(1200).optional(),
    spotifyUrl: z.string().min(1).max(400),
    thumbnailUrl: z.string().max(500).optional()
  }),
  z.object({
    type: z.literal("youtube"),
    title: z.string().max(200).optional(),
    artist: z.string().max(200).optional(),
    memory: z.string().max(1200).optional(),
    youtubeUrl: z.string().min(1).max(400),
    thumbnailUrl: z.string().max(500).optional()
  }),
  z.object({
    type: z.literal("local"),
    title: z.string().max(200).optional(),
    artist: z.string().max(200).optional(),
    memory: z.string().max(1200).optional(),
    localFileIndex: z.number().int().nonnegative().optional(),
    existingSongId: z.string().min(1).max(120).optional()
  })
]);

const draftSchema = z.object({
  recipient: z.string().max(200),
  title: z.string().max(200),
  inscription: z.string().max(2500),
  senderNote: z.string().max(800).optional().default(""),
  shellTheme: z.enum(SHELL_THEMES).optional().default("ivory"),
  sideBreakIndex: z.number().int().positive().max(24).nullable().optional(),
  hidePreview: z.boolean().optional().default(false),
  allowReply: z.boolean().optional().default(false),
  passcode: z.string().max(64).optional(),
  removePasscode: z.boolean().optional().default(false),
  openAt: z.string().max(64).nullable().optional(),
  expiresAt: z.string().max(64).nullable().optional(),
  maxOpens: z.number().int().min(1).max(1000).nullable().optional(),
  songs: z.array(songInputSchema).min(1).max(serverConfig.maxSongs)
});

const replySchema = z.object({
  message: z.string().min(1).max(600),
  author: z.string().max(80).optional().default("")
});

function buildAudioUrl(audioPath) {
  if (!audioPath) return "";
  if (serverConfig.publicApiUrl) {
    return `${serverConfig.publicApiUrl}${audioPath}`;
  }
  return audioPath;
}

function cleanSpotifyTitle(title) {
  const value = cleanText(title, MAX_TITLE);
  return /^spotify track\s+[A-Za-z0-9]/i.test(value) ? "Spotify Track" : value || "Spotify Track";
}

function parseOptionalFutureDate(value, label) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    fail(`${label} must be a valid date.`);
  }
  return parsed.toISOString();
}

function isExpired(tape) {
  if (tape.expiresAt && new Date(tape.expiresAt).getTime() <= Date.now()) {
    return true;
  }
  if (typeof tape.maxOpens === "number" && tape.openCount >= tape.maxOpens) {
    return true;
  }
  return false;
}

function isTimeLocked(tape) {
  return Boolean(tape.openAt && new Date(tape.openAt).getTime() > Date.now());
}

// Public receiver-safe serialization. NEVER exposes managementToken, hashes, passcodes, or original filenames.
export function publicTape(tape, { includeReply = false, unlockGrant = "" } = {}) {
  const timeLocked = isTimeLocked(tape);
  const passcodeProtected = Boolean(tape.passcodeHash);
  const isUnlocked = !passcodeProtected || verifyUnlockGrant(tape.shareId, tape.passcodeHash, unlockGrant);
  const locked = timeLocked || !isUnlocked;

  const base = {
    id: tape.id,
    shareId: tape.shareId,
    title: tape.title,
    recipient: tape.recipient,
    shellTheme: SHELL_THEMES.includes(tape.shellTheme) ? tape.shellTheme : "ivory",
    hidePreview: Boolean(tape.hidePreview),
    allowReply: Boolean(tape.allowReply),
    hasReply: Boolean(tape.reply?.message),
    hasPasscode: passcodeProtected,
    isTimeLocked: timeLocked,
    isPasscodeLocked: passcodeProtected && !isUnlocked,
    openAt: tape.openAt || null,
    expiresAt: tape.expiresAt || null,
    maxOpens: tape.maxOpens ?? null,
    openCount: tape.openCount || 0,
    sideBreakIndex: tape.sideBreakIndex ?? null,
    songCount: Array.isArray(tape.songs) ? tape.songs.length : 0,
    createdAt: tape.createdAt,
    updatedAt: tape.updatedAt
  };

  if (locked && !includeReply) {
    return {
      ...base,
      inscription: "",
      senderNote: "",
      songs: []
    };
  }

  return {
    ...base,
    inscription: tape.inscription,
    senderNote: tape.senderNote || "",
    ...(includeReply ? { reply: tape.reply || null } : {}),
    songs: (tape.songs || []).map((song) => {
      if (song.type === "spotify") {
        return {
          id: song.id,
          type: "spotify",
          title: cleanSpotifyTitle(song.title),
          artist: song.artist || "",
          memory: song.memory || "",
          spotifyUrl: song.spotifyUrl,
          spotifyTrackId: song.spotifyTrackId,
          embedUrl: song.embedUrl,
          thumbnailUrl: song.thumbnailUrl || ""
        };
      }
      if (song.type === "youtube") {
        return {
          id: song.id,
          type: "youtube",
          title: song.title || "YouTube Track",
          artist: song.artist || "",
          memory: song.memory || "",
          youtubeUrl: song.youtubeUrl,
          youtubeVideoId: song.youtubeVideoId,
          embedUrl: youtubeEmbedUrl(song.youtubeVideoId),
          thumbnailUrl: song.thumbnailUrl || ""
        };
      }
      return {
        id: song.id,
        type: "local",
        title: song.title,
        artist: song.artist || "",
        memory: song.memory || "",
        audioPath: song.audioPath,
        audioUrl: buildAudioUrl(song.audioPath)
      };
    })
  };
}

export function previewMetaTape(tape) {
  if (tape.hidePreview) {
    return {
      shareId: tape.shareId,
      hidden: true,
      title: "A sealed MusTape",
      recipient: "",
      shellTheme: SHELL_THEMES.includes(tape.shellTheme) ? tape.shellTheme : "ivory",
      songCount: 0,
      isTimeLocked: isTimeLocked(tape),
      hasPasscode: Boolean(tape.passcodeHash)
    };
  }
  return {
    shareId: tape.shareId,
    hidden: false,
    title: tape.title,
    recipient: tape.recipient,
    shellTheme: SHELL_THEMES.includes(tape.shellTheme) ? tape.shellTheme : "ivory",
    songCount: Array.isArray(tape.songs) ? tape.songs.length : 0,
    isTimeLocked: isTimeLocked(tape),
    hasPasscode: Boolean(tape.passcodeHash),
    openAt: tape.openAt || null
  };
}

// Timing-safe token check supporting both SHA-256 hashed v4 tokens and legacy plaintext v3 tokens.
export function matchesManagementToken(tape, candidate) {
  if (typeof candidate !== "string" || candidate.length < 10) return false;
  if (tape.managementTokenHash) {
    return safeEqualHex(hashToken(candidate), tape.managementTokenHash);
  }
  if (tape.managementToken) {
    return safeEqualString(candidate, tape.managementToken);
  }
  return false;
}

export function verifyManagementToken(tape, token) {
  if (!matchesManagementToken(tape, token)) {
    fail("This action requires a valid management link.", 403, "MUSTAPE_UNAUTHORIZED");
  }
}

export async function deleteLocalFiles(fileNames) {
  for (const fileName of fileNames) {
    const safeName = path.basename(String(fileName || ""));
    if (!safeName) continue;
    const filePath = path.join(paths.uploadDir, safeName);
    try {
      await fs.unlink(filePath);
      logger.info("file.deleted", { fileName: safeName });
    } catch (error) {
      if (error.code === "ENOENT") {
        logger.debug("file.already_gone", { fileName: safeName });
      } else {
        logger.warn("file.delete_failed", { fileName: safeName, code: error.code });
      }
    }
  }
}

function parseDraft(rawTape) {
  if (!rawTape) fail("The tape arrived without its letter.");
  let parsed;
  try {
    parsed = typeof rawTape === "string" ? JSON.parse(rawTape) : rawTape;
  } catch {
    fail("The tape could not be read. Please try sealing it again.");
  }

  const check = draftSchema.safeParse(parsed);
  if (!check.success) {
    const firstIssue = check.error.issues[0];
    fail(firstIssue?.message || "Some tape details look invalid.");
  }
  return check.data;
}

function validateDraftFields(draft) {
  const recipient = cleanText(draft.recipient, MAX_TITLE);
  const title = cleanText(draft.title, MAX_TITLE);
  const inscription = cleanText(draft.inscription, MAX_INSCRIPTION, { keepNewlines: true });
  const senderNote = cleanText(draft.senderNote, 500, { keepNewlines: true });
  const songs = draft.songs;

  if (!recipient) fail("Add the recipient before sealing the tape.");
  if (!title) fail("Give the tape a title before sealing it.");
  if (!inscription) fail("Leave a note before sealing the tape.");
  if (!songs.length) fail("A tape needs at least one song before it can be sealed.");
  if (songs.length > serverConfig.maxSongs) {
    fail(`This tape is too full. Keep it under ${serverConfig.maxSongs} songs.`);
  }

  const openAt = parseOptionalFutureDate(draft.openAt, "Time-capsule date");
  const expiresAt = parseOptionalFutureDate(draft.expiresAt, "Expiry date");
  if (openAt && expiresAt && new Date(expiresAt).getTime() <= new Date(openAt).getTime()) {
    fail("Expiry date must be after the time-capsule unlock date.");
  }

  const passcode = typeof draft.passcode === "string" ? draft.passcode.trim() : "";
  if (passcode && passcode.length < 3) {
    fail("Passcode must be at least 3 characters.");
  }

  return {
    recipient,
    title,
    inscription,
    senderNote,
    shellTheme: draft.shellTheme || "ivory",
    sideBreakIndex:
      typeof draft.sideBreakIndex === "number" && draft.sideBreakIndex < songs.length
        ? draft.sideBreakIndex
        : null,
    hidePreview: Boolean(draft.hidePreview),
    allowReply: Boolean(draft.allowReply),
    passcode,
    removePasscode: Boolean(draft.removePasscode),
    openAt,
    expiresAt,
    maxOpens: draft.maxOpens ?? null,
    songs
  };
}

async function normalizeSongs(songs, files, existingSongs = []) {
  const usedFileIndexes = new Set();
  const usedExistingIds = new Set();
  const existingLocalById = new Map(
    existingSongs.filter((s) => s.type === "local" && s.id && s.fileName).map((s) => [s.id, s])
  );

  return Promise.all(
    songs.map(async (song, index) => {
      const memory = cleanText(song.memory, MAX_TEXT, { keepNewlines: true });
      const artist = cleanText(song.artist, MAX_TITLE);

      if (song.type === "spotify") {
        const spotifyTrackId = extractSpotifyTrackId(song.spotifyUrl);
        if (!spotifyTrackId) fail(`Song ${index + 1} needs a valid Spotify track link.`);
        const canonicalUrl = canonicalSpotifyTrackUrl(spotifyTrackId);
        const rawTitle = cleanSpotifyTitle(song.title);
        const needsMeta = rawTitle === "Spotify Track" || !artist || !song.thumbnailUrl;
        const metadata = needsMeta ? await spotifyTrackMetadata(spotifyTrackId) : null;

        return {
          id: crypto.randomUUID(),
          type: "spotify",
          title: rawTitle !== "Spotify Track" ? rawTitle : cleanText(metadata?.title, MAX_TITLE) || "Spotify Track",
          artist: artist || cleanText(metadata?.author, MAX_TITLE),
          memory,
          spotifyUrl: canonicalUrl,
          spotifyTrackId,
          embedUrl: spotifyEmbedUrl(spotifyTrackId),
          thumbnailUrl: metadata?.thumbnailUrl || ""
        };
      }

      if (song.type === "youtube") {
        const youtubeVideoId = extractYouTubeVideoId(song.youtubeUrl);
        if (!youtubeVideoId) fail(`Song ${index + 1} needs a valid YouTube link.`);
        const canonicalUrl = canonicalYouTubeUrl(youtubeVideoId);
        const rawTitle = cleanText(song.title, MAX_TITLE);
        const needsMeta = !rawTitle || rawTitle === "YouTube Track" || rawTitle === "YouTube trace" || !artist;
        const metadata = needsMeta ? await youtubeTrackMetadata(youtubeVideoId) : null;

        return {
          id: crypto.randomUUID(),
          type: "youtube",
          title:
            rawTitle && rawTitle !== "YouTube Track" && rawTitle !== "YouTube trace"
              ? rawTitle
              : cleanText(metadata?.title, MAX_TITLE) || "YouTube Track",
          artist: artist || cleanText(metadata?.author, MAX_TITLE),
          memory,
          youtubeUrl: canonicalUrl,
          youtubeVideoId,
          embedUrl: youtubeEmbedUrl(youtubeVideoId),
          thumbnailUrl: metadata?.thumbnailUrl || `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`
        };
      }

      if (song.type === "local") {
        const title = cleanText(song.title, MAX_TITLE);

        // Retain an existing server-side local song owned by THIS tape without re-uploading.
        if (song.existingSongId) {
          const existing = existingLocalById.get(song.existingSongId);
          if (!existing) fail(`Song ${index + 1} references an unknown existing audio file.`);
          if (usedExistingIds.has(song.existingSongId)) {
            fail("Each existing audio file can only appear once.");
          }
          usedExistingIds.add(song.existingSongId);

          return {
            id: existing.id,
            type: "local",
            title: title || existing.title,
            artist: artist || existing.artist || "",
            memory,
            fileName: existing.fileName,
            audioPath: existing.audioPath
          };
        }

        const fileIndex = Number(song.localFileIndex);
        const file = files[fileIndex];

        if (!title) fail(`Local song ${index + 1} needs a custom name.`);
        if (!Number.isInteger(fileIndex) || !file) fail(`Local song ${index + 1} is missing its audio file.`);
        if (usedFileIndexes.has(fileIndex)) fail("Each local upload can only be placed once.");
        usedFileIndexes.add(fileIndex);

        return {
          id: crypto.randomUUID(),
          type: "local",
          title,
          artist,
          memory,
          fileName: file.filename,
          audioPath: `/uploads/${file.filename}`
        };
      }

      fail(`Song ${index + 1} has an unknown source.`);
    })
  );
}

function localFileNamesFromSongs(songs) {
  return new Set((songs || []).filter((s) => s.type === "local" && s.fileName).map((s) => s.fileName));
}

export async function createTapeFromDraft(rawTape, files = []) {
  const draft = validateDraftFields(parseDraft(rawTape));
  const normalizedSongs = await normalizeSongs(draft.songs, files);

  const managementToken = generateManagementToken();
  const managementTokenHash = hashToken(managementToken);
  const passcodeHash = draft.passcode ? hashPasscode(draft.passcode) : null;
  const now = new Date().toISOString();

  const tape = await mutateTapes((tapes) => {
    let shareId = generateShareId();
    while (tapes.some((entry) => entry.shareId === shareId)) {
      shareId = generateShareId();
    }

    const record = {
      id: crypto.randomUUID(),
      shareId,
      managementTokenHash,
      passcodeHash,
      title: draft.title,
      recipient: draft.recipient,
      inscription: draft.inscription,
      senderNote: draft.senderNote,
      shellTheme: draft.shellTheme,
      sideBreakIndex: draft.sideBreakIndex,
      hidePreview: draft.hidePreview,
      allowReply: draft.allowReply,
      reply: null,
      openAt: draft.openAt,
      expiresAt: draft.expiresAt,
      maxOpens: draft.maxOpens,
      openCount: 0,
      songs: normalizedSongs,
      createdAt: now,
      updatedAt: now
    };

    tapes.push(record);
    return { changed: true, tapes, value: record };
  });

  logger.info("tape.created", {
    tapeId: tape.id,
    songCount: tape.songs.length,
    shellTheme: tape.shellTheme,
    passcodeLocked: Boolean(tape.passcodeHash),
    timeLocked: Boolean(tape.openAt)
  });

  return { tape, managementToken };
}

export async function updateTapeFromDraft(shareId, managementToken, rawTape, files = []) {
  const draft = validateDraftFields(parseDraft(rawTape));
  const normalizedShareId = cleanText(shareId, 80);

  // Pre-read to validate authorization & resolve external metadata outside the write lock.
  const allTapes = await readTapes();
  const currentSnapshot = allTapes.find((entry) => entry.shareId === normalizedShareId);
  if (!currentSnapshot) fail("This tape could not be found.", 404);
  verifyManagementToken(currentSnapshot, managementToken);

  const normalizedSongs = await normalizeSongs(draft.songs, files, currentSnapshot.songs);

  const { updatedTape, orphanedFiles } = await mutateTapes((tapes) => {
    const index = tapes.findIndex((entry) => entry.shareId === normalizedShareId);
    if (index === -1) fail("This tape could not be found.", 404);

    const currentTape = tapes[index];
    verifyManagementToken(currentTape, managementToken);

    const oldLocalFiles = localFileNamesFromSongs(currentTape.songs);
    const { managementToken: _legacyPlaintext, ...rest } = currentTape;

    const nextPasscodeHash = draft.removePasscode
      ? null
      : draft.passcode
        ? hashPasscode(draft.passcode)
        : currentTape.passcodeHash || null;

    const nextTape = {
      ...rest,
      managementTokenHash: currentTape.managementTokenHash || hashToken(managementToken),
      passcodeHash: nextPasscodeHash,
      title: draft.title,
      recipient: draft.recipient,
      inscription: draft.inscription,
      senderNote: draft.senderNote,
      shellTheme: draft.shellTheme,
      sideBreakIndex: draft.sideBreakIndex,
      hidePreview: draft.hidePreview,
      allowReply: draft.allowReply,
      openAt: draft.openAt,
      expiresAt: draft.expiresAt,
      maxOpens: draft.maxOpens,
      songs: normalizedSongs,
      updatedAt: new Date().toISOString()
    };

    tapes[index] = nextTape;

    const newLocalFiles = localFileNamesFromSongs(nextTape.songs);
    const orphaned = [...oldLocalFiles].filter((name) => !newLocalFiles.has(name));

    return {
      changed: true,
      tapes,
      value: { updatedTape: nextTape, orphanedFiles: orphaned }
    };
  });

  logger.info("tape.updated", {
    tapeId: updatedTape.id,
    songCount: updatedTape.songs.length
  });

  if (orphanedFiles.length > 0) {
    logger.info("file.cleanup.start", { count: orphanedFiles.length });
    await deleteLocalFiles(orphanedFiles);
  }

  return updatedTape;
}

export async function findTapeByShareId(shareId, { countOpen = false } = {}) {
  const normalizedShareId = cleanText(shareId, 80);
  if (!normalizedShareId) return null;

  let expiredFiles = [];
  const tape = await mutateTapes((tapes) => {
    const index = tapes.findIndex((entry) => entry.shareId === normalizedShareId);
    if (index === -1) return { changed: false, value: null };

    const entry = tapes[index];
    if (isExpired(entry)) {
      expiredFiles = [...localFileNamesFromSongs(entry.songs)];
      tapes.splice(index, 1);
      return { changed: true, tapes, value: "EXPIRED" };
    }

    if (countOpen && !isTimeLocked(entry)) {
      entry.openCount = (entry.openCount || 0) + 1;
      tapes[index] = entry;
      return { changed: true, tapes, value: { ...entry } };
    }

    return { changed: false, value: { ...entry } };
  });

  if (tape === "EXPIRED") {
    if (expiredFiles.length > 0) {
      await deleteLocalFiles(expiredFiles);
    }
    fail("This tape has quietly reached the end of its link.", 410, "MUSTAPE_EXPIRED");
  }

  return tape;
}

export async function unlockTapeWithPasscode(shareId, passcode) {
  const normalizedShareId = cleanText(shareId, 80);
  const tapes = await readTapes();
  const tape = tapes.find((entry) => entry.shareId === normalizedShareId);
  if (!tape) fail("This tape could not be found.", 404);
  if (isExpired(tape)) fail("This tape has quietly reached the end of its link.", 410, "MUSTAPE_EXPIRED");
  if (!tape.passcodeHash) {
    return { tape, grant: "" };
  }
  if (!verifyPasscode(passcode, tape.passcodeHash)) {
    fail("That passcode does not open this tape.", 403, "MUSTAPE_WRONG_PASSCODE");
  }
  return {
    tape,
    grant: createUnlockGrant(tape.shareId, tape.passcodeHash)
  };
}

export async function submitTapeReply(shareId, rawBody, unlockGrant = "") {
  const check = replySchema.safeParse(rawBody);
  if (!check.success) {
    fail("Write a short note before sending your reply.");
  }

  const normalizedShareId = cleanText(shareId, 80);
  const message = cleanText(check.data.message, 500, { keepNewlines: true });
  const author = cleanText(check.data.author, 80);
  if (!message) fail("Write a short note before sending your reply.");

  return mutateTapes((tapes) => {
    const index = tapes.findIndex((entry) => entry.shareId === normalizedShareId);
    if (index === -1) fail("This tape could not be found.", 404);

    const tape = tapes[index];
    if (!tape.allowReply) fail("This tape is read-only.", 403, "MUSTAPE_REPLY_DISABLED");
    if (isTimeLocked(tape)) fail("This tape is not open yet.", 403, "MUSTAPE_TIME_LOCKED");
    if (tape.passcodeHash && !verifyUnlockGrant(tape.shareId, tape.passcodeHash, unlockGrant)) {
      fail("Unlock this tape before leaving a note.", 403, "MUSTAPE_UNAUTHORIZED");
    }

    const reply = {
      message,
      author,
      createdAt: new Date().toISOString()
    };
    tape.reply = reply;
    tapes[index] = tape;
    return { changed: true, tapes, value: reply };
  });
}

export async function findTapeByManagementToken(token) {
  if (!token || token.length < 10) return null;
  const tapes = await readTapes();
  return tapes.find((entry) => matchesManagementToken(entry, token)) || null;
}

export async function deleteTapeByManagementToken(shareId, managementToken) {
  const normalizedShareId = cleanText(shareId, 80);

  const { deletedId, localFilesToDelete } = await mutateTapes((tapes) => {
    const index = tapes.findIndex((entry) => entry.shareId === normalizedShareId);
    if (index === -1) fail("This tape could not be found.", 404);

    const tape = tapes[index];
    verifyManagementToken(tape, managementToken);

    const files = [...localFileNamesFromSongs(tape.songs)];
    const remainingTapes = tapes.filter((_, i) => i !== index);
    return {
      changed: true,
      tapes: remainingTapes,
      value: { deletedId: tape.id, localFilesToDelete: files }
    };
  });

  logger.info("tape.deleted", { tapeId: deletedId });

  if (localFilesToDelete.length > 0) {
    logger.info("file.cleanup.start", { count: localFilesToDelete.length, reason: "tape_deleted" });
    await deleteLocalFiles(localFilesToDelete);
  }
}
