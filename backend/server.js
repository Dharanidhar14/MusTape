import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { paths } from "./config/paths.js";
import { serverConfig } from "./config/server.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import manageRouter from "./routes/manage.js";
import metadataRouter from "./routes/metadata.js";
import tapesRouter from "./routes/tapes.js";
import { logger } from "./services/logger.js";

export function createApp() {
  const app = express();

  function isAllowedOrigin(origin) {
    return (
      !origin ||
      serverConfig.allowedOrigins.includes(origin) ||
      (serverConfig.nodeEnv !== "production" &&
        (/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ||
          /^http:\/\/localhost:\d+$/.test(origin)))
    );
  }

  app.set("trust proxy", serverConfig.trustProxy);
  app.disable("x-powered-by");
  app.use(requestLogger);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      referrerPolicy: { policy: "no-referrer" }
    })
  );
  app.use((_request, response, next) => {
    response.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(
          Object.assign(new Error("Origin is not allowed for this MusTape studio."), {
            status: 403,
            code: "MUSTAPE_ORIGIN_NOT_ALLOWED"
          })
        );
      },
      allowedHeaders: ["Content-Type", "X-Management-Token", "X-Unlock-Grant"],
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    })
  );

  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests. Please try again later.", code: "MUSTAPE_RATE_LIMIT" }
  });

  app.use(globalLimiter);
  app.use(express.json({ limit: serverConfig.jsonLimit }));
  app.use(
    "/uploads",
    express.static(paths.uploadDir, {
      dotfiles: "deny",
      fallthrough: false,
      index: false,
      maxAge: "365d",
      immutable: true,
      setHeaders(response) {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Content-Disposition", "inline");
        response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      }
    })
  );
  app.use("/api/tapes", tapesRouter);
  app.use("/api/manage", manageRouter);
  app.use("/api/metadata", metadataRouter);

  app.get("/health", async (_request, response) => {
    try {
      await fs.access(paths.storageDir, fs.constants.R_OK | fs.constants.W_OK);
      await fs.access(paths.uploadDir, fs.constants.R_OK | fs.constants.W_OK);
      response.json({ ok: true, name: "MusTape API", version: "4.0.0", storage: "ok" });
    } catch (error) {
      logger.error("health.storage_failed", { errorName: error.name, sysCode: error.code });
      response.status(503).json({ ok: false, name: "MusTape API", storage: "unreachable" });
    }
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const app = createApp();
  app.listen(serverConfig.port, () => {
    logger.info("server.ready", {
      port: serverConfig.port,
      environment: serverConfig.nodeEnv,
      version: "4.0.0",
      maxSongs: serverConfig.maxSongs,
      maxUploadSizeMb: serverConfig.maxUploadSizeMb,
      maxTotalUploadSizeMb: serverConfig.maxTotalUploadSizeMb
    });
  });
}
