import { useEffect, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router";
import { LegalLinks } from "@/components/LegalLinks";
import { Logo } from "@/components/Logo";
import { LEGAL_IS_DRAFT, LEGAL_LAST_UPDATED } from "@/lib/legal";

export type LegalSection = { id: string; title: string; content: ReactNode };

// Readable prose styles for the section bodies (no typography plugin in this project).
const prose =
  "text-[15px] leading-relaxed text-white/70 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-white [&_h3]:mt-8 [&_h3]:font-display [&_h3]:text-base [&_h3]:font-medium [&_h3]:text-white [&_li]:mt-2 [&_li]:pl-1 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-4 [&_strong]:font-medium [&_strong]:text-white [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&>:first-child]:mt-0";

export function LegalPage({ eyebrow, title, intro, sections }: { eyebrow: string; title: string; intro: ReactNode; sections: LegalSection[] }) {
  // The router does not restore scroll, so links from page footers would land mid-page.
  useEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, behavior: "instant" });
    const previousTitle = document.title;
    document.title = `${title} · QSHIFT`;
    return () => {
      document.title = previousTitle;
    };
  }, [title]);

  return (
    <div className="home-v2 min-h-dvh bg-[#090909] text-[#fafafa]">
      <header className="border-b border-white/10">
        <div className="home-container flex h-[76px] items-center justify-between gap-4">
          <Logo />
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm text-white/55 transition-colors hover:text-white">
            <ArrowLeft className="size-4" /> Back to site
          </Link>
        </div>
      </header>

      <main className="home-container py-12 md:py-20">
        <article className="mx-auto max-w-3xl">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
          <h1 className="mt-4 font-display text-4xl font-medium tracking-[-0.04em] md:text-5xl">{title}</h1>
          <p className="mt-4 font-mono text-xs text-white/45">Last updated: {LEGAL_LAST_UPDATED}</p>

          {LEGAL_IS_DRAFT && (
            <p role="note" className="mt-8 border-l-2 border-primary bg-primary/[0.04] px-5 py-4 text-sm leading-relaxed text-white/70">
              <strong className="font-medium text-white">Draft.</strong> This document is a working draft that is still being reviewed and may change. QSHIFT is in beta.
            </p>
          )}

          <div className={`mt-8 ${prose}`}>{intro}</div>

          <nav aria-label="Contents" className="mt-10 border-y border-white/10 py-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/45">Contents</p>
            <ol className="mt-4 gap-x-8 text-sm sm:columns-2">
              {sections.map((section, index) => (
                <li key={section.id} className="break-inside-avoid">
                  <a href={`#${section.id}`} className="flex min-h-9 items-center gap-3 text-white/60 transition-colors hover:text-primary">
                    <span className="font-mono text-[11px] text-primary">{String(index + 1).padStart(2, "0")}</span>
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="mt-12 scroll-mt-6">
              <h2 id={`${section.id}-title`} className="flex gap-3 font-display text-xl font-medium tracking-[-0.03em] md:text-2xl">
                <span className="pt-1.5 font-mono text-xs text-primary md:pt-2">{String(index + 1).padStart(2, "0")}</span>
                <span>{section.title}</span>
              </h2>
              <div className={`mt-4 ${prose}`}>{section.content}</div>
            </section>
          ))}
        </article>
      </main>

      <footer className="border-t border-white/10">
        <div className="home-container flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between">
          <Logo />
          <LegalLinks className="text-sm text-white/45" linkClassName="min-h-11" />
        </div>
      </footer>
    </div>
  );
}
