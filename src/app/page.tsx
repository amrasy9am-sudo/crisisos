import Link from "next/link";
import { getStations, getWarnings } from "@/lib/data";
import { STATUS_ORDER } from "@/lib/types";
import { TopBar } from "@/components/Shell";
import { MalaysiaMap } from "@/components/MalaysiaMap";
import { fmtLevel, fmtWhen } from "@/lib/format";

export const revalidate = 300;

export default async function Home() {
  const [stations, warnings] = await Promise.all([getStations(), getWarnings()]);
  const hot = [...stations.items]
    .filter((s) => s.status === "danger" || s.status === "warning")
    .sort((a, b) => STATUS_ORDER[b.status] - STATUS_ORDER[a.status]);
  const danger = stations.items.filter((s) => s.status === "danger").length;
  return (
    <>
      <TopBar feed={stations} />
      <main>
        <section style={{ position: "relative", borderBottom: "1px solid var(--rule)" }}>
          <div className="hero-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,520px) minmax(0,1fr)", alignItems: "stretch" }}>
            <div style={{ padding: "56px 28px 40px 40px" }}>
              <p style={{ color: "var(--sea)", fontWeight: 600 }}>Maklumat banjir Malaysia, dari data terbuka JPS dan MET</p>
              <h1 style={{ fontFamily: "var(--num)", fontWeight: 700, fontSize: "clamp(42px, 6vw, 68px)", lineHeight: 0.96, margin: "14px 0 18px" }}>
                Tahu sama ada kawasan anda berisiko banjir, sebelum air sampai.
              </h1>
              <p className="dim" style={{ fontSize: 18, maxWidth: 470 }}>
                CrisisOS membaca setiap stesen sungai JPS dan amaran MET Malaysia, lalu menjawab soalan yang penting: adakah kawasan saya berisiko, dan apa perlu dibuat.
              </p>
              <div style={{ display: "flex", gap: 10, marginTop: 26, flexWrap: "wrap" }}>
                <Link href="/check" className="btn pri" style={{ height: 46, fontSize: 16, padding: "0 20px" }}>Semak rumah saya</Link>
                <Link href="/tanya" className="btn" style={{ height: 46, fontSize: 16, padding: "0 20px" }}>Tanya CrisisOS</Link>
                <Link href="/command" className="btn" style={{ height: 46, fontSize: 16, padding: "0 20px" }}>Peta sungai</Link>
              </div>
              <p className="faint" style={{ marginTop: 14, fontSize: 13.5 }}>Percuma. Tiada daftar masuk. Boleh tanya dalam loghat sendiri.</p>
            </div>
            <MalaysiaMap stations={stations.items} height={520} />
          </div>
        </section>
        <section className="pn" style={{ flexDirection: "row", overflowX: "auto", borderBottom: "1px solid var(--rule)" }} aria-label="Gauges at warning or danger level">
          <div style={{ padding: "14px 20px", borderRight: "1px solid var(--rule)", whiteSpace: "nowrap", fontWeight: 600 }}>
            <span className="dot" style={{ background: danger ? "var(--d)" : "var(--n)", marginRight: 8 }} />
            {danger} stesen pada paras bahaya
          </div>
          {hot.slice(0, 6).map((s) => (
            <Link key={s.id} href={`/stations/${encodeURIComponent(s.id)}`} style={{ padding: "14px 20px", borderRight: "1px solid var(--rule)", whiteSpace: "nowrap", textDecoration: "none" }}>
              {s.name} <b style={{ color: s.status === "danger" ? "var(--d)" : "var(--w)" }}>{fmtLevel(s.level)} m</b>
            </Link>
          ))}
          <div className="faint" style={{ padding: "14px 20px", whiteSpace: "nowrap" }}>
            {stations.source === "live" ? `Bacaan terkini ${fmtWhen(stations.items.reduce<string | null>((m, s) => (s.updatedAt && (!m || s.updatedAt > m) ? s.updatedAt : m), null))}, dari Public InfoBanjir JPS` : "Data contoh: Public InfoBanjir tidak dapat dihubungi"}
          </div>
        </section>
        <section className="wrap" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 20 }}>
          {[
            ["Semak rumah saya", "Masukkan lokasi atau guna GPS. CrisisOS cari stesen sungai JPS paling dekat dan beri anggaran risiko yang mudah difahami.", "/check"],
            ["Tanya CrisisOS", "Tanya macam bercakap dengan jiran: \"bah doh sapa pasir mas ko?\". Jawapan sentiasa berdasarkan data semasa, dengan sumber dan masa.", "/tanya"],
            ["Peta sungai", `Semua ${stations.items.length} stesen di satu peta, dengan ${warnings.items.length} amaran cuaca MET yang aktif.`, "/command"],
          ].map(([t, d, h]) => (
            <Link key={h} href={h} style={{ textDecoration: "none", borderTop: "2px solid var(--ink)", paddingTop: 12 }}>
              <h2 style={{ fontFamily: "var(--num)", fontSize: 24 }}>{t}</h2>
              <p className="dim" style={{ marginTop: 6 }}>{d}</p>
            </Link>
          ))}
        </section>
        <footer className="wrap faint" style={{ paddingTop: 0, fontSize: 13 }}>
          CrisisOS ialah projek demonstrasi oleh Mohamad Amirul Asyraf, bukan perkhidmatan amaran rasmi. Paras sungai dibaca daripada Public InfoBanjir (JPS Malaysia). Amaran cuaca MET Malaysia dan koordinat stesen melalui data.gov.my, tertakluk kepada Malaysian Government Open Data Terms of Use 1.0. <Link href="/sources">Sumber dan lesen data</Link>.
        </footer>
      </main>
    </>
  );
}
