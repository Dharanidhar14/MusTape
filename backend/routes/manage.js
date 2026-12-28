import express from "express";
import { rateLimit } from "express-rate-limit";
import { getManageTape } from "../controllers/tapeController.js";

const router = express.Router();

const manageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many management requests. Please try again later.", code: "MUSTAPE_RATE_LIMIT" }
});

// Preferred v4 route: secret management token passed in X-Management-Token header only.
router.get("/", manageLimiter, getManageTape);

// Deprecated v3 backwards-compat fallback (sets Deprecation header).
router.get("/:managementToken", manageLimiter, getManageTape);

export default router;
