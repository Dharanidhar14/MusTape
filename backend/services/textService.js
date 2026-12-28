import { fail } from "./errors.js";

export function cleanText(value, max = 700, { keepNewlines = false } = {}) {
  const raw = String(value ?? "").replace(/\0/g, "");
  if (!keepNewlines) {
    return raw.replace(/\s+/g, " ").trim().slice(0, max);
  }
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

export { fail };
