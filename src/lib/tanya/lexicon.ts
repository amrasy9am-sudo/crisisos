/**
 * Dialect and short-form lexicon: informal Malay → standard Malay.
 * Kelantan/Terengganu (KT), northern (N: Kedah, Perlis, Penang, north Perak), and chat short forms (SMS).
 * Used two ways: to normalise text for the rule-based fallback, and as hints for the language model.
 * Add words here; tests in tests/tanya.test.ts check that common phrases still resolve.
 */
export const LEXICON: Record<string, string> = {
  // flood and water
  bah: "banjir", ayer: "air", aiyaq: "air", bahayo: "bahaya", bahye: "bahaya", "bah besar": "banjir besar", ayaq: "air", ayeq: "air", aye: "air", ae: "air", aie: "air",
  naek: "naik", naik: "naik", tenggelang: "tenggelam", dalang: "dalam",
  // people and places
  kawe: "saya", ambo: "saya", kito: "kita", demo: "awak", mu: "awak", hang: "awak", aku: "saya", sy: "saya", sye: "saya",
  depa: "mereka", dio: "dia", mok: "mak", mek: "mak", ayoh: "ayah",
  ghumoh: "rumah", rumoh: "rumah", umoh: "rumah", ghumah: "rumah", rmh: "rumah", umah: "rumah",
  kapung: "kampung", kg: "kampung", kpg: "kampung",
  dok: "tinggal", duk: "tinggal", dudok: "tinggal",
  // questions
  gapo: "apa", apo: "apa", pe: "apa", apa: "apa", mano: "mana", mn: "mana", mane: "mana",
  bilo: "bila", bile: "bila", guano: "bagaimana", "lagu mano": "bagaimana", mcm: "macam", mcmana: "macam mana", camne: "macam mana", cmne: "macam mana",
  ko: "ke", ka: "ke", kah: "ke", dop: "tidak", tok: "tidak", takdok: "tiada", takdak: "tiada", xde: "tiada", xda: "tiada", tade: "tiada",
  x: "tidak", tk: "tidak", tak: "tidak", "tok leh": "tidak boleh", "x leh": "tidak boleh", "tak leh": "tidak boleh", leh: "boleh", buleh: "boleh", bleh: "boleh",
  doh: "sudah", dah: "sudah", sdh: "sudah", sapa: "sampai", sapo: "sampai", smpai: "sampai", sampai: "sampai",
  skrg: "sekarang", skang: "sekarang", ni: "ini", nih: "ini", tu: "itu", tuh: "itu",
  // misc
  jale: "jalan", jalang: "jalan", jauh: "jauh", tolong: "tolong", tlg: "tolong", pls: "tolong",
  bgtau: "beritahu", bagitau: "beritahu", btau: "beritahu", tq: "terima kasih", tqvm: "terima kasih",
  pindoh: "pindah", pinda: "pindah", lari: "pindah", gi: "pergi", gak: "juga", jgk: "juga",
  ujan: "hujan", ujang: "hujan", hujang: "hujan", lebat: "lebat",
  sungai: "sungai", sg: "sungai", sunga: "sungai",
};

/** Words that signal an emergency. The assistant must always give 999 when it sees these. */
export const EMERGENCY_WORDS = [
  "tolong saya", "tolong kami", "minta tolong", "help me", "need help", "perlukan bantuan", "sos", "lemas", "terperangkap", "trapped", "hanyut", "cedera", "injured", "sakit teruk",
  "tak boleh keluar", "tidak boleh keluar", "air dah masuk", "air sudah masuk", "atas bumbung", "naik bumbung",
];
