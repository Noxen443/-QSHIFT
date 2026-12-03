import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-64 flex-col items-start justify-center border border-dashed border-white/15 bg-white/[0.015] p-7">
      <Icon className="mb-5 size-6 text-primary" strokeWidth={1.5} />
      <h3 className="font-display text-xl font-medium">{title}</h3>
      <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
