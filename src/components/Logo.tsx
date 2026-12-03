import { Link } from "react-router";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="group inline-flex min-h-11 items-center gap-3 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label="QSHIFT home">
      <span className="relative grid size-8 place-items-center border border-primary/60 bg-primary/5">
        <span className="size-2.5 rotate-45 bg-primary transition-transform duration-200 group-hover:rotate-[135deg]" />
        <span className="absolute -right-px -top-px size-1 bg-primary" />
      </span>
      {!compact && <span className="font-display text-lg font-semibold tracking-[-0.03em]">QSHIFT<span className="text-primary">/</span></span>}
    </Link>
  );
}
