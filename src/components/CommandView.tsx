"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Station, Warning } from "@/lib/types";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/types";
import { MalaysiaMap } from "./MalaysiaMap";
import { StaffGauge } from "./StaffGauge";
import { aboveDanger, fmtChange, fmtLevel, fmtWhen, TREND_MS } from "@/lib/format";

type Filter = "attention" | "all";

export function CommandView({ stations, warnings }: { stations: Station[]; warnings: Warning[] }) {
  const ranked = useMemo(
    () =>
      [...stations].sort(
        (a, b) => STATUS_ORDER[b.status] - STATUS_ORDER[a.status] || (aboveDanger(b) ?? -99) - (aboveDanger(a) ?? -99),
      ),
    [stations],
  );
  const [selected, setSelected] = useState<string | null>(ranked[0]?.id ?? null);
  const [filter, setFilter] = useState<Filter>("attention");
  const [q, setQ] = useState("");
  const sel = stations.find((s) => s.id === selected) ?? null;
  const counts = useMemo(() => {
    const c = { danger: 0, warning: 0, alert: 0, normal: 0, unknown: 0 };
    stations.forEach((s) => c[s.status]++);
    return c;
  }, [stations]);
  const unmapped = useMemo(() => stations.filter((s) => s.lat === null || s.lon === null).length, [stations]);
  const query = q.trim().toLowerCase();
  // A search looks through every station, whatever the filter, so "manjung" never hides behind "Waspada ke atas".
  const rows = ranked
    .filter((s) => (query || filter === "all" ? true : s.status === "danger" || s.status === "warning" || s.status === "alert"))
    .filter((s) => !query || `${s.name} ${s.district} ${s.state} ${s.basin}`.toLowerCase().includes(query))
    .slice(0, 200);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 380px", gap: 1, background: "var(--rule)", flex: 1, minHeight: 0 }} className="cmd-grid">
      <div style={{ display: "grid", gridTemplateRows: "auto auto minmax(260px,1fr)", gap: 1, minWidth: 0 }}>
        <div className="pn" style={{ flexDirection: "row" }}>
          {(["danger", "warning", "alert", "normal"] as const).map((s) => (
            <div key={s} style={{ flex: 1, padding: "12px 16px", borderRight: "1px solid var(--rule)" }}>
              <div className="k" style={{ color: s === "normal" ? "var(--ink)" : `var(--${s[0]})` }}>{counts[s]}</div>
              <div className="kl">stesen {STATUS_LABEL[s].ms.toLowerCase()}</div>
            </div>
          ))}
          <div style={{ flex: 1, padding: "12px 16px" }}>
            <div className="k">{warnings.length}</div>
            <div className="kl">amaran MET aktif</div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 1, minWidth: 0 }}>
          <MalaysiaMap stations={stations} selectedId={selected} onSelect={setSelected} height={520} />
          {unmapped > 0 && (
            <div className="pn" style={{ padding: "8px 14px", fontSize: 13 }}>
              <span className="faint">{unmapped} stesen tiada koordinat yang boleh dipadankan, jadi ia hanya muncul dalam jadual di bawah, bukan di peta.</span>
            </div>
          )}
        </div>
        <div className="pn">
          <div className="ph">
            <h2>Stesen sungai JPS</h2>
            <div style={{ display: "flex", border: "1px solid var(--rule2)", borderRadius: 3, overflow: "hidden", marginLeft: 8 }}>
              {(["attention", "all"] as Filter[]).map((f) => (
                <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                  style={{ border: 0, padding: "4px 10px", fontSize: 13, background: filter === f ? "var(--deck3)" : "transparent", color: filter === f ? "var(--ink)" : "var(--ink3)", cursor: "pointer" }}>
                  {f === "attention" ? "Waspada ke atas" : `Semua (${stations.length})`}
                </button>
              ))}
            </div>
            <input className="input" style={{ height: 30, width: 240, marginLeft: "auto" }} placeholder="Cari sungai, daerah, negeri" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search gauges" />
          </div>
          <div style={{ overflow: "auto", maxHeight: 420 }}>
            <table className="tb">
              <thead>
                <tr><th>Stesen</th><th>Daerah</th><th>Negeri</th><th className="r">Paras (m)</th><th className="r">Perubahan</th><th className="r">Bahaya (m)</th><th>Status</th><th>Bacaan</th></tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className={`row ${s.id === selected ? "sel" : ""}`} onClick={() => setSelected(s.id)}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td className="dim">{s.district}</td>
                    <td className="dim">{s.state}</td>
                    <td className="r num" style={{ fontSize: 16, fontWeight: 600 }}>{fmtLevel(s.level)}</td>
                    <td className="r" style={{ color: (s.change ?? 0) > 0 ? "var(--d)" : "var(--ink2)" }}>{fmtChange(s.change)}</td>
                    <td className="r dim">{fmtLevel(s.thresholds.danger)}</td>
                    <td><span className={`st ${s.status}`}>{STATUS_LABEL[s.status].ms}</span></td>
                    <td className="faint">{fmtWhen(s.updatedAt)}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={8} className="faint" style={{ padding: 20 }}>
                    {query ? (
                      <>
                        Tiada stesen sungai JPS yang nama, daerah atau lembangannya mengandungi &quot;{q.trim()}&quot;.{" "}
                        <Link href={`/check?q=${encodeURIComponent(q.trim())}`}>Semak risiko banjir untuk {q.trim()}</Link> berdasarkan stesen terdekat.
                      </>
                    ) : (
                      <>Tiada stesen pada paras waspada atau lebih tinggi sekarang. Pilih &quot;Semua&quot; untuk lihat semua stesen.</>
                    )}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <aside style={{ display: "grid", gridTemplateRows: "auto 1fr", gap: 1, minHeight: 0 }}>
        <div className="pn">
          {sel ? (
            <>
              <div className="ph"><h2>{sel.name}</h2></div>
              <div style={{ padding: 14, display: "grid", gridTemplateColumns: "74px 1fr", gap: 14 }}>
                <StaffGauge station={sel} />
                <div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
                    <span className="k" style={{ fontSize: 44, color: sel.status === "normal" || sel.status === "unknown" ? "var(--ink)" : `var(--${sel.status[0]})` }}>{fmtLevel(sel.level)}</span>
                    <span className="dim">m</span>
                  </div>
                  <div style={{ margin: "4px 0 10px" }}><span className={`st ${sel.status}`}>{STATUS_LABEL[sel.status].ms}</span>{sel.trend !== "unknown" && <span className="dim" style={{ fontSize: 13 }}>, {TREND_MS[sel.trend]}</span>}</div>
                  <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px", fontSize: 13.5 }}>
                    <dt className="faint">Waspada</dt><dd style={{ textAlign: "right" }}>{fmtLevel(sel.thresholds.alert)} m</dd>
                    <dt className="faint">Amaran</dt><dd style={{ textAlign: "right" }}>{fmtLevel(sel.thresholds.warning)} m</dd>
                    <dt className="faint">Bahaya</dt><dd style={{ textAlign: "right" }}>{fmtLevel(sel.thresholds.danger)} m</dd>
                    {sel.rain1h !== null && <><dt className="faint">Hujan 1 jam</dt><dd style={{ textAlign: "right" }}>{sel.rain1h} mm</dd></>}
                    {sel.rainToday !== null && <><dt className="faint">Hujan hari ini</dt><dd style={{ textAlign: "right" }}>{sel.rainToday} mm</dd></>}
                    <dt className="faint">Bacaan</dt><dd style={{ textAlign: "right" }}>{fmtWhen(sel.updatedAt)}</dd>
                  </dl>
                </div>
              </div>
              <div style={{ padding: "0 14px 14px", display: "flex", gap: 8 }}>
                <Link className="btn pri" href={`/stations/${encodeURIComponent(sel.id)}`}>Buka stesen</Link>
                <Link className="btn" href={`/tanya?q=${encodeURIComponent(`Macam mana keadaan ${sel.name}?`)}`}>Tanya pasal stesen ini</Link>
              </div>
            </>
          ) : (
            <div style={{ padding: 16 }} className="faint">Pilih stesen pada peta atau jadual.</div>
          )}
        </div>
        <div className="pn" style={{ overflow: "auto" }}>
          <div className="ph"><h2>Amaran MET Malaysia</h2><span className="r">{warnings.length} aktif</span></div>
          {warnings.length === 0 && <div style={{ padding: 14 }} className="faint">Tiada amaran cuaca aktif.</div>}
          {warnings.map((w) => (
            <div key={w.id} style={{ padding: "10px 14px", borderBottom: "1px solid var(--rule)", display: "grid", gridTemplateColumns: "4px 1fr", gap: 10 }}>
              <i style={{ background: w.severity === "danger" ? "var(--d)" : w.severity === "severe" ? "var(--w)" : "var(--a)", borderRadius: 1 }} />
              <div>
                <div style={{ fontWeight: 600 }}>{w.titleMs || w.titleEn}</div>
                <div className="dim" style={{ fontSize: 13.5, marginTop: 2 }}>{w.textMs || w.textEn || w.headingMs}</div>
                <div className="faint" style={{ fontSize: 12, marginTop: 4 }}>Dikeluarkan {fmtWhen(w.issued)}{w.validTo ? `, sah hingga ${fmtWhen(w.validTo)}` : ""}</div>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
