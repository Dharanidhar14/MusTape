import type { Metadata } from "next";
import { ReceiverTape } from "@/components/receiver-tape";
import { fetchTapePreview } from "@/lib/mustape";

export async function generateMetadata({
  params
}: {
  params: Promise<{ shareId: string }>;
}): Promise<Metadata> {
  const { shareId } = await params;
  const preview = await fetchTapePreview(shareId);

  if (!preview || preview.hidden) {
    return {
      title: "A sealed MusTape",
      description: "Someone left a private cassette letter for you. Open when the room gets quiet.",
      robots: { index: false, follow: false, nocache: true },
      openGraph: {
        title: "A sealed MusTape",
        description: "Someone left a private cassette letter for you.",
        type: "website"
      }
    };
  }

  const title = `A tape for ${preview.recipient} — ${preview.title}`;
  const description = preview.isTimeLocked
    ? "A time-capsule cassette waiting patiently for its day."
    : preview.hasPasscode
      ? "A locked cassette keepsake waiting for its secret word."
      : `${preview.songCount} ${preview.songCount === 1 ? "trace" : "traces"} sealed in a private cassette letter.`;

  return {
    title,
    description,
    robots: { index: false, follow: false, nocache: true },
    openGraph: {
      title,
      description,
      type: "website"
    },
    twitter: {
      card: "summary_large_image",
      title,
      description
    }
  };
}

export default async function TapePage({
  params
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  return <ReceiverTape shareId={shareId} />;
}
