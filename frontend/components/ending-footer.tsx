import Link from "next/link";
import { FooterQuote } from "@/components/ui/typography";
import { product } from "@/lib/design-tokens";

export function EndingFooter() {
  return (
    <footer className="quiet-ending px-5 py-28 text-paper-100 sm:px-8 sm:py-36 lg:px-10">
      <div className="mx-auto max-w-[84rem]">
        <div className="max-w-3xl">
          <FooterQuote>{product.footerLine}</FooterQuote>
          <p className="mt-7 max-w-xl text-xl leading-9 text-[#c4b5a4]">{product.footerEcho}</p>
        </div>

        <div className="mt-24 border-t border-white/15 pt-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="font-display text-3xl text-[#f6eee2]">{product.name}</p>
              <p className="mt-2 font-mono text-xs uppercase tracking-[0.2em] text-[#b6a694]">{product.tagline}</p>
              <p className="mt-4 font-mono text-xs text-[#9c8c7b]">Version {product.version}</p>
            </div>
            <nav aria-label="Ending" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-[#c4b5a4]">
              <a
                className="transition hover:text-[#f6eee2]"
                href={product.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
              <Link className="transition hover:text-[#f6eee2]" href="/privacy">
                Privacy
              </Link>
              <Link className="transition hover:text-[#f6eee2]" href="/terms">
                Terms
              </Link>
              <span className="text-[#9c8c7b]">Made with intention.</span>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
