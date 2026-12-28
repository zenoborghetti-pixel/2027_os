// Testo libero → attività. Locale e deterministico: funziona offline e senza chiavi.
import { addDays, iso, weekday } from "./util";

export type Draft = { title: string; day: string; time: string; minutes: number | null; kind: string };
const NUM: Record<string, number> = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6 };
const WEEK = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];
const MONTHS = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const N = "(\\d+(?:[.,]\\d+)?|un['’]?|uno|una|due|tre|quattro|cinque|sei)";
const num = (s: string) => NUM[s.replace(/['’]/, "")] ?? Number(s.replace(",", "."));

function takeDuration(s: string): [string, number | null] {
  const rules: [RegExp, (m: RegExpMatchArray) => number][] = [
    [/(?:per\s+)?mezz['’\s]?ora/i, () => 30],
    [new RegExp(`(?:per\\s+)?${N}\\s*or[ae](\\s+e\\s+mezz[ao]|\\s+e\\s+(\\d+)(?:\\s*min\\w*)?)?`, "i"), (m) => num(m[1]!.toLowerCase()) * 60 + (m[2] ? (m[3] ? Number(m[3]) : 30) : 0)],
    [/(?:per\s+)?(\d+)\s*(?:minuti|minuto|min)\b/i, (m) => Number(m[1])],
  ];
  for (const [re, f] of rules) {
    const m = s.match(re);
    if (m) return [s.replace(re, " "), Math.round(f(m))];
  }
  return [s, null];
}
function takeTime(s: string): [string, string] {
  const re = /\b(?:alle|all['’]|ore)\s*(\d{1,2})(?:[:.](\d{2}))?(\s+e\s+mezz[ao])?/i;
  const m = s.match(re);
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return [s, ""];
  return [s.replace(re, " "), `${m[1]!.padStart(2, "0")}:${m[2] ?? (m[3] ? "30" : "00")}`];
}
function takeDay(s: string, today: string): [string, string | null] {
  const rel: [RegExp, number][] = [[/\bdopodomani\b/i, 2], [/\bdomani\b/i, 1], [/\b(oggi|stasera|stamattina)\b/i, 0]];
  for (const [re, n] of rel) if (re.test(s)) return [s.replace(re, " "), addDays(today, n)];
  for (const [i, name] of WEEK.entries()) {
    const re = new RegExp(`(?:^|\\s)${name.replace("ì", "[ìi]['’]?")}(?=\\s|$)`, "i");
    if (re.test(s)) return [s.replace(re, " "), addDays(today, (i + 1 - weekday(today) + 7) % 7 || 7)];
  }
  const re = new RegExp(`\\b(?:il\\s+)?(\\d{1,2})\\s+(${MONTHS.join("|")})\\b`, "i");
  const m = s.match(re);
  if (m) {
    const month = MONTHS.indexOf(m[2]!.toLowerCase()), dd = Number(m[1]);
    let year = Number(today.slice(0, 4));
    if (iso(new Date(year, month, dd)) < today) year++;
    const d = new Date(year, month, dd);
    if (d.getDate() === dd) return [s.replace(re, " "), iso(d)];
  }
  return [s, null];
}
const kindOf = (s: string) =>
  /stud|ripass|compit/i.test(s) ? "studio" : /programm|codic|cod(are|ing)/i.test(s) ? "coding" : /palestra|corr(ere|sa)|allen/i.test(s) ? "fitness" : "altro";

export function parse(text: string, today: string): Draft[] {
  // « e » divide solo davanti a un verbo: «italiano e latino» resta un'attività sola
  const parts = text.split(/[,;\n]|\.(?!\d)|\s+(?:poi|quindi)\s+|\s+e\s+(?=(?:poi\s+)?(?:devo\s+|voglio\s+)?\p{L}{2,}(?:are|ere|ire|rmi)(?!\p{L}))/iu);
  let day = today;
  const out: Draft[] = [];
  for (const raw of parts) {
    let [s, found] = takeDay(raw.trim(), today);
    if (found) day = found;
    let minutes: number | null, time: string;
    [s, minutes] = takeDuration(s);
    [s, time] = takeTime(s);
    s = s.replace(/^\s*(?:(?:e|poi|devo|voglio|vorrei|dovrei|ho da|bisogna|mi serve)\s+)+/i, "").replace(/\s+/g, " ").replace(/\s+(e|per|di)$/i, "").trim();
    if (s.length < 3) continue;
    out.push({ title: (s[0]!.toUpperCase() + s.slice(1)).slice(0, 160), day, time, minutes, kind: kindOf(s) });
  }
  return out;
}
