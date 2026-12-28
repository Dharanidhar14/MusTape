import express from "express";
import { rateLimit } from "express-rate-limit";
import { resolveMetadata } from "../controllers/tapeController.js";

const router = express.Router();

const metadataLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many link lookups. Please wait a moment.", code: "MUSTAPE_RATE_LIMIT" }
});

router.get("/resolve", metadataLimiter, resolveMetadata);

export default router;
