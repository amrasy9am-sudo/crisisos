"use client";
import { useMemo, useRef, useState } from "react";
import { scaleLinear, scaleTime } from "d3-scale";
import { line } from "d3-shape";
import type { Station } from "@/lib/types";

export interface HydroPoint { t: string; level: number | null }

const MON = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"];
/** Malaysia time label, whatever the viewer's time zone */
function myt(d: Date, withDay = false) {
  const m = new Date(d.getTime() + 8 * 3_600_000);
  const hh = String(m.getUTCHours()).padStart(2, "0");
  const mm = String(m.getUTCMinutes()).padStart(2, "0");
  return withDay ? `${m.getUTCDate()} ${MON[m.getUTCMonth()]}, ${hh}:${mm}` : `${hh}:${mm}`;
}

const LINES = [
  { k: "danger", label: "Bahaya", color: "var(--d)" },
  { k: "warning", label: "Amaran", color: "var(--w)" },
  { k: "alert", label: "Waspada", color: "var(--a)" },
] as const;

/**
 * River level over time with the JPS threshold lines. One y-axis, metres.
 * Hover (or touch) shows the reading under the pointer.
 */
export function Hydrograph({ points, thresholds, hours, height = 300, width = 720 }: { points: HydroPoint[]; thresholds: Station["thresholds"]; hours: number; height?: number; width?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = width;
  const H = height;
  const m = { t: 14, r: 64, b: 26, l: 44 };
  const data = useMemo(() => points.filter((p) => p.level !== null).map((p) => ({ t: new Date(p.t), v: p.level as number })), [points]);

  if (data.length < 2) {
    return (
      <div className="note" style={{ margin: 14 }}>
        Graf akan muncul selepas CrisisOS mengumpul beberapa bacaan untuk stesen ini. Bacaan disimpan setiap 15 minit.
      </div>
    );
  }

  const end = data[data.length - 1].t.getTime();
  const x = scaleTime().domain([new Date(end - hours * 3_600_000), new Date(end)]).range([m.l, W - m.r]);
  const vals = data.map((d) => d.v);
  const refVals = [thresholds.alert, thresholds.danger].filter((v): v is number => v !== null);
  let lo = Math.min(...vals, ...refVals);
  let hi = Math.max(...vals, ...refVals);
  const pad = (hi - lo || 1) * 0.08;
  lo -= pad;
  hi += pad;
  const y = scaleLinear().domain([lo, hi]).range([H - m.b, m.t]).nice();
  const path = line<{ t: Date; v: number }>()
    .defined((d, i) => i === 0 || d.t.getTime() - data[i - 1].t.getTime() < 2 * 3_600_000)
    .x((d) => x(d.t))
    .y((d) => y(d.v))(data) ?? "";
  const ticks = x.ticks(W < 500 ? 4 : 6);
  const yt = y.ticks(5);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const t = x.invert(px).getTime();
    let best = 0;
    for (let i = 1; i < data.length; i++) if (Math.abs(data[i].t.getTime() - t) < Math.abs(data[best].t.getTime() - t)) best = i;
    setHover(best);
  };
  const h = hover !== null ? data[hover] : null;

  return (
    <figure style={{ margin: 0, padding: "8px 8px 4px" }}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width="100%" role="img" style={{ display: "block", touchAction: "pan-y" }}
        aria-label={`Paras air ${hours} jam: ${Math.min(...vals).toFixed(2)} hingga ${Math.max(...vals).toFixed(2)} m, terkini ${vals[vals.length - 1].toFixed(2)} m`}
        onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
        {yt.map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--rule)" strokeWidth={1} />
            <text x={m.l - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--ink3)">{v.toFixed(1)}</text>
          </g>
        ))}
        {ticks.map((t) => (
          <text key={t.getTime()} x={x(t)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--ink3)">{myt(t)}</text>
        ))}
        {LINES.map(({ k, label, color }) => {
          const v = thresholds[k];
          if (v === null || v < y.domain()[0] || v > y.domain()[1]) return null;
          return (
            <g key={k}>
              <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke={color} strokeWidth={1.2} strokeDasharray="5 4" />
              <text x={W - m.r + 6} y={y(v) + 4} fontSize={11} fill="var(--ink2)">{label} {v.toFixed(2)}</text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke="var(--shoal)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(data[data.length - 1].t)} cy={y(vals[vals.length - 1])} r={3.5} fill="var(--shoal)" stroke="var(--deck)" strokeWidth={2} />
        {h && (
          <g pointerEvents="none">
            <line x1={x(h.t)} x2={x(h.t)} y1={m.t} y2={H - m.b} stroke="var(--ink3)" strokeWidth={1} />
            <circle cx={x(h.t)} cy={y(h.v)} r={4} fill="var(--shoal)" stroke="var(--deck)" strokeWidth={2} />
            <g transform={`translate(${Math.min(x(h.t) + 8, W - m.r - 130)},${m.t + 4})`}>
              <rect width={124} height={40} rx={3} fill="var(--deck3)" stroke="var(--rule2)" />
              <text x={8} y={16} fontSize={11} fill="var(--ink3)">{myt(h.t, true)}</text>
              <text x={8} y={33} fontSize={14} fontWeight={600} fill="var(--ink)">{h.v.toFixed(2)} m</text>
            </g>
          </g>
        )}
      </svg>
      <figcaption className="faint" style={{ fontSize: 12, padding: "2px 6px" }}>
        Paras air (m), waktu Malaysia. Garis putus-putus ialah paras ambang JPS.
      </figcaption>
    </figure>
  );
}
