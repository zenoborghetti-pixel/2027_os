// Valori pubblici per natura (finiscono comunque nel browser): la protezione è la RLS.
// Il progetto di produzione è il ripiego SOLO per il deploy di produzione: in locale e nelle
// anteprime va indicato un progetto in .env.local, così le prove non toccano i dati veri.
const production = process.env.VERCEL_ENV === "production";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || (production ? "https://zcfajwdyzudtocheywvq.supabase.co" : "");
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || (production ? "sb_publishable_MmwzYNe9SJND4SjXVp48yA_vj79uzHR" : "");

const dev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self' ${url}${dev ? " ws:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

export default {
  env: {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || Date.now().toString(36),
  },
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
};
