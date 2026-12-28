import crypto from "node:crypto";
import fs from "node:fs/promises";
import { paths } from "../config/paths.js";
import { logger } from "../services/logger.js";

// Serialized async mutex so concurrent read/modify/write calls never collide or lose updates.
let queue = Promise.resolve();

function runExclusive(task) {
  const result = queue.then(task, task);
  queue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

async function ensureDataFile() {
  try {
    await fs.access(paths.dataFile);
  } catch {
    await fs.writeFile(paths.dataFile, "[]\n", "utf8");
    logger.info("storage.created", { store: "tapes" });
  }
}

async function readTapesUnsafe() {
  await ensureDataFile();
  const contents = await fs.readFile(paths.dataFile, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(contents);
  } catch (error) {
    logger.error("storage.corrupt_json", { store: "tapes", errorName: error.name });
    throw Object.assign(new Error("Tape storage is temporarily unreadable. Refusing to overwrite existing data."), {
      status: 500,
      code: "MUSTAPE_STORAGE_CORRUPT"
    });
  }

  if (!Array.isArray(parsed)) {
    logger.error("storage.invalid_shape", { store: "tapes" });
    throw Object.assign(new Error("Tape storage format is invalid. Refusing to overwrite existing data."), {
      status: 500,
      code: "MUSTAPE_STORAGE_CORRUPT"
    });
  }

  logger.debug("storage.read", { store: "tapes", count: parsed.length });
  return parsed;
}

async function writeTapesUnsafe(tapes) {
  await ensureDataFile();
  const payload = `${JSON.stringify(tapes, null, 2)}\n`;
  const temporaryFile = `${paths.dataFile}.${crypto.randomUUID()}.tmp`;
  const backupFile = `${paths.dataFile}.bak`;

  await fs.writeFile(temporaryFile, payload, { encoding: "utf8", mode: 0o600 });

  // Keep a rolling backup of the last valid store before swapping in the new version.
  try {
    await fs.copyFile(paths.dataFile, backupFile);
  } catch {
    // Non-fatal if source does not exist yet.
  }

  await fs.rename(temporaryFile, paths.dataFile);
  logger.info("storage.write", { store: "tapes", count: tapes.length });
}

export async function readTapes() {
  return runExclusive(readTapesUnsafe);
}

export async function writeTapes(tapes) {
  return runExclusive(() => writeTapesUnsafe(tapes));
}

export async function mutateTapes(mutator) {
  return runExclusive(async () => {
    const tapes = await readTapesUnsafe();
    const result = await mutator(tapes);
    if (result && result.changed) {
      await writeTapesUnsafe(result.tapes ?? tapes);
    }
    return result?.value;
  });
}
