import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { EndingFooter } from "@/components/ending-footer";

export const metadata = {
  title: "Terms",
  description: "Simple, human terms for using MusTape."
};

export default function TermsPage() {
  return (
    <main className="min-h-screen overflow-x-hidden text-ink-800">
      <section className="paper-grain px-5 py-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-3xl">
          <BrandLogo href="/" />
          <p className="mt-14 font-mono text-xs uppercase tracking-[0.2em] text-ink-400">Terms</p>
          <h1 className="mt-4 font-display text-5xl leading-[0.95] text-ink-900 sm:text-6xl">
            Keep it kind. Keep it yours.
          </h1>
          <div className="mt-10 grid gap-6 text-base leading-8 text-ink-600">
            <p>
              Only upload audio or voice recordings that you created or have the right to share privately. External songs from Spotify and YouTube remain hosted and governed by their respective platforms.
            </p>
            <p>
              Anyone holding a tape&rsquo;s share link (and passcode, if you set one) can open it. Anyone holding the private management key can edit or permanently delete it — please save your key somewhere safe, as lost keys cannot be recovered.
            </p>
            <p>
              MusTape is provided as-is for personal keepsakes. Do not upload harmful, illegal, or abusive content. Tapes configured with an expiry date or listen limit are permanently removed along with their uploaded audio once reached.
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
