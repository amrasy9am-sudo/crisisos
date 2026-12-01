import Link from "next/link";
import { TopBar } from "@/components/Shell";

export default function NotFound() {
  return (
    <>
      <TopBar />
      <main className="wrap">
        <h1 style={{ fontFamily: "var(--num)", fontSize: 40 }}>Halaman tidak dijumpai</h1>
        <p className="dim" style={{ marginTop: 8 }}>Stesen ini mungkin sudah tiada dalam data JPS terkini.</p>
        <p style={{ marginTop: 16 }}><Link className="btn pri" href="/command">Kembali ke peta sungai</Link></p>
      </main>
    </>
  );
}
