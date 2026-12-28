const ALLOWED_THUMBNAIL_HOSTS = [
  "i.scdn.co",
  "image-cdn-ak.spotifycdn.com",
  "image-cdn-fa.spotifycdn.com",
  "mosaic.scdn.co",
  "i.ytimg.com",
  "img.youtube.com"
];

function safeThumbnailUrl(candidate) {
  if (typeof candidate !== "string" || !candidate.trim()) return "";
  try {
    const parsed = new URL(candidate.trim());
    if (parsed.protocol !== "https:") return "";
    const host = parsed.hostname.toLowerCase();
    if (
      ALLOWED_THUMBNAIL_HOSTS.includes(host) ||
      host.endsWith(".spotifycdn.com")
    ) {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function extractSpotifyTrackId(input) {
  const value = String(input || "").trim();
  const uriMatch = value.match(/^spotify:track:([A-Za-z0-9]{16,32})$/);
  if (uriMatch) return uriMatch[1];

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (url.hostname !== "open.spotify.com") return null;
    const segments = url.pathname.split("/").filter(Boolean);
    // Support localized links like /intl-en/track/<id>
    const trackIdx = segments[0]?.startsWith("intl-") ? 1 : 0;
    const kind = segments[trackIdx];
    const trackId = segments[trackIdx + 1];
    if (kind !== "track" || !trackId) return null;
    return /^[A-Za-z0-9]{16,32}$/.test(trackId) ? trackId : null;
  } catch {
    return null;
  }
}

export function canonicalSpotifyTrackUrl(trackId) {
  return `https://open.spotify.com/track/${trackId}`;
}

export function spotifyEmbedUrl(trackId) {
  return `https://open.spotify.com/embed/track/${trackId}`;
}

export async function spotifyTrackMetadata(spotifyUrlOrTrackId) {
  const trackId = /^[A-Za-z0-9]{16,32}$/.test(String(spotifyUrlOrTrackId || ""))
    ? String(spotifyUrlOrTrackId)
    : extractSpotifyTrackId(spotifyUrlOrTrackId);
  if (!trackId) return null;

  const canonicalUrl = canonicalSpotifyTrackUrl(trackId);
  try {
    const response = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(4000)
      }
    );
    if (!response.ok) return null;

    const body = await response.json();
    return {
      title: typeof body.title === "string" ? body.title.trim() : "",
      author: typeof body.author_name === "string" ? body.author_name.trim() : "",
      thumbnailUrl: safeThumbnailUrl(body.thumbnail_url)
    };
  } catch {
    return null;
  }
}

export function extractYouTubeVideoId(input) {
  const value = String(input || "").trim();

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");

    if (host === "youtu.be") {
      const [videoId] = url.pathname.split("/").filter(Boolean);
      return isYouTubeId(videoId) ? videoId : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (url.pathname === "/watch") {
        const videoId = url.searchParams.get("v");
        return isYouTubeId(videoId) ? videoId : null;
      }

      const [kind, videoId] = url.pathname.split("/").filter(Boolean);
      if (kind === "embed" || kind === "shorts" || kind === "live") {
        return isYouTubeId(videoId) ? videoId : null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function canonicalYouTubeUrl(videoId) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function youtubeEmbedUrl(videoId) {
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&enablejsapi=1`;
}

export async function youtubeTrackMetadata(videoId) {
  if (!isYouTubeId(videoId)) return null;
  const canonicalUrl = canonicalYouTubeUrl(videoId);
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const response = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(4000)
      }
    );
    if (!response.ok) return { title: "", author: "", thumbnailUrl: fallbackThumb };

    const body = await response.json();
    return {
      title: typeof body.title === "string" ? body.title.trim() : "",
      author: typeof body.author_name === "string" ? body.author_name.trim() : "",
      thumbnailUrl: safeThumbnailUrl(body.thumbnail_url) || fallbackThumb
    };
  } catch {
    return { title: "", author: "", thumbnailUrl: fallbackThumb };
  }
}

export async function resolveMediaMetadata(rawUrl) {
  const spotifyTrackId = extractSpotifyTrackId(rawUrl);
  if (spotifyTrackId) {
    const meta = await spotifyTrackMetadata(spotifyTrackId);
    return {
      type: "spotify",
      spotifyTrackId,
      canonicalUrl: canonicalSpotifyTrackUrl(spotifyTrackId),
      embedUrl: spotifyEmbedUrl(spotifyTrackId),
      title: meta?.title || "Spotify Track",
      artist: meta?.author || "",
      thumbnailUrl: meta?.thumbnailUrl || ""
    };
  }

  const youtubeVideoId = extractYouTubeVideoId(rawUrl);
  if (youtubeVideoId) {
    const meta = await youtubeTrackMetadata(youtubeVideoId);
    return {
      type: "youtube",
      youtubeVideoId,
      canonicalUrl: canonicalYouTubeUrl(youtubeVideoId),
      embedUrl: youtubeEmbedUrl(youtubeVideoId),
      title: meta?.title || "YouTube Track",
      artist: meta?.author || "",
      thumbnailUrl: meta?.thumbnailUrl || `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`
    };
  }

  return null;
}

function isYouTubeId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);
}
