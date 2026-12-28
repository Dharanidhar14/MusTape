import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { EndingFooter } from "@/components/ending-footer";

export const metadata = {
  title: "Privacy",
  description: "How MusTape protects your private cassette letters, keys, and audio."
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen overflow-x-hidden text-ink-800">
      <section className="paper-grain px-5 py-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-3xl">
          <BrandLogo href="/" />
          <p className="mt-14 font-mono text-xs uppercase tracking-[0.2em] text-ink-400">Privacy</p>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] text-ink-900 sm:text-6xl">
            Quiet by design.
          </h1>
          <div className="mt-10 grid gap-6 text-base leading-8 text-ink-600">
            <p>
              MusTape does not require an account, does not run advertising trackers, and asks search engines never to index shared tapes or management links.
            </p>
            <p>
              <strong className="text-ink-900">Private keys & links:</strong> Each sealed tape receives a random 96-bit share link. Your edit/delete management key is hashed with SHA-256 on the server (never stored in plaintext) and lives inside the URL fragment (<code className="font-mono text-sm">#</code>) of your management link so it is not sent in server URL logs.
            </p>
            <p>
              <strong className="text-ink-900">Optional passcodes & time capsules:</strong> Passcodes are hashed with scrypt before storage. Locked or future-dated tapes never send their letters or songs until unlocked.
            </p>
            <p>
              <strong className="text-ink-900">Uploaded audio & voice memos:</strong> Uploaded files are verified by magic-byte signature, stored under random UUID filenames (your original device filename is never exposed), and permanently erased when you remove a track, delete the tape, or reach an expiry rule.
            </p>
            <p>
              <strong className="text-ink-900">Third-party embeds:</strong> Spotify tracks and YouTube videos load from official players (<code className="font-mono text-sm">open.spotify.com</code> and privacy-enhanced <code className="font-mono text-sm">youtube-nocookie.com</code>). Those services apply their own privacy policies once embedded.
            </p>
            <p>
              <strong className="text-ink-900">Logs:</strong> Application logs omit tape letters, recipient names, song memories, and management tokens.
            </p>
          </div>
          <Link
            href="/"
            className="button-lift touch-target mt-10 inline-flex items-center justify-center rounded-full bg-rosewood px-6 text-sm font-medium text-paper-100 hover:bg-ink-900"
          >
            Back to Studio
          </Link>
        </div>
      </section>
      <EndingFooter />
    </main>
  );
}
