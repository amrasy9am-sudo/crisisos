import { LEXICON, EMERGENCY_WORDS } from "./lexicon";

/** Lower-case, strip punctuation, collapse repeated letters ("tolonggg" → "tolong"). */
export function clean(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/(\p{L})\1{2,}/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** Replace dialect and short-form words with standard Malay, word by word (two-word phrases first). */
export function normalise(text: string): string {
  const words = clean(text).split(" ");
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const two = `${words[i]} ${words[i + 1] ?? ""}`.trim();
    if (LEXICON[two]) {
      out.push(LEXICON[two]);
      i++;
      continue;
    }
    out.push(LEXICON[words[i]] ?? words[i]);
  }
  return out.join(" ");
}

export function isEmergency(text: string): boolean {
  const variants = [` ${clean(text)} `, ` ${normalise(text)} `];
  return EMERGENCY_WORDS.some((w) => variants.some((v) => v.includes(` ${w} `)));
}

export type Intent = "river" | "warning" | "evacuate" | "prepare" | "after" | "emergency" | "greeting" | "offtopic";

/** Very small intent classifier for the no-API-key fallback. Order matters: emergencies first. */
export function intentOf(text: string): Intent {
  if (isEmergency(text)) return "emergency";
  const t = normalise(text);
  const has = (...w: string[]) => w.some((x) => t.includes(x));
  if (has("selepas banjir", "lepas banjir", "bersih", "cuci rumah", "tuntut", "bantuan wang", "after the flood", "clean")) return "after";
  if (has("pindah", "pusat pemindahan", "pps", "evacuat", "shelter", "lari mana", "pergi mana")) return "evacuate";
  if (has("sedia", "bawa apa", "beg kecemasan", "prepare", "barang", "bekalan")) return "prepare";
  if (has("amaran", "warning", "hujan", "ribut", "cuaca", "weather", "met")) return "warning";
  if (has("banjir", "air ", "air", "sungai", "paras", "level", "flood", "river", "tenggelam", "selamat", "keadaan", "macam mana", "bahaya")) return "river";
  if (/^(hai|hi|helo|hello|salam|assalamualaikum|selamat)\b/.test(t)) return "greeting";
  return "offtopic";
}
