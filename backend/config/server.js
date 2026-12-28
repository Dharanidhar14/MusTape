function numberFromEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function normalizeOrigin(value) {
  try {
    const url = new URL(String(value || "").trim());
    return ["http:", "https:"].includes(url.protocol) ? url.origin : "";
  } catch {
    return "";
  }
}

function originList(value) {
  return String(value || "")
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV || "development";
const configuredFrontendOrigin = normalizeOrigin(process.env.FRONTEND_ORIGIN);

if (nodeEnv === "production" && !configuredFrontendOrigin) {
  throw new Error("FRONTEND_ORIGIN must be an absolute http or https URL in production.");
}

if (nodeEnv === "production" && !configuredFrontendOrigin.startsWith("https://")) {
  throw new Error("FRONTEND_ORIGIN must use https in production.");
}

const configuredPublicApiUrl = normalizeOrigin(process.env.PUBLIC_API_URL);
if (nodeEnv === "production" && configuredPublicApiUrl && !configuredPublicApiUrl.startsWith("https://")) {
  throw new Error("PUBLIC_API_URL must use https in production.");
}

const frontendOrigin = configuredFrontendOrigin || "http://localhost:3000";
const allowedOrigins = [...new Set([frontendOrigin, ...originList(process.env.ALLOWED_ORIGINS)])];
const maxSingleUploadMb = numberFromEnv("MAX_UPLOAD_SIZE_MB", 15);
const maxTotalUploadMb = Math.max(maxSingleUploadMb, numberFromEnv("MAX_TOTAL_UPLOAD_MB", 60));

const trustProxyRaw = process.env.TRUST_PROXY;
const trustProxy =
  trustProxyRaw === "false"
    ? false
    : trustProxyRaw === "true"
      ? true
      : Number.isFinite(Number(trustProxyRaw))
        ? Number(trustProxyRaw)
        : 1;

export const serverConfig = {
  nodeEnv,
  port: numberFromEnv("PORT", 5000),
  trustProxy,
  frontendOrigin,
  publicApiUrl: configuredPublicApiUrl || "",
  allowedOrigins,
  maxUploadSize: maxSingleUploadMb * 1024 * 1024,
  maxUploadSizeMb: maxSingleUploadMb,
  maxTotalUploadSize: maxTotalUploadMb * 1024 * 1024,
  maxTotalUploadSizeMb: maxTotalUploadMb,
  maxSongs: numberFromEnv("MAX_SONGS", 24),
  jsonLimit: process.env.JSON_LIMIT || "256kb"
};
