import { cleanupUploadedFiles, verifyUploadedAudioFiles } from "../middleware/upload.js";
import { resolveMediaMetadata } from "../services/spotifyService.js";
import {
  createTapeFromDraft,
  deleteTapeByManagementToken,
  findTapeByManagementToken,
  findTapeByShareId,
  previewMetaTape,
  publicTape,
  submitTapeReply,
  unlockTapeWithPasscode,
  updateTapeFromDraft
} from "../services/tapeService.js";
import { fail } from "../services/textService.js";

function readUnlockGrant(request) {
  return String(request.headers["x-unlock-grant"] || "").trim();
}

export async function createTape(request, response, next) {
  const uploadedFiles = request.files || [];
  try {
    await verifyUploadedAudioFiles(uploadedFiles);
    const { tape, managementToken } = await createTapeFromDraft(request.body.tape, uploadedFiles);

    response.status(201).json({
      tape: publicTape(tape, { includeReply: true }),
      shareUrl: `/tape/${tape.shareId}`,
      managementToken
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedFiles);
    next(error);
  }
}

export async function getTape(request, response, next) {
  try {
    const unlockGrant = readUnlockGrant(request);
    const shouldCountOpen = request.query.count !== "0";
    const tape = await findTapeByShareId(request.params.shareId, { countOpen: shouldCountOpen });

    if (!tape) fail("This tape could not be found.", 404);

    response.setHeader("Cache-Control", "no-store");
    response.json({ tape: publicTape(tape, { unlockGrant }) });
  } catch (error) {
    next(error);
  }
}

export async function getTapePreview(request, response, next) {
  try {
    const tape = await findTapeByShareId(request.params.shareId, { countOpen: false });
    if (!tape) fail("This tape could not be found.", 404);
    response.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
    response.json({ preview: previewMetaTape(tape) });
  } catch (error) {
    next(error);
  }
}

export async function unlockTape(request, response, next) {
  try {
    const passcode = String(request.body?.passcode || "");
    const { tape, grant } = await unlockTapeWithPasscode(request.params.shareId, passcode);
    response.setHeader("Cache-Control", "no-store");
    response.json({
      grant,
      tape: publicTape(tape, { unlockGrant: grant })
    });
  } catch (error) {
    next(error);
  }
}

export async function replyToTape(request, response, next) {
  try {
    const unlockGrant = readUnlockGrant(request);
    const reply = await submitTapeReply(request.params.shareId, request.body, unlockGrant);
    response.status(201).json({ ok: true, reply });
  } catch (error) {
    next(error);
  }
}

export async function updateTape(request, response, next) {
  const uploadedFiles = request.files || [];
  try {
    await verifyUploadedAudioFiles(uploadedFiles);
    const managementToken = String(request.headers["x-management-token"] || "").trim();
    const tape = await updateTapeFromDraft(
      request.params.shareId,
      managementToken,
      request.body.tape,
      uploadedFiles
    );

    response.json({
      tape: publicTape(tape, { includeReply: true }),
      shareUrl: `/tape/${tape.shareId}`
    });
  } catch (error) {
    await cleanupUploadedFiles(uploadedFiles);
    next(error);
  }
}

export async function deleteTape(request, response, next) {
  try {
    const managementToken = String(request.headers["x-management-token"] || "").trim();
    await deleteTapeByManagementToken(request.params.shareId, managementToken);
    response.json({ ok: true, message: "The tape has been destroyed." });
  } catch (error) {
    next(error);
  }
}

export async function getManageTape(request, response, next) {
  try {
    const headerToken = String(request.headers["x-management-token"] || "").trim();
    const paramToken = String(request.params?.managementToken || "").trim();
    const token = headerToken || paramToken;

    if (paramToken && !headerToken) {
      response.setHeader("Deprecation", "true");
    }

    const tape = await findTapeByManagementToken(token);
    if (!tape) fail("This management link could not be found or has expired.", 404);

    response.setHeader("Cache-Control", "no-store");
    response.json({ tape: publicTape(tape, { includeReply: true }) });
  } catch (error) {
    next(error);
  }
}

export async function resolveMetadata(request, response, next) {
  try {
    const rawUrl = String(request.query.url || "").trim();
    if (!rawUrl || rawUrl.length > 400) {
      fail("Paste a valid Spotify or YouTube link.");
    }
    const metadata = await resolveMediaMetadata(rawUrl);
    if (!metadata) {
      fail("Only valid HTTPS Spotify track links, Spotify URIs, and YouTube links are supported.");
    }
    response.setHeader("Cache-Control", "public, max-age=3600");
    response.json({ metadata });
  } catch (error) {
    next(error);
  }
}
