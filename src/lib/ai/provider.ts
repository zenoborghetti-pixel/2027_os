// Solo server. Per cambiare provider: aggiungere un file come gemini.ts e una riga qui.
import { gemini } from "./gemini";

export type Message = { role: "user" | "assistant"; text: string };
export type Provider = (system: string, messages: Message[]) => Promise<string>;
const PROVIDERS: Record<string, () => Provider | null> = { gemini };
export const getProvider = () => PROVIDERS[process.env.AI_PROVIDER || "gemini"]?.() ?? null;
