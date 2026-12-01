"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { select } from "d3-selection";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import type { Station } from "@/lib/types";

const COLORS: Record<Station["status"], string> = {
  danger: "var(--d)", warning: "var(--w)", alert: "var(--a)", normal: "var(--n)", unknown: "#5c6a67",
};

type Region = "peninsula" | "borneo" | "all" | "focus";
const EXTENTS: Record<Exclude<Region, "focus">, [[number, number], [number, number]]> = {
  peninsula: [[99.6, 1.2], [104.6, 6.8]],
  borneo: [[109.5, 0.8], [119.4, 7.4]],
  all: [[99.4, 0.6], [119.4, 7.4]],
};

const TOWNS: [string, number, number][] = [
  ["Kota Bharu", 102.24, 6.13], ["Kuala Terengganu", 103.13, 5.33], ["Kuantan", 103.33, 3.81], ["Kuala Lumpur", 101.69, 3.14],
  ["Johor Bahru", 103.76, 1.49], ["Alor Setar", 100.37, 6.12], ["Ipoh", 101.09, 4.6], ["Kuching", 110.36, 1.55], ["Kota Kinabalu", 116.07, 5.98],
];

interface Props {
  stations: Station[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  height?: number;
  initialRegion?: Region;
  marker?: { lat: number; lon: number; label?: string } | null;
}

export function MalaysiaMap({ stations, selectedId, onSelect, height = 560, initialRegion = "peninsula", marker }: Props) {
  const [geo, setGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const [region, setRegion] = useState<Region>(marker ? "focus" : initialRegion);
  useEffect(() => { if (marker) setRegion("focus"); }, [marker?.lat, marker?.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  const [size, setSize] = useState({ w: 800, h: height });
  const [k, setK] = useState(1);
  const wrap = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  useEffect(() => {
    fetch("/geo/region.json").then((r) => r.json()).then(setGeo).catch(() => setGeo(null));
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(320, e.contentRect.width), h: height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  const projection = useMemo(() => {
    const [[x0, y0], [x1, y1]] =
      region === "focus" && marker
        ? [[marker.lon - 0.35, marker.lat - 0.28], [marker.lon + 0.35, marker.lat + 0.28]]
        : EXTENTS[region === "focus" ? initialRegion === "focus" ? "peninsula" : initialRegion : region];
    return geoMercator().fitExtent(
      [[24, 24], [size.w - 24, size.h - 24]],
      { type: "Feature", properties: {}, geometry: { type: "MultiPoint", coordinates: [[x0, y0], [x1, y1]] } } as GeoPermissibleObjects,
    );
  }, [region, size, marker, initialRegion]);
  const path = useMemo(() => geoPath(projection), [projection]);

  useEffect(() => {
    if (!svgRef.current || !gRef.current) return;
    const svg = select(svgRef.current);
    const g = select(gRef.current);
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 12])
      .on("zoom", (ev) => {
        g.attr("transform", ev.transform.toString());
        setK(ev.transform.k);
      });
    zoomRef.current = z;
    svg.call(z).call(z.transform, zoomIdentity);
    return () => {
      svg.on(".zoom", null);
    };
  }, [projection]);

  const sorted = useMemo(() => [...stations].sort((a, b) => order(a) - order(b)), [stations]);
  const my = geo?.features.find((f) => String(f.id) === "458");
  const others = geo?.features.filter((f) => String(f.id) !== "458") ?? [];

  return (
    <div ref={wrap} style={{ position: "relative", height, background: "#0a1215", overflow: "hidden" }}>
      <svg ref={svgRef} width={size.w} height={size.h} role="img" aria-label="Map of Malaysia with JPS river gauges coloured by status" style={{ display: "block", cursor: "grab" }}>
        <g ref={gRef}>
          {others.map((f, i) => (
            <path key={i} d={path(f) ?? undefined} fill="#121a1b" stroke="#2a3634" strokeWidth={0.6 / k} />
          ))}
          {my && (
            <>
              <path d={path(my) ?? undefined} fill="none" stroke="rgba(74,156,196,.10)" strokeWidth={14 / k} />
              <path d={path(my) ?? undefined} fill="#1b2624" stroke="#5c6e6a" strokeWidth={0.9 / k} />
            </>
          )}
          {TOWNS.map(([n, lon, lat]) => {
            const p = projection([lon, lat]);
            if (!p) return null;
            return (
              <g key={n} transform={`translate(${p[0]},${p[1]})`} pointerEvents="none">
                <circle r={2 / k} fill="#e3e8e4" />
                <text x={6 / k} y={4 / k} fontSize={12 / k} fill="#a3afab" stroke="#0e1416" strokeWidth={3 / k} paintOrder="stroke">{n}</text>
              </g>
            );
          })}
          {sorted.map((s) => {
            if (s.lat === null || s.lon === null) return null;
            const p = projection([s.lon, s.lat]);
            if (!p) return null;
            const r = (s.status === "danger" ? 5.5 : s.status === "warning" ? 4.8 : 3.8) / Math.sqrt(k);
            const sel = s.id === selectedId;
            return (
              <g key={s.id} transform={`translate(${p[0]},${p[1]})`} onClick={() => onSelect?.(s.id)} style={{ cursor: onSelect ? "pointer" : "default" }}>
                <title>{`${s.name} · ${s.level?.toFixed(2) ?? "-"} m · ${s.status}`}</title>
                <rect x={-r} y={-r} width={r * 2} height={r * 2} fill={COLORS[s.status]} stroke="#0a1215" strokeWidth={1.2 / k} />
                {sel && <rect x={-r - 5 / k} y={-r - 5 / k} width={r * 2 + 10 / k} height={r * 2 + 10 / k} fill="none" stroke="#e3e8e4" strokeWidth={1.5 / k} />}
              </g>
            );
          })}
          {marker && (() => {
            const p = projection([marker.lon, marker.lat]);
            if (!p) return null;
            return (
              <g transform={`translate(${p[0]},${p[1]})`} pointerEvents="none">
                <circle r={14 / k} fill="rgba(159,211,230,.18)" />
                <circle r={6 / k} fill="#9fd3e6" stroke="#0e1416" strokeWidth={2 / k} />
                {marker.label && <text x={10 / k} y={-8 / k} fontSize={13 / k} fontWeight={600} fill="#e3e8e4" stroke="#0e1416" strokeWidth={3 / k} paintOrder="stroke">{marker.label}</text>}
              </g>
            );
          })()}
        </g>
      </svg>
      <div style={{ position: "absolute", left: 12, top: 12, display: "flex", border: "1px solid var(--rule2)", borderRadius: 3, overflow: "hidden", background: "rgba(20,28,31,.95)" }}>
        {([...(marker ? ["focus"] : []), "peninsula", "borneo", "all"] as Region[]).map((r) => (
          <button key={r} onClick={() => setRegion(r)} aria-pressed={region === r}
            style={{ border: 0, padding: "6px 12px", fontSize: 13, background: region === r ? "var(--deck3)" : "transparent", color: region === r ? "var(--ink)" : "var(--ink3)", cursor: "pointer" }}>
            {{ focus: "Kawasan ini", peninsula: "Semenanjung", borneo: "Sabah & Sarawak", all: "Semua" }[r]}
          </button>
        ))}
      </div>
      <div style={{ position: "absolute", right: 12, bottom: 12, background: "rgba(20,28,31,.95)", border: "1px solid var(--rule2)", borderRadius: 3, padding: "8px 10px", fontSize: 12.5, color: "var(--ink2)", display: "grid", gap: 4 }}>
        {(["danger", "warning", "alert", "normal"] as const).map((s) => (
          <span key={s} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <i style={{ width: 9, height: 9, background: COLORS[s], display: "inline-block" }} />
            {{ danger: "Bahaya", warning: "Amaran", alert: "Waspada", normal: "Normal" }[s]}
          </span>
        ))}
        <span className="faint" style={{ marginTop: 2 }}>Seret dan zum untuk teroka</span>
      </div>
      <div style={{ position: "absolute", left: 12, bottom: 10, fontSize: 11, color: "var(--ink3)" }}>Garis pantai: Natural Earth</div>
    </div>
  );
}

function order(s: Station) {
  return { unknown: 0, normal: 1, alert: 2, warning: 3, danger: 4 }[s.status];
}
