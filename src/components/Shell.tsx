"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { motion } from "framer-motion";
import { NAV, SIDEBAR } from "@/lib/nav";
import { StoreProvider, useStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { FailedChanges } from "./FailedChanges";
import { Header } from "./Header";
import { TimerWatch } from "./TimerWatch";
import { Icon, Logo } from "./icons";

function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { data, ready, pending, online, error, notice, clearError, sync } = useStore();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);
  const name = String(data.profiles[0]?.display_name || "Il mio profilo");
  const status = !online ? `Offline · ${pending} da inviare` : pending ? `${pending} da inviare` : "Sincronizzato";
  const tab = ({ href, short, icon }: (typeof NAV)[number]) => (
    <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] transition ${path === href ? "bg-accent/20 text-white" : "text-soft"}`}>
      <Icon name={icon} className={`size-5 ${path === href ? "text-accent" : ""}`} />
      {short}
    </Link>
  );
  return (
    <div className="mx-auto flex max-w-[1600px]">
      <nav aria-label="Principale" className="sticky top-0 hidden h-dvh w-[234px] shrink-0 flex-col overflow-y-auto border-r border-line bg-gradient-to-b from-surface/70 to-black/40 p-3 backdrop-blur-xl md:flex">
        <Link href="/" className="flex items-center gap-3 px-2 py-3">
          <Logo />
          <span><span className="block text-2xl leading-none font-bold tracking-tight">2027</span><span className="text-[11px] tracking-widest text-soft">PERSONAL OS</span></span>
        </Link>
        <div className="mt-3 space-y-0.5">
          {SIDEBAR.map(({ href, label, icon }) => {
            const on = path === href;
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition ${on ? "font-semibold text-white" : "text-soft hover:bg-white/5 hover:text-white"}`}>
                {on && <motion.span layoutId="nav-on" transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-xl border border-accent/50 bg-gradient-to-r from-accent/45 to-accent/5 shadow-[0_0_24px_rgb(22_119_255/.3)]" />}
                <Icon name={icon} className="relative size-5" />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </div>
        <div className="mt-auto pt-4">
          <Link href="/impostazioni" className="card !flex items-center gap-3 !p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/25 font-semibold">{name.charAt(0).toUpperCase()}</span>
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{name}</span><span className="text-xs text-soft">Keep going.</span></span>
          </Link>
          <button onClick={() => void sync()} className="mt-2 flex min-h-9 w-full items-center justify-center gap-2 text-xs text-soft hover:text-white">
            <span className={`size-1.5 rounded-full ${!online || pending ? "bg-amber-400" : "bg-emerald-400"}`} />{status}
          </button>
        </div>
      </nav>
      <main className="min-w-0 flex-1 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+6.5rem)] md:px-7 md:pt-5 md:pb-8">
        {(!online || pending > 0) && <p className="mb-2 text-xs text-amber-300 md:hidden">{status}</p>}
        {error && (
          <div role="alert" className="mb-3 flex items-center gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm">
            <p className="flex-1">{error}</p>
            <button className="btn-ghost" onClick={clearError}>Chiudi</button>
          </div>
        )}
        <Header />
        <FailedChanges />
        <TimerWatch />
        {ready ? children : (
          <div role="status" aria-label="Carico i tuoi dati" className="mt-6 grid animate-pulse gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => <div key={i} className="card h-36" />)}
          </div>
        )}
      </main>
      <div role="status" className={`pointer-events-none fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-40 flex items-center gap-2 rounded-full border border-accent/40 bg-surface/95 px-4 py-2 text-sm shadow-[0_0_24px_rgb(22_119_255/.35)] transition md:bottom-6 ${notice ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
        {notice && <Icon name="check" className="size-4 text-accent" />}{notice}
      </div>
      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-line bg-surface/85 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl md:hidden">
        {more && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-4 gap-1 pt-2">{NAV.slice(4).map(tab)}</motion.div>}
        <div className="grid grid-cols-5 gap-1 py-1.5">
          {NAV.slice(0, 4).map(tab)}
          <button onClick={() => setMore(!more)} aria-expanded={more} className="flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] text-soft"><Icon name="more" />Altro</button>
        </div>
      </nav>
    </div>
  );
}

const ERRORS: Record<string, string> = {
  "Invalid login credentials": "Email o password non corrette.",
  "Email not confirmed": "Prima conferma l'email con il link che hai ricevuto.",
};

// Sistema personale: solo accesso, nessuna registrazione.
function Login() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg("");
    const res = await supabase!.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    setBusy(false);
    if (res.error) setMsg(ERRORS[res.error.message] ?? res.error.message);
  }
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-3 !p-6">
        <Logo className="size-14" />
        <h1 className="text-2xl font-bold tracking-tight">2027 <span className="text-accent">Personal OS</span></h1>
        <p className="text-sm text-soft">Costruire il futuro senza dimenticarsi di vivere il presente.</p>
        <input className="input" name="email" type="email" placeholder="Email" aria-label="Email" autoComplete="email" required />
        <input className="input" name="password" type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required />
        {msg && <p role="alert" className="text-sm text-amber-300">{msg}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? "Attendi…" : "Entra"}</button>
      </form>
    </main>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") void navigator.serviceWorker.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`);
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // offline con token scaduto: continua sulla copia locale dell'ultimo utente
      const id = session?.user.id ?? (!navigator.onLine && event !== "SIGNED_OUT" ? localStorage.getItem("pos:lastUser") : null);
      if (id) localStorage.setItem("pos:lastUser", id);
      setUser(id);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (!supabase)
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <p className="max-w-md">Configurazione mancante: imposta <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> (vedi README).</p>
      </main>
    );
  if (user === undefined) return <p role="status" className="p-10 text-center text-soft">Avvio…</p>;
  if (!user) return <Login />;
  return (
    <StoreProvider key={user} userId={user}>
      <Frame>{children}</Frame>
    </StoreProvider>
  );
}
