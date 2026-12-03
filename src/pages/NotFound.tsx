import { ArrowLeft, Radar } from "lucide-react";
import { Link } from "react-router";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5">
      <div className="w-full max-w-xl">
        <Logo />
        <div className="mt-16 border-l border-primary pl-6 md:pl-10">
          <Radar className="size-8 text-primary" strokeWidth={1.4} />
          <p className="mt-8 font-mono text-xs uppercase tracking-[0.2em] text-primary">Signal not found · 404</p>
          <h1 className="mt-4 font-display text-4xl font-medium tracking-[-0.04em] md:text-5xl">This route is outside the grid.</h1>
          <p className="mt-5 leading-relaxed text-muted-foreground">The page may have moved. Return to the QSHIFT protection console or the project overview.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/app" className="btn-primary">Open console</Link>
            <Link to="/" className="inline-flex min-h-12 items-center gap-2 border border-white/15 px-5 text-sm hover:border-primary/40"><ArrowLeft className="size-4" /> Project overview</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
