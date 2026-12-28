"use client";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Card, Page } from "@/components/ui";
import { decrypt, encrypt, isEncrypted } from "@/lib/backup";
import { useStore } from "@/lib/store";
import { iso } from "@/lib/util";

export default function Settings() {
  const { data, failed, save, restore, signOut } = useStore();
  const [pass, setPass] = useState("");
  const profile = data.profiles[0];
  const [msg, setMsg] = useState("");
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    save("profiles", { ...(profile && { id: profile.id }), display_name: String(f.get("name")).trim(), grade_target: Number(f.get("target")) });
  };
  const exportData = async () => {
    if (pass && pass.length < 8) return setMsg("La passphrase deve avere almeno 8 caratteri.");
    const json = JSON.stringify({ app: "personal-os-2027", version: 1, data, failed }, null, 2);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([pass ? await encrypt(json, pass) : json], { type: "application/json" }));
    a.download = `personal-os-${iso()}${pass ? "-cifrato" : ""}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg(pass ? "Backup cifrato esportato. Senza la passphrase non si può aprire." : "Backup esportato in chiaro.");
  };
  const importData = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !confirm("Il backup verrà unito ai dati attuali. Le voci con lo stesso identificativo saranno sovrascritte. Continuare?")) return;
    try {
      let text = await file.text();
      if (isEncrypted(text)) {
        if (!pass) return setMsg("File cifrato: scrivi la passphrase e riselezionalo.");
        text = await decrypt(text, pass);
      }
      setMsg(`Unite ${restore(text)} righe. Controlla l'avviso in alto se il server ne rifiuta qualcuna.`);
    } catch (err) { setMsg(err instanceof Error ? err.message : "File non valido."); }
  };
  return (
    <Page title="Settings" subtitle="Profilo, backup e installazione.">
      <Card title="Profilo">
        <form key={profile?.id ?? "new"} onSubmit={submit} className="space-y-3">
          <label className="block text-sm">Nome<input className="input mt-1" name="name" maxLength={60} defaultValue={String(profile?.display_name ?? "")} /></label>
          <label className="block text-sm">Media obiettivo<input className="input mt-1" name="target" type="number" min={1} max={10} step={0.05} required defaultValue={String(profile?.grade_target ?? 8)} /></label>
          <button className="btn">Salva</button>
        </form>
      </Card>
      <Card title="Backup">
        <label className="mb-3 block text-sm">Passphrase (facoltativa, cifra il file)<input className="input mt-1" type="password" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} /></label>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => void exportData()}>Esporta JSON</button>
          <label className="btn-ghost">Ripristina da file<input type="file" accept="application/json" className="sr-only" onChange={importData} /></label>
        </div>
        {msg && <p role="status" className="mt-2 text-sm">{msg}</p>}
        <p className="mt-2 text-xs text-soft">Il file contiene anche il diario: cifralo o conservalo in un posto privato.</p>
      </Card>
      <Card title="iPhone">
        <p className="text-sm text-soft">In Safari: Condividi → Aggiungi alla schermata Home.</p>
      </Card>
      <button className="btn-ghost" onClick={() => void signOut()}>Esci</button>
    </Page>
  );
}
