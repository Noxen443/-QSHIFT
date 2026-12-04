import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft, CheckCircle2, Mail, RefreshCw } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { trpc } from "@/providers/trpc";

function SimplePage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · QSHIFT`;
    return () => {
      document.title = previous;
    };
  }, [title]);
  return (
    <div className="home-v2 min-h-dvh bg-[#090909] text-[#fafafa]">
      <header className="border-b border-white/10">
        <div className="home-container flex h-[76px] items-center justify-between gap-4">
          <Logo />
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 text-sm text-white/55 transition-colors hover:text-white"><ArrowLeft className="size-4" /> Back to site</Link>
        </div>
      </header>
      <main className="home-container py-12 md:py-20">
        <article className="mx-auto grid max-w-xl gap-5 text-[15px] leading-relaxed text-white/70">
          <h1 className="font-display text-4xl font-medium tracking-[-0.04em] text-white">{title}</h1>
          {children}
        </article>
      </main>
    </div>
  );
}

// Landing pages for the links in QSHIFT e-mails. Nothing happens on page load:
// mail scanners open links automatically, so the person presses a button.
export default function EmailAlertAction({ mode }: { mode: "confirm" | "unsubscribe" }) {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const confirm = trpc.emailAlerts.confirm.useMutation();
  const unsubscribe = trpc.emailAlerts.unsubscribe.useMutation();
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = confirm.isPending || unsubscribe.isPending;

  async function run() {
    setError(null);
    try {
      if (mode === "confirm") {
        const result = await confirm.mutateAsync({ token });
        setDone(`E-mail alerts are on for the ${result.chain === "ethereum" ? "Ethereum" : "Solana"} wallet ${result.wallet.slice(0, 6)}…${result.wallet.slice(-4)}. They go to ${result.email}.`);
      } else {
        await unsubscribe.mutateAsync({ token });
        setDone("You will not receive QSHIFT alert e-mails at this address anymore. You can subscribe again from the Monitoring page.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Try again.");
    }
  }

  const title = mode === "confirm" ? "Confirm e-mail alerts" : "Stop e-mail alerts";
  return (
    <SimplePage title={title}>
      {!validToken && <p>This link is incomplete. Open it again from the e-mail, or copy the whole address into the browser.</p>}
      {validToken && !done && (
        <>
          <p>{mode === "confirm" ? "Press the button to start receiving QSHIFT alerts at this e-mail address." : "Press the button to stop receiving QSHIFT alerts at this e-mail address."}</p>
          <Button className="min-h-11 w-fit bg-primary text-[#04110d]" disabled={pending} onClick={() => void run()}>
            {pending ? <RefreshCw className="size-4 animate-spin" /> : <Mail className="size-4" />} {mode === "confirm" ? "Confirm" : "Stop alerts"}
          </Button>
        </>
      )}
      {done && <p className="flex items-start gap-2"><CheckCircle2 className="mt-1 size-4 shrink-0 text-primary" />{done}</p>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </SimplePage>
  );
}
