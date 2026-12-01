import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSeries, getStations } from "@/lib/data";
import { getHistory } from "@/lib/insights";
import { hoursToDanger, rateFromPoints } from "@/lib/history";
import { Hydrograph } from "@/components/Hydrograph";
import { nearest } from "@/lib/geo";
import { STATUS_LABEL, isLocated } from "@/lib/types";
import { TopBar } from "@/components/Shell";
import { StaffGauge } from "@/components/StaffGauge";
import { SourceNotice } from "@/components/SourceNotice";
import { MalaysiaMap } from "@/components/MalaysiaMap";
import { aboveDanger, fmtChange, fmtLevel, fmtWhen, TREND_MS } from "@/lib/format";

export const revalidate = 300;

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const feed = await getStations();
  const s = feed.items.find((x) => x.id === decodeURIComponent(id));
  return { title: s ? s.name : "Stesen" };
}

export default async function StationPage({ params }: Params) {
  const { id } = await params;
  const feed = await getStations();
  const s = feed.items.find((x) => x.id === decodeURIComponent(id));
  if (!s) notFound();
  const above = aboveDanger(s);
  const series = feed.source === "live" ? await getSeries(s.id) : null;
  const points = series
    ? series.filter((p) => Date.parse(p.t) >= Date.now() - 72 * 3_600_000).map((p) => ({ t: new Date(p.t).toISOString(), level: p.level, status: "unknown" as const }))
    : feed.source === "live" ? await getHistory(s.id, 72) : null;
  const rate = points ? rateFromPoints(points) : null;
  const eta = hoursToDanger(s.level, s.thresholds.danger, rate);
  const here = isLocated(s) ? s : null;
  const others = here ? nearest(feed.items.filter((x) => x.id !== s.id), here, 6) : [];
  const color = s.status === "normal" || s.status === "unknown" ? "var(--ink)" : `var(--${s.status[0]})`;
  return (
    <>
      <TopBar feed={feed} />
      <main>
        <SourceNotice source={feed.source} />
        <div className="wrap">
          <Link href="/command" className="faint" style={{ fontSize: 14 }}>← Peta sungai</Link>
          <h1 style={{ fontFamily: "var(--num)", fontSize: 38, lineHeight: 1.05, margin: "8px 0 4px" }}>{s.name}</h1>
          <div className="dim">{[s.district, s.state, s.basin && `Lembangan ${s.basin}`].filter(Boolean).join(", ")} · <span className="code faint">{s.id}</span></div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 1, background: "var(--rule)", marginTop: 20, border: "1px solid var(--rule)" }} className="hero-grid">
            <div className="pn" style={{ padding: 20, flexDirection: "row", gap: 22 }}>
              <StaffGauge station={s} height={240} />
              <div>
                <div className="faint" style={{ fontSize: 13 }}>Paras air sekarang</div>
                <div><span className="k" style={{ fontSize: 60, color }}>{fmtLevel(s.level)}</span> <span className="dim">m</span></div>
                <div style={{ margin: "6px 0 14px" }}><span className={`st ${s.status}`}>{STATUS_LABEL[s.status].ms}</span></div>
                <dl style={{ display: "grid", gridTemplateColumns: "auto auto", gap: "6px 18px", fontSize: 14.5 }}>
                  <dt className="faint">Berbanding paras bahaya</dt><dd>{above === null ? "-" : `${above > 0 ? "+" : ""}${above.toFixed(2)} m`}</dd>
                  {s.change !== null && <><dt className="faint">Perubahan terkini</dt><dd>{fmtChange(s.change)} m, {TREND_MS[s.trend]}</dd></>}
                  {(s.rain1h !== null || s.rainToday !== null) && <><dt className="faint">Hujan 1 jam / hari ini</dt><dd>{s.rain1h ?? "-"} / {s.rainToday ?? "-"} mm</dd></>}
                  {rate !== null && <><dt className="faint">Kadar 2 jam terakhir</dt><dd>{rate >= 0 ? "+" : "−"}{Math.abs(rate * 100).toFixed(1)} cm/jam</dd></>}
                  {eta !== null && <><dt className="faint">Sampai paras bahaya</dt><dd title="Anggaran kasar jika kadar sekarang kekal">~{eta < 10 ? eta.toFixed(1) : Math.round(eta)} jam (anggaran)</dd></>}
                  <dt className="faint">Bacaan</dt><dd>{fmtWhen(s.updatedAt)}</dd>
                </dl>
              </div>
            </div>
            <div className="pn">
              <div className="ph"><h2>Paras ambang JPS</h2></div>
              <table className="tb">
                <tbody>
                  {(["normal", "alert", "warning", "danger"] as const).map((k) => (
                    <tr key={k}><td><span className={`st ${k}`}>{STATUS_LABEL[k].ms}</span></td><td className="r num" style={{ fontSize: 17 }}>{fmtLevel(s.thresholds[k])} m</td></tr>
                  ))}
                </tbody>
              </table>
              <div style={{ padding: 14 }} className="note">
                Anggaran masa ke paras bahaya hanya mengandaikan kadar 2 jam terakhir kekal. Ia bukan ramalan banjir; model ramalan dirancang untuk peringkat seterusnya.
              </div>
            </div>
          </div>
          {points !== null && (
            <div className="pn" style={{ marginTop: 1, border: "1px solid var(--rule)" }}>
              <div className="ph"><h2>Paras air, 72 jam terakhir</h2><span className="faint" style={{ marginLeft: "auto", fontSize: 12.5 }}>{points.length} bacaan, {series ? "siri 7 hari JPS" : "rekod CrisisOS"}</span></div>
              <Hydrograph points={points} thresholds={s.thresholds} hours={72} />
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 1, background: "var(--rule)", marginTop: 1, border: "1px solid var(--rule)" }} className="hero-grid">
            {here ? (
              <MalaysiaMap stations={[s, ...others]} selectedId={s.id} height={360} initialRegion={here.lon > 105 ? "borneo" : "peninsula"} />
            ) : (
              <div className="pn" style={{ padding: 20 }}>
                <div className="note">Koordinat stesen ini tidak dapat dipadankan dengan senarai stesen data.gov.my, jadi ia tidak dipaparkan di peta dan tidak digunakan dalam semakan risiko rumah.</div>
              </div>
            )}
            <div className="pn">
              <div className="ph"><h2>Stesen berdekatan</h2></div>
              <table className="tb">
                <tbody>
                  {others.map((o) => (
                    <tr key={o.id}>
                      <td><Link href={`/stations/${encodeURIComponent(o.id)}`} style={{ fontWeight: 600 }}>{o.name}</Link><div className="faint" style={{ fontSize: 12.5 }}>{o.km.toFixed(1)} km</div></td>
                      <td className="r num" style={{ fontSize: 16 }}>{fmtLevel(o.level)}</td>
                      <td><span className={`st ${o.status}`}>{STATUS_LABEL[o.status].ms}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="faint" style={{ fontSize: 12.5, marginTop: 14 }}>Sumber paras air: Public InfoBanjir, JPS Malaysia. Koordinat stesen: data.gov.my (Malaysian Government Open Data Terms of Use 1.0).</p>
        </div>
      </main>
    </>
  );
}
