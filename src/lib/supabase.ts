import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// La chiave anon è pubblica per progettazione: i dati sono protetti dalla RLS.
export const supabase = url && key ? createClient(url, key) : null;
