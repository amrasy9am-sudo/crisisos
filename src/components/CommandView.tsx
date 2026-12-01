"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Station, Warning } from "@/lib/types";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/types";
import { MalaysiaMap } from "./MalaysiaMap";
import { StaffGauge } from "./StaffGauge";
import { aboveDanger, fmtLevel, fmtWhen, TREND_MS } from "@/lib/format";
import type { Insights } from "@/lib/insights";
import { Sparkline } from "./Sparkline";
import { Hydrograph, type HydroPoint } from "./Hydrograph";

const STATUS_COLOR = { danger: "var(--d)", warning: "var(--w)", alert: "var(--a)", normal: "var(--n)", unknown: "var(--ink3)" } as const;

function fmtRate(r: number | undefined) {
  if (r === undefined) return "-";
  const cm = r * 100;
  if (Math.abs(cm) < 0.5) return "0";
  return `${cm > 0 ? "+" : "−"}${Math.abs(cm).toFixed(cm >= 10 || cm <= -10 ? 0 : 1)}`;
}

function fmtHours(h: number) {
  if (h < 1) return `~${Math.max(5, Math.round((h * 60) / 5) * 5)} min`;
  return `~${h < 10 ? h.toFixed(1) : Math.round(h)} j`;
}

function mytTime(iso: string) {
  const d = new Date(Date.parse(iso) + 8 * 3_600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

type Filter = "attention" | "all";

export function CommandView({ stations, warnings, insights }: { stations: Station[]; warnings: Warning[]; insights: Insights | null }) {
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
  const byState = useMemo(() => {
    const m = new Map<string, { state: string; danger: number; warning: number; alert: number; total: number }>();
    for (const s of stations) {
      const k = s.state || "-";
      const e = m.get(k) ?? { state: k, danger: 0, warning: 0, alert: 0, total: 0 };
      e.total++;
      if (s.status === "danger" || s.status === "warning" || s.status === "alert") e[s.status]++;
      m.set(k, e);
    }
    return [...m.values()]
      .filter((e) => e.danger + e.warning + e.alert > 0)
      .sort((a, b) => b.danger - a.danger || b.warning - a.warning || b.alert - a.alert);
  }, [stations]);
  const maxFlagged = Math.max(1, ...byState.map((e) => e.danger + e.warning + e.alert));
  const rates = insights?.rates ?? {};
  const tidal = useMemo(() => new Set(insights?.tidal ?? []), [insights]);

  const [hist, setHist] = useState<{ id: string; points: HydroPoint[] } | null>(null);
  useEffect(() => {
    if (!selected || !insights) return;
    let live = true;
    fetch(`/api/v1/stations/${encodeURIComponent(selected)}/history?hours=24`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (live) setHist({ id: selected, points: j?.points ?? [] }); })
      .catch(() => { if (live) setHist({ id: selected, points: [] }); });
    return () => { live = false; };
  }, [selected, insights]);

  const unmapped = useMemo(() => stations.filter((s) => s.lat === null || s.lon === null).length, [stations]);
  const query = q.trim().toLowerCase();
  // A search looks through every station, whatever the filter, so "manjung" never hides behind "Waspada ke atas".
  const rows = ranked
    .filter((s) => (query || filter === "all" ? true : s.status === "danger" || s.status === "warning" || s.status === "alert"))
    .filter((s) => !query || `${s.name} ${s.district} ${s.state} ${s.basin}`.toLowerCase().includes(query))
    .slice(0, 200);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 380px", gap: 1, background: "var(--rule)", flex: 1, minHeight: 0 }} className="cmd-grid">
      <div style={{ display: "grid", gridTemplateRows: "auto auto auto minmax(260px,1fr)", gap: 1, minWidth: 0 }}>
        <div className="pn" style={{ flexDirection: "row" }}>
          {(["danger", "warning", "alert", "normal"] as const).map((s) => (
            <div key={s} style={{ flex: 1, padding: "12px 16px", borderRight: "1px solid var(--rule)" }}>
              <div className="k" style={{ color: s === "normal" ? "var(--ink)" : `var(--${s[0]})` }}>{counts[s]}</div>
              <div className="kl">stesen {STATUS_LABEL[s].ms.toLowerCase()}</div>
              {insights?.counts && (() => {
                const d = insights.counts.now[s] - insights.counts.hourAgo[s];
                return <div className="faint" style={{ fontSize: 12.5, marginTop: 2 }}>{d === 0 ? "sama seperti 1 jam lalu" : `${d > 0 ? "+" : "−"}${Math.abs(d)} berbanding 1 jam lalu`}</div>;
              })()}
            </div>
          ))}
          <div style={{ flex: 1, padding: "12px 16px" }}>
            <div className="k">{warnings.length}</div>
            <div className="kl">amaran MET aktif</div>
          </div>
        </div>
        <div className="band" style={{ display: "grid", gridTemplateColumns: "minmax(0,1.25fr) minmax(0,1fr) minmax(0,1fr)", gap: 1 }}>
          <section className="pn">
            <div className="ph"><h2>Naik paling laju</h2><span className="faint" style={{ marginLeft: "auto", fontSize: 12.5 }} title="Stesen yang dipengaruhi air pasang surut tidak disenaraikan">kadar 2 jam, tanpa stesen pasang surut</span></div>
            {!insights ? (
              <p className="faint" style={{ padding: 14, fontSize: 13.5 }}>Sejarah bacaan tidak tersedia sekarang.</p>
            ) : insights.rising.length === 0 ? (
              <p className="faint" style={{ padding: 14, fontSize: 13.5 }}>
                {insights.health.readings === 0 || !insights.health.firstReading || Date.now() - Date.parse(insights.health.firstReading) < 45 * 60_000
                  ? "Sedang mengumpul bacaan. Kadar naik perlukan sekurang-kurangnya 3 bacaan (kira-kira 45 minit)."
                  : "Tiada sungai yang sedang naik dengan ketara."}
              </p>
            ) : (
              <table className="tb">
                <tbody>
                  {insights.rising.map((r) => (
                    <tr key={r.id} className={`row ${r.id === selected ? "sel" : ""}`} onClick={() => setSelected(r.id)}>
                      <td style={{ whiteSpace: "normal" }}>
                        <div style={{ fontWeight: 600 }}>{r.name}</div>
                        <div className="faint" style={{ fontSize: 12 }}>{r.district}</div>
                      </td>
                      <td><Sparkline values={r.spark} color={STATUS_COLOR[r.status]} /></td>
                      <td className="r"><span className="num" style={{ fontSize: 16, fontWeight: 600 }}>{fmtRate(r.ratePerHour)}</span> <span className="faint" style={{ fontSize: 12 }}>cm/j</span></td>
                      <td className="r" style={{ fontSize: 12.5 }}>
                        {r.status === "danger" ? <span className={`st danger`}>Bahaya</span> : r.hoursToDanger !== null ? <span title="Anggaran kasar jika kadar sekarang kekal">bahaya {fmtHours(r.hoursToDanger)}</span> : <span className="faint">-</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="pn">
            <div className="ph"><h2>Ikut negeri</h2></div>
            {byState.length === 0 ? (
              <p className="faint" style={{ padding: 14, fontSize: 13.5 }}>Semua negeri pada paras normal.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: "8px 14px 12px", display: "grid", gap: 9 }}>
                {byState.slice(0, 8).map((e) => (
                  <li key={e.state}>
                    <button type="button" onClick={() => setQ(e.state.toLowerCase())} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }} title={`Tapis jadual: ${e.state}`}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                        <span style={{ textTransform: "capitalize" }}>{e.state.toLowerCase()}</span>
                        <span className="dim">{[e.danger && `${e.danger} bahaya`, e.warning && `${e.warning} amaran`, e.alert && `${e.alert} waspada`].filter(Boolean).join(", ")}</span>
                      </div>
                      <div style={{ display: "flex", gap: 2, height: 6, marginTop: 4, width: `${((e.danger + e.warning + e.alert) / maxFlagged) * 100}%`, minWidth: 8 }}>
                        {(["danger", "warning", "alert"] as const).map((k) => e[k] > 0 && <span key={k} style={{ flex: e[k], background: STATUS_COLOR[k], borderRadius: 2 }} />)}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="pn">
            <div className="ph"><h2>Perubahan status, 24 jam</h2></div>
            {!insights ? (
              <p className="faint" style={{ padding: 14, fontSize: 13.5 }}>Sejarah bacaan tidak tersedia sekarang.</p>
            ) : insights.events.length === 0 ? (
              <p className="faint" style={{ padding: 14, fontSize: 13.5 }}>Belum ada stesen yang bertukar status sejak CrisisOS mula merekod.</p>
            ) : (
              <ol style={{ listStyle: "none", padding: "6px 14px 10px", display: "grid", gap: 7, maxHeight: 260, overflow: "auto" }}>
                {insights.events.map((e, i) => (
                  <li key={`${e.id}-${e.t}-${i}`} style={{ display: "grid", gridTemplateColumns: "42px 1fr", gap: 8, fontSize: 13 }}>
                    <span className="faint num">{mytTime(e.t)}</span>
                    <button type="button" onClick={() => setSelected(e.id)} style={{ all: "unset", cursor: "pointer" }}>
                      <span style={{ fontWeight: 600 }}>{e.name}</span>{" "}
                      <span className="dim">{STATUS_LABEL[e.from].ms.toLowerCase()} ke </span>
                      <span style={{ color: STATUS_COLOR[e.to], fontWeight: 600 }}>{STATUS_LABEL[e.to].ms.toLowerCase()}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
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
                <tr><th>Stesen</th><th>Daerah</th><th>Negeri</th><th className="r">Paras (m)</th><th className="r" title="Kadar perubahan paras, 2 jam terakhir">cm/jam</th><th className="r">Bahaya (m)</th><th>Status</th><th>Bacaan</th></tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className={`row ${s.id === selected ? "sel" : ""}`} onClick={() => setSelected(s.id)}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td className="dim">{s.district}</td>
                    <td className="dim">{s.state}</td>
                    <td className="r num" style={{ fontSize: 16, fontWeight: 600 }}>{fmtLevel(s.level)}</td>
                    <td className="r" style={{ color: tidal.has(s.id) ? "var(--ink3)" : (rates[s.id] ?? 0) > 0.05 ? "var(--w)" : "var(--ink2)" }} title={tidal.has(s.id) ? "Dipengaruhi air pasang surut" : undefined}>
                      {fmtRate(rates[s.id])}{tidal.has(s.id) && <span className="faint" style={{ fontSize: 11 }}> pasang surut</span>}
                    </td>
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
              {insights && (
                <div style={{ borderTop: "1px solid var(--rule)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 14px 0", fontSize: 13 }}>
                    <span className="faint">24 jam terakhir</span>
                    <span className="dim">{rates[sel.id] !== undefined ? `${fmtRate(rates[sel.id])} cm/jam` : "kadar belum dapat dikira"}</span>
                  </div>
                  {hist?.id === sel.id ? (
                    <Hydrograph points={hist.points} thresholds={sel.thresholds} hours={24} height={200} width={400} />
                  ) : (
                    <p className="faint" style={{ padding: "18px 14px", fontSize: 13 }}>Memuatkan graf…</p>
                  )}
                </div>
              )}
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
