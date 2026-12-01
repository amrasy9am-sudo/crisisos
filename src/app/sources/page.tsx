import type { Metadata } from "next";
import { TopBar } from "@/components/Shell";

export const metadata: Metadata = { title: "Sumber dan lesen data" };

const ROWS = [
  ["Paras air sungai dan paras ambang (JPS)", "publicinfobanjir.water.gov.my", "Hak cipta JPS Malaysia. Dibaca setiap 5 minit untuk demo bukan komersial, dengan atribusi.", "Sumber: Public InfoBanjir, Jabatan Pengairan dan Saliran Malaysia."],
  ["Koordinat stesen sungai", "api.data.gov.my/flood-warning", "Malaysian Government Open Data Terms of Use 1.0", "Data and information are subject to the Malaysian Government Open Data Terms of Use 1.0."],
  ["Amaran cuaca (MET Malaysia)", "api.data.gov.my/weather/warning", "Malaysian Government Open Data Terms of Use 1.0", "Data and information are subject to the Malaysian Government Open Data Terms of Use 1.0."],
  ["Carian nama tempat (Semak rumah saya)", "nominatim.openstreetmap.org", "Open Database License (ODbL)", "© OpenStreetMap contributors. Hanya apabila anda tekan Cari, disimpan sementara 24 jam."],
  ["Garis pantai dan sempadan negara", "Natural Earth via world-atlas", "Public domain", "Made with Natural Earth."],
];

export default function Sources() {
  return (
    <>
      <TopBar />
      <main className="wrap" style={{ maxWidth: 900 }}>
        <h1 style={{ fontFamily: "var(--num)", fontSize: 40, lineHeight: 1 }}>Sumber dan lesen data</h1>
        <div className="note warn" style={{ marginTop: 18 }}>
          <b style={{ color: "var(--ink)" }}>CrisisOS ialah projek demonstrasi, bukan perkhidmatan amaran rasmi.</b> Ia tidak dikendalikan, disokong atau diluluskan oleh JPS, MET Malaysia, NADMA atau mana-mana agensi kerajaan. Untuk amaran rasmi, rujuk Public InfoBanjir (JPS), aplikasi myCuaca (MET Malaysia) dan Portal Bencana NADMA. Kecemasan: 999.
        </div>
        <table className="tb" style={{ marginTop: 24 }}>
          <thead><tr><th>Data</th><th>Sumber</th><th>Lesen</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r[0]}><td style={{ whiteSpace: "normal" }}>{r[0]}<div className="faint" style={{ fontSize: 12.5 }}>{r[3]}</div></td><td className="code">{r[1]}</td><td style={{ whiteSpace: "normal" }}>{r[2]}</td></tr>
            ))}
          </tbody>
        </table>
        <h2 style={{ fontFamily: "var(--num)", fontSize: 26, marginTop: 30 }}>Kenapa bukan API data.gov.my untuk paras sungai?</h2>
        <p className="dim" style={{ marginTop: 8 }}>
          Set data <span className="code">flood-warning</span> di data.gov.my berhenti dikemas kini pada 23 Februari 2024 (disemak 1 Disember 2026). Jadi CrisisOS membaca jadual paras air terkini di Public InfoBanjir, dan hanya menggunakan data.gov.my untuk koordinat stesen. Stesen yang koordinatnya tidak dapat dipadankan tetap dipaparkan dalam jadual, tetapi tidak di peta. Bacaan yang lebih lama daripada 6 jam tidak digunakan untuk anggaran risiko.
        </p>
        <h2 style={{ fontFamily: "var(--num)", fontSize: 26, marginTop: 30 }}>Sejarah bacaan dan kadar naik</h2>
        <p className="dim" style={{ marginTop: 8 }}>
          CrisisOS menyimpan setiap bacaan JPS (kira-kira setiap 15 minit) selama 10 hari. Kadar naik ialah kecerunan garis lurus terbaik bagi bacaan 2 jam terakhir setiap stesen. &quot;Masa ke paras bahaya&quot; hanya mengandaikan kadar itu kekal; sungai sebenar boleh naik lebih laju atau berhenti naik, jadi ia anggaran kasar, bukan ramalan.
        </p>
        <h2 style={{ fontFamily: "var(--num)", fontSize: 26, marginTop: 30 }}>Bagaimana risiko dikira</h2>
        <p className="dim" style={{ marginTop: 8 }}>
          Untuk lokasi anda, CrisisOS mencari stesen sungai JPS dalam lingkungan 25 km. Stesen dengan status paling tinggi menentukan anggaran: paras bahaya atau amaran dalam 10 km dianggap risiko tinggi, lebih jauh dianggap sederhana. Ini sengaja dibuat mudah dan telus. Ia bukan model kedalaman air untuk rumah anda; model itu dirancang untuk Peringkat 2.
        </p>
        <h2 style={{ fontFamily: "var(--num)", fontSize: 26, marginTop: 30 }}>Privasi</h2>
        <p className="dim" style={{ marginTop: 8 }}>
          Tiada akaun diperlukan. Lokasi daripada GPS hanya digunakan dalam pelayar anda untuk mencari stesen terdekat dan tidak disimpan. Soalan kepada Tanya CrisisOS diproses untuk menjawab dan tidak dikaitkan dengan identiti anda.
        </p>
        <p className="faint" style={{ marginTop: 30, fontSize: 13 }}>Kod sumber: github.com/amrasy9am-sudo/crisisos</p>
      </main>
    </>
  );
}
