import type { Station, Warning } from "../types";
import { STATUS_LABEL } from "../types";
import { nearest, riskAt } from "../geo";
import { findPlace } from "./places";
import { intentOf, normalise } from "./normalise";

export interface TanyaReply {
  text: string;
  /** the question as the assistant understood it, shown back to the user */
  understood: string;
  sources: string[];
  mode: "ai" | "rules";
}

const fmtTime = (iso: string | null) => {
  if (!iso) return "masa tidak diketahui";
  const m = iso.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]} ${m[4]}:${m[5]}` : iso;
};

export function describeStation(s: Station): string {
  const trend = { rising: "sedang naik", falling: "sedang turun", steady: "tidak berubah", unknown: "" }[s.trend];
  const lvl = s.level === null ? "tiada bacaan" : `${s.level.toFixed(2)} m`;
  const danger = s.thresholds.danger !== null ? ` (paras bahaya ${s.thresholds.danger.toFixed(2)} m)` : "";
  return `${s.name}: ${lvl}${danger}, status ${STATUS_LABEL[s.status].ms.toLowerCase()}${trend ? `, ${trend}` : ""}. Bacaan ${fmtTime(s.updatedAt)}.`;
}

const SAFETY = {
  evacuate:
    "Kalau pihak berkuasa arahkan pindah, pindah segera. Matikan suis utama elektrik, bawa dokumen penting, ubat harian dan pengecas telefon. Jangan meredah air yang mengalir: air deras setinggi 15 cm boleh menjatuhkan orang dewasa, dan 60 cm boleh menghanyutkan kereta. Senarai pusat pemindahan aktif ada di Portal Bencana NADMA dan InfoBencana JKM.",
  prepare:
    "Sediakan beg kecemasan: kad pengenalan dan dokumen dalam plastik kedap air, ubat untuk 3 hari, air minuman, makanan kering, lampu suluh, pengecas telefon (power bank), pakaian 2 hari. Alihkan kenderaan dan barang berharga ke tempat tinggi. Simpan nombor 999 dan nombor ketua kampung.",
  after:
    "Selepas banjir: tunggu arahan selamat sebelum pulang. Jangan hidupkan elektrik sehingga diperiksa. Ambil gambar kerosakan sebelum membersihkan, untuk tuntutan bantuan atau insurans. Pakai but dan sarung tangan, buang makanan yang terkena air banjir, dan rebus air minuman. Bantuan banjir biasanya diuruskan melalui JKM dan pejabat daerah.",
};

/** Rule-based answer used when no AI key is configured. Grounded only in the data passed in. */
export function answerWithRules(message: string, stations: Station[], warnings: Warning[], source: "live" | "sample"): TanyaReply {
  const intent = intentOf(message);
  const understood = normalise(message);
  const place = findPlace(message, stations);
  const srcStations = source === "live" ? "JPS (Public InfoBanjir)" : "data contoh (bukan bacaan sebenar)";
  const sources: string[] = [];
  let text = "";

  if (intent === "emergency") {
    return {
      text: "Kalau nyawa dalam bahaya, telefon 999 sekarang. Naik ke tempat paling tinggi yang selamat, jangan meredah air, dan beritahu lokasi anda dengan jelas. Saya tidak boleh menghantar bantuan, tetapi 999 boleh.",
      understood,
      sources: [],
      mode: "rules",
    };
  }
  if (intent === "greeting") {
    text = "Salam. Saya boleh bantu semak paras sungai berdekatan, amaran cuaca, dan apa perlu dibuat sebelum, semasa dan selepas banjir. Cuba tanya: \"banjir dah sampai Pasir Mas ke?\"";
    return { text, understood, sources, mode: "rules" };
  }
  if (intent === "offtopic") {
    text = "Maaf, saya cuma boleh bantu soalan tentang banjir dan bencana: paras sungai, amaran, pemindahan dan persediaan. Cuba sebut nama tempat anda, contohnya \"air naik ke kat Kuala Krai?\"";
    return { text, understood, sources, mode: "rules" };
  }
  if (intent === "prepare" || intent === "after") {
    return { text: SAFETY[intent], understood, sources: ["Panduan keselamatan umum CrisisOS"], mode: "rules" };
  }

  if (intent === "warning") {
    const top = warnings.slice(0, 3);
    text = top.length
      ? `Amaran MET Malaysia yang aktif:\n${top.map((w) => `• ${w.titleMs || w.titleEn}: ${w.textMs || w.textEn}`).join("\n")}`
      : "Tiada amaran cuaca MET Malaysia yang aktif sekarang.";
    sources.push(source === "live" ? "MET Malaysia melalui data.gov.my" : "data contoh");
    if (place) {
      const r = riskAt(stations, place);
      if (r.driver) text += `\n\nUntuk ${place.name}: ${describeStation(r.driver)}`;
      sources.push(srcStations);
    }
    return { text, understood, sources, mode: "rules" };
  }

  // river / evacuate
  if (!place) {
    text = "Boleh beritahu nama tempat anda? Contohnya \"Kg. Lemal, Pasir Mas\" atau \"Kuala Krai\". Saya akan semak stesen sungai JPS yang paling dekat.";
    return { text, understood, sources, mode: "rules" };
  }
  const r = riskAt(stations, place);
  const near = nearest(stations, place, 3);
  const levelMs = { high: "TINGGI", medium: "SEDERHANA", low: "RENDAH", unknown: "TIDAK DIKETAHUI" }[r.level];
  text = `Risiko banjir di kawasan ${place.name}: ${levelMs}.\n${r.reasonMs}`;
  if (r.driver) text += `\n\n${describeStation(r.driver)}`;
  else if (near[0]) text += `\n\nStesen terdekat: ${describeStation(near[0])} (${near[0].km.toFixed(1)} km).`;
  if (r.level === "high") text += `\n\nSediakan diri untuk berpindah dan ikut arahan pihak berkuasa. ${SAFETY.evacuate.split(". ").slice(1, 3).join(". ")}.`;
  if (intent === "evacuate") text += `\n\n${SAFETY.evacuate}`;
  text += "\n\nIni anggaran berdasarkan stesen sungai terdekat, bukan amaran rasmi. Ikut arahan JPS, MET dan NADMA.";
  sources.push(srcStations);
  return { text, understood, sources, mode: "rules" };
}
