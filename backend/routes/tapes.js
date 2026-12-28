import express from "express";
import { rateLimit } from "express-rate-limit";
import { serverConfig } from "../config/server.js";
import {
  createTape,
  deleteTape,
  getTape,
  getTapePreview,
  replyToTape,
  unlockTape,
  updateTape
} from "../controllers/tapeController.js";
import { cleanupUploadedFiles, uploadLocalSongs } from "../middleware/upload.js";
import { createHttpError } from "../services/errors.js";

const router = express.Router();

const writeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many tape actions. Please try again later.", code: "MUSTAPE_RATE_LIMIT" }
});

const readLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests for tapes. Please wait a moment.", code: "MUSTAPE_RATE_LIMIT" }
});

const unlockLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many passcode attempts. Please wait a little while.", code: "MUSTAPE_RATE_LIMIT" }
});

const uploadMiddleware = uploadLocalSongs.array("localFiles", serverConfig.maxSongs);

function handleUpload(request, response, next) {
  uploadMiddleware(request, response, async (error) => {
    if (error) {
      await cleanupUploadedFiles(request.files || []);
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(createHttpError(`Each file must be under ${serverConfig.maxUploadSizeMb} MB.`, 400));
      }
      if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
        return next(createHttpError("Too many files were uploaded.", 400));
      }
      return next(createHttpError(error.message, 400));
    }
    next();
  });
}

router.post("/", writeLimiter, handleUpload, createTape);
router.put("/:shareId", writeLimiter, handleUpload, updateTape);
router.delete("/:shareId", writeLimiter, deleteTape);
router.get("/:shareId/preview", readLimiter, getTapePreview);
router.post("/:shareId/unlock", unlockLimiter, unlockTape);
router.post("/:shareId/reply", writeLimiter, replyToTape);
router.get("/:shareId", readLimiter, getTape);

export default router;
