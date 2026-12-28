import crypto from "node:crypto";
import { logger } from "../services/logger.js";

const isProd = process.env.NODE_ENV === "production";

export function safePath(requestPath) {
  let pathOnly = String(requestPath || "").split("?")[0];
  try {
    pathOnly = decodeURIComponent(pathOnly);
  } catch {
    // Keep raw path if malformed encoding
  }
  pathOnly = pathOnly.replace(/\/+/g, "/");

  if (/^\/api\/manage\/.+/.test(pathOnly)) {
    return "/api/manage/[redacted]";
  }
  if (isProd && /^\/api\/tapes\/[^/]+/.test(pathOnly)) {
    return pathOnly.replace(/^(\/api\/tapes\/)[^/]+/, "$1[redacted]");
  }
  return pathOnly;
}

export function requestLogger(request, response, next) {
  const requestId = crypto.randomUUID();
  const startedAt = performance.now();

  request.id = requestId;
  response.setHeader("X-Request-Id", requestId);

  const sanitizedPath = safePath(request.path);

  logger.info("request.start", {
    requestId,
    method: request.method,
    path: sanitizedPath
  });

  response.on("finish", () => {
    logger.info("request.finish", {
      requestId,
      method: request.method,
      path: sanitizedPath,
      status: response.statusCode,
      durationMs: Math.round(performance.now() - startedAt)
    });
  });

  next();
}
