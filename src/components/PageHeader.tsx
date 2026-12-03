import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-5 border-b border-white/10 pb-7 md:flex-row md:items-end">
      <div className="max-w-2xl">
        <div className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">[ {eyebrow} ]</div>
        <h1 className="font-display text-3xl font-medium tracking-[-0.04em] md:text-4xl">{title}</h1>
        <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}
