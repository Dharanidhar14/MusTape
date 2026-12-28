import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

// Isolate test storage inside a temporary directory before importing app modules.
const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "mustape-test-"));
process.env.MUSTAPE_RUNTIME_DIR = tempDir;
process.env.NODE_ENV = "test";
process.env.PUBLIC_API_URL = "https://api.mustape.example";
process.env.LOG_LEVEL = "error";

const { paths } = await import("../config/paths.js");
const { safePath } = await import("../middleware/requestLogger.js");
const { verifyUploadedAudioFiles } = await import("../middleware/upload.js");
const {
  createUnlockGrant,
  generateManagementToken,
  generateShareId,
  hashPasscode,
  hashToken,
  verifyPasscode,
  verifyUnlockGrant
} = await import("../services/securityService.js");
const { extractSpotifyTrackId, extractYouTubeVideoId, youtubeEmbedUrl } = await import("../services/spotifyService.js");
const {
  createTapeFromDraft,
  deleteTapeByManagementToken,
  findTapeByManagementToken,
  findTapeByShareId,
  matchesManagementToken,
  previewMetaTape,
  publicTape,
  submitTapeReply,
  unlockTapeWithPasscode,
  updateTapeFromDraft
} = await import("../services/tapeService.js");
const { cleanText } = await import("../services/textService.js");
const { readTapes, writeTapes } = await import("../storage/tapeStore.js");

after(async () => {
  await fs.rm(tempDir, { recursive: true, force: true });
});

describe("securityService", () => {
  it("generates 96-bit base64url shareIds and 256-bit management tokens", () => {
    const shareId = generateShareId();
    const token = generateManagementToken();
    assert.equal(shareId.length, 16);
    assert.match(shareId, /^[A-Za-z0-9_-]{16}$/);
    assert.ok(token.length >= 43);
    assert.notEqual(generateShareId(), generateShareId());
  });

  it("hashes management tokens and verifies passcodes with scrypt + HMAC grants", () => {
    const token = generateManagementToken();
    const hash = hashToken(token);
    assert.equal(hash.length, 64);
    assert.notEqual(hash, token);

    const passHash = hashPasscode("late-night-train");
    assert.equal(verifyPasscode("late-night-train", passHash), true);
    assert.equal(verifyPasscode("wrong-passcode", passHash), false);

    const grant = createUnlockGrant("abc123", passHash);
    assert.equal(verifyUnlockGrant("abc123", passHash, grant), true);
    assert.equal(verifyUnlockGrant("other", passHash, grant), false);
    assert.equal(verifyUnlockGrant("abc123", hashPasscode("changed"), grant), false);
  });
});

describe("spotifyService & textService", () => {
  it("enforces https and parses Spotify & YouTube links including shorts/music/nocookie", () => {
    assert.equal(extractSpotifyTrackId("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=xyz"), "4uLU6hMCjMI75M1A2tKUQC");
    assert.equal(extractSpotifyTrackId("https://open.spotify.com/intl-en/track/4uLU6hMCjMI75M1A2tKUQC"), "4uLU6hMCjMI75M1A2tKUQC");
    assert.equal(extractSpotifyTrackId("spotify:track:4uLU6hMCjMI75M1A2tKUQC"), "4uLU6hMCjMI75M1A2tKUQC");
    assert.equal(extractSpotifyTrackId("http://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC"), null);
    assert.equal(extractSpotifyTrackId("https://evil.com/track/4uLU6hMCjMI75M1A2tKUQC"), null);

    assert.equal(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(extractYouTubeVideoId("https://music.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(extractYouTubeVideoId("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(extractYouTubeVideoId("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
    assert.equal(extractYouTubeVideoId("http://youtu.be/dQw4w9WgXcQ"), null);
    assert.match(youtubeEmbedUrl("dQw4w9WgXcQ"), /^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  });

  it("preserves paragraph breaks when keepNewlines is enabled", () => {
    const note = "First line.\r\n\r\n\r\nSecond   line.\0\nThird line.";
    assert.equal(cleanText(note, 500, { keepNewlines: true }), "First line.\n\nSecond line.\nThird line.");
    assert.equal(cleanText(note, 500), "First line. Second line. Third line.");
  });

  it("redacts management tokens in logs including encoded slashes", () => {
    assert.equal(safePath("/api/manage/super-secret-token"), "/api/manage/[redacted]");
    assert.equal(safePath("/api/manage%2Fsuper-secret-token"), "/api/manage/[redacted]");
    assert.equal(safePath("/api/manage//super-secret-token"), "/api/manage/[redacted]");
  });
});

describe("upload magic-byte verification", () => {
  it("rejects spoofed HTML disguised as an mp3 file", async () => {
    const fakeName = "fake-audio.mp3";
    const fakePath = path.join(paths.uploadDir, fakeName);
    await fs.writeFile(fakePath, "<html><script>alert(1)</script></html>");
    await assert.rejects(
      () => verifyUploadedAudioFiles([{ filename: fakeName, path: fakePath, size: 38 }]),
      /not a supported audio format/
    );
    await fs.rm(fakePath, { force: true });
  });

  it("accepts a real WAV file signature", async () => {
    const wavName = "valid-audio.wav";
    const wavPath = path.join(paths.uploadDir, wavName);
    const wavHeader = Buffer.alloc(44);
    wavHeader.write("RIFF", 0);
    wavHeader.writeUInt32LE(36, 4);
    wavHeader.write("WAVE", 8);
    wavHeader.write("fmt ", 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20);
    wavHeader.writeUInt16LE(1, 22);
    wavHeader.writeUInt32LE(8000, 24);
    wavHeader.writeUInt32LE(8000, 28);
    wavHeader.writeUInt16LE(1, 32);
    wavHeader.writeUInt16LE(8, 34);
    wavHeader.write("data", 36);
    wavHeader.writeUInt32LE(0, 40);
    await fs.writeFile(wavPath, wavHeader);
    await verifyUploadedAudioFiles([{ filename: wavName, path: wavPath, size: wavHeader.length }]);
    await fs.rm(wavPath, { force: true });
  });
});

describe("tape lifecycle, privacy locks, edit preservation & storage safety", () => {
  let wavFileName;

  before(async () => {
    wavFileName = "seed-song.wav";
    const wavHeader = Buffer.alloc(44);
    wavHeader.write("RIFF", 0);
    wavHeader.writeUInt32LE(36, 4);
    wavHeader.write("WAVE", 8);
    wavHeader.write("fmt ", 12);
    wavHeader.writeUInt32LE(16, 16);
    wavHeader.writeUInt16LE(1, 20);
    wavHeader.writeUInt16LE(1, 22);
    wavHeader.writeUInt32LE(8000, 24);
    wavHeader.writeUInt32LE(8000, 28);
    wavHeader.writeUInt16LE(1, 32);
    wavHeader.writeUInt16LE(8, 34);
    wavHeader.write("data", 36);
    await fs.writeFile(path.join(paths.uploadDir, wavFileName), wavHeader);
  });

  it("creates tape with hashed token, preserves local audio on edit, and cleans up on delete", async () => {
    const { tape, managementToken } = await createTapeFromDraft(
      JSON.stringify({
        recipient: "Maya",
        title: "Monsoon Drive",
        inscription: "Line one.\n\nLine two.",
        senderNote: "Always yours.",
        shellTheme: "smoked",
        hidePreview: true,
        allowReply: true,
        passcode: "rainy",
        songs: [
          {
            type: "local",
            title: "Voice Intro",
            artist: "Me",
            memory: "Recorded at midnight.",
            localFileIndex: 0
          }
        ]
      }),
      [{ filename: wavFileName, originalname: "secret-iphone-name.wav" }]
    );

    assert.equal(tape.managementToken, undefined);
    assert.ok(tape.managementTokenHash);
    assert.equal(matchesManagementToken(tape, managementToken), true);
    assert.equal(matchesManagementToken(tape, "wrong-token"), false);

    // Public response strips secrets & original filename and uses PUBLIC_API_URL
    const lockedPublic = publicTape(tape);
    assert.equal(lockedPublic.isPasscodeLocked, true);
    assert.equal(lockedPublic.songs.length, 0);
    assert.equal(lockedPublic.managementTokenHash, undefined);

    // Preview hides recipient & title when hidePreview is enabled
    const preview = previewMetaTape(tape);
    assert.equal(preview.hidden, true);
    assert.equal(preview.title, "A sealed MusTape");
    assert.equal(preview.recipient, "");

    // Unlock with passcode returns grant & full songs without originalFileName
    await assert.rejects(() => unlockTapeWithPasscode(tape.shareId, "wrong"), /does not open/);
    const unlocked = await unlockTapeWithPasscode(tape.shareId, "rainy");
    const pub = publicTape(unlocked.tape, { unlockGrant: unlocked.grant });
    assert.equal(pub.isPasscodeLocked, false);
    assert.equal(pub.songs.length, 1);
    assert.equal(pub.songs[0].originalFileName, undefined);
    assert.equal(pub.songs[0].audioUrl, `https://api.mustape.example/uploads/${wavFileName}`);
    assert.equal(pub.inscription, "Line one.\n\nLine two.");

    // P0 regression test: edit typo while preserving existing local song via existingSongId
    const localSongId = tape.songs[0].id;
    const updated = await updateTapeFromDraft(
      tape.shareId,
      managementToken,
      JSON.stringify({
        recipient: "Maya",
        title: "Monsoon Drive (Edited)",
        inscription: "Updated line.\n\nStill here.",
        senderNote: "Always yours.",
        shellTheme: "oxblood",
        hidePreview: false,
        allowReply: true,
        songs: [
          {
            type: "local",
            existingSongId: localSongId,
            title: "Voice Intro",
            artist: "Me",
            memory: "Recorded at midnight."
          }
        ]
      }),
      []
    );
    assert.equal(updated.songs.length, 1);
    assert.equal(updated.songs[0].fileName, wavFileName);
    await fs.access(path.join(paths.uploadDir, wavFileName)); // file STILL exists!

    // Quiet listener reply works with valid unlock grant
    const reply = await submitTapeReply(tape.shareId, { author: "Maya", message: "I cried listening." }, unlocked.grant);
    assert.equal(reply.message, "I cried listening.");

    // Lookup by management token works
    const foundByToken = await findTapeByManagementToken(managementToken);
    assert.equal(foundByToken?.shareId, tape.shareId);

    // Delete removes record and scrubs uploaded audio file
    await deleteTapeByManagementToken(tape.shareId, managementToken);
    assert.equal(await findTapeByShareId(tape.shareId), null);
    await assert.rejects(() => fs.access(path.join(paths.uploadDir, wavFileName)));
  });

  it("serializes concurrent writes safely and refuses to wipe corrupt JSON", async () => {
    await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        createTapeFromDraft(
          JSON.stringify({
            recipient: `Friend ${i}`,
            title: `Tape ${i}`,
            inscription: "Hello",
            songs: [{ type: "youtube", youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", title: `Track ${i}` }]
          }),
          []
        )
      )
    );
    const all = await readTapes();
    assert.equal(all.length, 5);

    // Corrupt JSON throws instead of silently returning []
    await fs.writeFile(paths.dataFile, "{broken-json", "utf8");
    await assert.rejects(() => readTapes(), /unreadable/);
    // Restore clean store
    await writeTapes([]);
    assert.equal((await readTapes()).length, 0);
  });

  it("supports legacy plaintext v3 management tokens and migrates them on update", async () => {
    const legacyToken = "legacy-plain-token-1234567890";
    await writeTapes([
      {
        id: "legacy-1",
        shareId: "Ab12_Cd",
        managementToken: legacyToken,
        title: "Old Tape",
        recipient: "Sam",
        inscription: "From v3",
        senderNote: "",
        songs: [{ id: "s1", type: "youtube", title: "Old Track", artist: "", memory: "", youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", youtubeVideoId: "dQw4w9WgXcQ", embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ" }],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ]);
    const found = await findTapeByManagementToken(legacyToken);
    assert.equal(found?.shareId, "Ab12_Cd");
    const updated = await updateTapeFromDraft(
      "Ab12_Cd",
      legacyToken,
      JSON.stringify({
        recipient: "Sam",
        title: "Old Tape Migrated",
        inscription: "From v3 -> v4",
        songs: [{ type: "youtube", youtubeUrl: "https://youtu.be/dQw4w9WgXcQ", title: "Old Track" }]
      }),
      []
    );
    assert.equal(updated.managementToken, undefined);
    assert.ok(updated.managementTokenHash);
  });
});
