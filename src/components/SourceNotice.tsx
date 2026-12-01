export function SourceNotice({ source }: { source: "live" | "sample" }) {
  if (source === "live") return null;
  return (
    <div className="note warn" style={{ margin: 0, borderRadius: 0 }} role="status">
      <b style={{ color: "var(--ink)" }}>Data contoh dipaparkan.</b> Pelayan data.gov.my tidak dapat dihubungi buat masa ini, jadi angka di bawah ialah contoh, bukan bacaan sebenar. Semak Public InfoBanjir untuk paras semasa.
    </div>
  );
}
