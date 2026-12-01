import type { Station } from "../types";
import { isLocated } from "../types";
import { clean } from "./normalise";

export interface Place {
  name: string;
  lat: number;
  lon: number;
  kind: "town" | "village" | "district" | "state";
  state: string;
}

/**
 * A small gazetteer of flood-prone towns and villages, plus aliases people actually type.
 * Phase 2 replaces this with the full OpenStreetMap place list for Malaysia.
 */
export const PLACES: (Place & { aliases?: string[] })[] = [
  { name: "Kota Bharu", lat: 6.125, lon: 102.238, kind: "town", state: "Kelantan", aliases: ["kb", "kota baru", "kotabharu"] },
  { name: "Pasir Mas", lat: 6.049, lon: 102.14, kind: "town", state: "Kelantan", aliases: ["pasirmas", "psr mas"] },
  { name: "Rantau Panjang", lat: 6.019, lon: 101.979, kind: "town", state: "Kelantan", aliases: ["rantau pjg"] },
  { name: "Tumpat", lat: 6.198, lon: 102.171, kind: "town", state: "Kelantan" },
  { name: "Tanah Merah", lat: 5.808, lon: 102.147, kind: "town", state: "Kelantan" },
  { name: "Kuala Krai", lat: 5.531, lon: 102.199, kind: "town", state: "Kelantan", aliases: ["k krai", "kualakrai"] },
  { name: "Machang", lat: 5.766, lon: 102.215, kind: "town", state: "Kelantan" },
  { name: "Pasir Puteh", lat: 5.833, lon: 102.401, kind: "town", state: "Kelantan" },
  { name: "Gua Musang", lat: 4.884, lon: 101.968, kind: "town", state: "Kelantan" },
  { name: "Kg. Lemal", lat: 6.041, lon: 102.139, kind: "village", state: "Kelantan", aliases: ["lemal", "kampung lemal"] },
  { name: "Kg. Chetok", lat: 5.996, lon: 102.106, kind: "village", state: "Kelantan", aliases: ["chetok", "kampung chetok"] },
  { name: "Jerteh", lat: 5.738, lon: 102.49, kind: "town", state: "Terengganu" },
  { name: "Kuala Terengganu", lat: 5.329, lon: 103.137, kind: "town", state: "Terengganu", aliases: ["kt", "k terengganu", "kuala tganu"] },
  { name: "Dungun", lat: 4.757, lon: 103.42, kind: "town", state: "Terengganu" },
  { name: "Kemaman", lat: 4.233, lon: 103.42, kind: "town", state: "Terengganu", aliases: ["chukai"] },
  { name: "Kuantan", lat: 3.808, lon: 103.326, kind: "town", state: "Pahang" },
  { name: "Temerloh", lat: 3.449, lon: 102.418, kind: "town", state: "Pahang" },
  { name: "Pekan", lat: 3.494, lon: 103.39, kind: "town", state: "Pahang" },
  { name: "Segamat", lat: 2.514, lon: 102.815, kind: "town", state: "Johor" },
  { name: "Kota Tinggi", lat: 1.738, lon: 103.899, kind: "town", state: "Johor" },
  { name: "Johor Bahru", lat: 1.4927, lon: 103.7414, kind: "town", state: "Johor", aliases: ["jb"] },
  { name: "Shah Alam", lat: 3.073, lon: 101.518, kind: "town", state: "Selangor" },
  { name: "Taman Sri Muda", lat: 3.02, lon: 101.537, kind: "village", state: "Selangor", aliases: ["sri muda"] },
  { name: "Klang", lat: 3.044, lon: 101.445, kind: "town", state: "Selangor" },
  { name: "Kuala Lumpur", lat: 3.139, lon: 101.687, kind: "town", state: "W.P. Kuala Lumpur", aliases: ["kl"] },
  { name: "Alor Setar", lat: 6.121, lon: 100.367, kind: "town", state: "Kedah", aliases: ["alor star"] },
  { name: "Pokok Sena", lat: 6.163, lon: 100.519, kind: "town", state: "Kedah", aliases: ["pkk sena"] },
  { name: "Kangar", lat: 6.441, lon: 100.198, kind: "town", state: "Perlis" },
  { name: "Ipoh", lat: 4.597, lon: 101.09, kind: "town", state: "Perak" },
  { name: "Teluk Intan", lat: 4.025, lon: 101.021, kind: "town", state: "Perak" },
  { name: "Seri Manjung", lat: 4.207, lon: 100.66, kind: "town", state: "Perak", aliases: ["manjung", "sri manjung"] },
  { name: "Lumut", lat: 4.232, lon: 100.629, kind: "town", state: "Perak" },
  { name: "Kuching", lat: 1.553, lon: 110.359, kind: "town", state: "Sarawak" },
  { name: "Kapit", lat: 2.017, lon: 112.933, kind: "town", state: "Sarawak" },
  { name: "Beaufort", lat: 5.346, lon: 115.746, kind: "town", state: "Sabah" },
  { name: "Kota Kinabalu", lat: 5.98, lon: 116.073, kind: "town", state: "Sabah", aliases: ["kk sabah"] },
];

/** Find the best-matching place name inside free text. Longest match wins. */
export function findPlace(text: string, stations: Station[] = []): Place | null {
  const t = ` ${clean(text).replace(/\bkg\b|\bkpg\b|\bkampung\b/g, "kg.")} `;
  let best: { p: Place; len: number } | null = null;
  const consider = (p: Place, label: string) => {
    const l = clean(label).replace(/\bkampung\b/g, "kg.");
    if (l.length < 2) return;
    const needle = ` ${l} `;
    const bare = ` ${l.replace(/^kg\.\s*/, "")} `;
    if ((t.includes(needle) || (bare.trim().length > 3 && t.includes(bare))) && (!best || l.length > best.len)) best = { p, len: l.length };
  };
  for (const p of PLACES) {
    consider(p, p.name);
    for (const a of p.aliases ?? []) consider(p, a);
  }
  // River names: "sg golok", "sungai golok" → the most severe gauge on that river.
  if (!best) {
    const m = t.match(/ (?:sg\.?|sungai|sunga) ([a-z]+)/);
    if (m) {
      const river = m[1];
      const onRiver = stations.filter(isLocated).filter((s) => clean(s.name).replace(/^sg\.?\s*|^sungai\s*/, "").startsWith(river));
      const order = { danger: 4, warning: 3, alert: 2, normal: 1, unknown: 0 } as const;
      const top = onRiver.sort((a, b) => order[b.status] - order[a.status])[0];
      if (top) return { name: top.name, lat: top.lat, lon: top.lon, kind: "town", state: top.state };
    }
  }
  // Fall back to station districts, e.g. "Besut" or "Segamat".
  if (!best) {
    for (const s of stations.filter(isLocated)) {
      if (s.district) consider({ name: s.district, lat: s.lat, lon: s.lon, kind: "district", state: s.state }, s.district);
    }
  }
  return best ? (best as { p: Place }).p : null;
}
