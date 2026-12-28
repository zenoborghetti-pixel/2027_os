import type { Message } from "./ai/provider";
import { supabase } from "./supabase";

export async function ask(context: string, messages: Message[], mode?: "coach"): Promise<string> {
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  const res = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token ?? ""}` }, body: JSON.stringify({ context, messages, mode }) });
  const json = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
  if (!res.ok || !json.text) throw new Error(json.error ?? "Richiesta non riuscita.");
  return json.text;
}
