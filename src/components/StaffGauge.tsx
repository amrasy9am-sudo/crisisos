import type { Station } from "@/lib/types";

/** A JPS-style staff gauge: coloured threshold bands, a scale board and the current water line. */
export function StaffGauge({ station, height = 190 }: { station: Station; height?: number }) {
  const t = station.thresholds;
  const known = [t.normal, t.alert, t.warning, t.danger, station.level].filter((v): v is number => v !== null);
  if (known.length < 2) {
    return <div className="faint" style={{ fontSize: 13 }}>Paras ambang tidak tersedia untuk stesen ini.</div>;
  }
  const lo = Math.min(...known);
  const hi = Math.max(...known);
  const pad = Math.max(0.3, (hi - lo) * 0.18);
  const min = lo - pad;
  const max = hi + pad;
  const y = (v: number) => 4 + ((max - v) / (max - min)) * (height - 8);
  const bands: [number, number, string][] = [];
  const a = t.alert ?? min, w = t.warning ?? a, d = t.danger ?? w;
  bands.push([min, a, "var(--n)"], [a, w, "var(--a)"], [w, d, "var(--w)"], [d, max, "var(--d)"]);
  const step = niceStep(max - min);
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(Number(v.toFixed(3)));
  return (
    <svg width={74} height={height} role="img" aria-label={`Water level ${station.level ?? "unknown"} metres on a staff gauge`}>
      {bands.map(([b0, b1, c], i) => b1 > b0 && <rect key={i} x={2} y={y(b1)} width={10} height={y(b0) - y(b1)} fill={c} />)}
      <rect x={14} y={4} width={22} height={height - 8} fill="#e3e8e4" />
      {ticks.map((v) => (
        <g key={v}>
          <rect x={14} y={y(v) - 0.7} width={22} height={1.4} fill="#0e1416" />
          <text x={40} y={y(v) + 4} fontSize={11} fill="#a3afab" fontFamily="var(--num)">{v.toFixed(step < 1 ? 1 : 0)}</text>
        </g>
      ))}
      {station.level !== null && (
        <>
          <rect x={0} y={y(station.level)} width={74} height={height - 4 - y(station.level)} fill="#4a9cc4" fillOpacity={0.35} />
          <line x1={0} x2={74} y1={y(station.level)} y2={y(station.level)} stroke="#9fd3e6" strokeWidth={2} />
        </>
      )}
    </svg>
  );
}

function niceStep(range: number) {
  const raw = range / 5;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}
