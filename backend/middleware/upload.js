import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileTypeFromFile } from "file-type";
import multer from "multer";
import { paths } from "../config/paths.js";
import { serverConfig } from "../config/server.js";
import { createHttpError } from "../services/errors.js";
import { logger } from "../services/logger.js";

const allowedMimeTypes = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/vnd.wave",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/opus",
  "audio/webm",
  "video/webm" // browsers often label audio-only MediaRecorder blobs as video/webm
]);

const allowedExtensions = new Set([".mp3", ".wav", ".m4a", ".ogg", ".webm"]);

const detectedMimeToCanonicalExt = new Map([
  ["audio/mpeg", ".mp3"],
  ["audio/mp3", ".mp3"],
  ["audio/wav", ".wav"],
  ["audio/x-wav", ".wav"],
  ["audio/vnd.wave", ".wav"],
  ["audio/wave", ".wav"],
  ["audio/mp4", ".m4a"],
  ["audio/x-m4a", ".m4a"],
  ["video/mp4", ".m4a"],
  ["audio/aac", ".m4a"],
  ["audio/ogg", ".ogg"],
  ["audio/opus", ".ogg"],
  ["audio/webm", ".webm"],
  ["video/webm", ".webm"]
]);

const storage = multer.diskStorage({
  destination: paths.uploadDir,
  filename(_request, file, callback) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = allowedExtensions.has(ext) ? ext : ".bin";
    callback(null, `${crypto.randomUUID()}${safeExt}`);
  }
});

export const uploadLocalSongs = multer({
  storage,
  limits: {
    fileSize: serverConfig.maxUploadSize,
    files: serverConfig.maxSongs,
    fieldSize: 512 * 1024,
    fields: 10
  },
  fileFilter(_request, file, callback) {
    const baseMime = String(file.mimetype || "").split(";")[0].trim().toLowerCase();
    const extension = path.extname(file.originalname || "").toLowerCase();
    if (allowedMimeTypes.has(baseMime) && allowedExtensions.has(extension)) {
      callback(null, true);
      return;
    }
    callback(
      createHttpError("Only mp3, wav, m4a, ogg, and webm voice/audio files can be placed on a tape.", 400, "MUSTAPE_INVALID_FILE")
    );
  }
});

export async function cleanupUploadedFiles(files = []) {
  for (const file of files) {
    if (!file?.filename) continue;
    const safeName = path.basename(file.filename);
    try {
      await fs.unlink(path.join(paths.uploadDir, safeName));
    } catch (error) {
      if (error.code !== "ENOENT") {
        logger.warn("upload.cleanup_failed", { fileName: safeName, code: error.code });
      }
    }
  }
}

export async function verifyUploadedAudioFiles(files = []) {
  if (!files.length) return;

  let totalBytes = 0;
  for (const file of files) {
    totalBytes += file.size || 0;
    if (totalBytes > serverConfig.maxTotalUploadSize) {
      throw createHttpError(
        `Combined uploads exceed the ${serverConfig.maxTotalUploadSizeMb} MB tape limit.`,
        400,
        "MUSTAPE_UPLOAD_LIMIT"
      );
    }

    const filePath = path.join(paths.uploadDir, path.basename(file.filename));
    const detected = await fileTypeFromFile(filePath);
    if (!detected || !detectedMimeToCanonicalExt.has(detected.mime)) {
      throw createHttpError(
        "One of the uploaded files is not a supported audio format.",
        400,
        "MUSTAPE_INVALID_AUDIO_SIGNATURE"
      );
    }

    // Rename file extension to match real detected container type.
    const canonicalExt = detectedMimeToCanonicalExt.get(detected.mime);
    const currentExt = path.extname(file.filename).toLowerCase();
    if (currentExt !== canonicalExt) {
      const nextName = `${crypto.randomUUID()}${canonicalExt}`;
      await fs.rename(filePath, path.join(paths.uploadDir, nextName));
      file.filename = nextName;
      file.path = path.join(paths.uploadDir, nextName);
    }
  }
}
