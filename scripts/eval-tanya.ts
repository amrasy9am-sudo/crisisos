/**
 * Offline evaluation of Tanya CrisisOS's understanding layer (no API key needed).
 * Checks intent and place for every question in data/tanya-eval.json and prints a score per dialect.
 * Run: npm run eval:tanya
 */
import cases from "../data/tanya-eval.json";
import sample from "../data/sample-flood-warning.json";
import { intentOf } from "../src/lib/tanya/normalise";
import { findPlace } from "../src/lib/tanya/places";
import { parseStation } from "../src/lib/parse";
import type { Station } from "../src/lib/types";

type Case = { q: string; dialect: string; intent: string; place?: string };
const stations = (sample as Record<string, unknown>[]).map(parseStation).filter(Boolean) as Station[];
const by: Record<string, { pass: number; total: number }> = {};
const fails: string[] = [];

for (const c of cases as Case[]) {
  const intent = intentOf(c.q);
  const place = c.place ? findPlace(c.q, stations)?.name : undefined;
  const ok = intent === c.intent && (!c.place || (c.place === "*" ? Boolean(place) : place === c.place));
  by[c.dialect] ??= { pass: 0, total: 0 };
  by[c.dialect].total++;
  if (ok) by[c.dialect].pass++;
  else fails.push(`  ✗ "${c.q}"  expected ${c.intent}${c.place ? `/${c.place}` : ""}, got ${intent}${c.place ? `/${place ?? "none"}` : ""}`);
}
const total = Object.values(by).reduce((a, b) => ({ pass: a.pass + b.pass, total: a.total + b.total }), { pass: 0, total: 0 });
console.log("Tanya CrisisOS understanding eval\n");
for (const [d, r] of Object.entries(by)) console.log(`${d.padEnd(12)} ${r.pass}/${r.total}  ${Math.round((r.pass / r.total) * 100)}%`);
console.log(`${"overall".padEnd(12)} ${total.pass}/${total.total}  ${Math.round((total.pass / total.total) * 100)}%`);
if (fails.length) console.log(`\nFailures:\n${fails.join("\n")}`);
process.exit(total.pass / total.total >= 0.85 ? 0 : 1);
