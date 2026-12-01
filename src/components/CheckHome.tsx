"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Station } from "@/lib/types";
import { STATUS_LABEL, isLocated } from "@/lib/types";
import { riskAt } from "@/lib/geo";
import { MalaysiaMap } from "./MalaysiaMap";
import { fmtLevel, fmtWhen } from "@/lib/format";

type P = { name: string; lat: number; lon: number; state: string; aliases?: string[] };

const RISK = {
  high: { label: "Risiko tinggi", color: "var(--d)", bg: "#3a1c1b", advice: "Bersedia untuk berpindah. Ikut arahan pihak berkuasa, alihkan kenderaan ke tempat tinggi, dan sediakan beg kecemasan sekarang." },
  medium: { label: "Risiko sederhana", color: "var(--w)", bg: "#35261a", advice: "Pantau paras sungai setiap beberapa jam. Sediakan beg kecemasan dan tahu di mana pusat pemindahan terdekat." },
  low: { label: "Risiko rendah", color: "var(--n)", bg: "#1a2c22", advice: "Tiada tanda bahaya dari stesen terdekat buat masa ini. Tetap pantau amaran MET jika hujan lebat." },
  unknown: { label: "Tidak dapat ditentukan", color: "var(--ink2)", bg: "var(--deck2)", advice: "Tiada stesen JPS yang aktif cukup dekat. Rujuk amaran MET Malaysia dan pihak berkuasa tempatan." },
};

export function CheckHome({ stations, places, source }: { stations: Station[]; places: P[]; source: "live" | "sample" }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<P[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState<string | null>(null);
  const [at, setAt] = useState<P | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const matches = useMemo<P[]>(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    const fromPlaces = places.filter((p) => [p.name, ...(p.aliases ?? [])].some((n) => n.toLowerCase().includes(t)));
    const fromDistricts = [...new Map(stations.filter(isLocated).filter((s) => s.district.toLowerCase().includes(t)).map((s) => [s.district, { name: s.district, lat: s.lat, lon: s.lon, state: s.state }])).values()];
    return [...fromPlaces, ...fromDistricts.filter((d) => !fromPlaces.some((p) => p.name === d.name))].slice(0, 8);
  }, [q, places, stations]);
  const r = at ? riskAt(stations, at) : null;
  const meta = r ? RISK[r.level] : null;

  const choose = (p: P) => {
    setAt(p);
    setQ("");
    setFound(null);
    setSearchMsg(null);
  };

  /** Enter or "Cari": use our own list first, then search OpenStreetMap for anything else. */
  const search = async (text: string) => {
    const t = text.trim();
    if (t.length < 2) return;
    const lower = t.toLowerCase();
    const local = matches.find((m) => [m.name, ...(m.aliases ?? [])].some((n) => n.toLowerCase() === lower)) ?? (matches.length === 1 ? matches[0] : null);
    if (local) return choose(local);
    setSearching(true);
    setSearchMsg(null);
    setFound(null);
    try {
      const res = await fetch(`/api/v1/geocode?q=${encodeURIComponent(t)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message ?? "search failed");
      const list = [...matches, ...(body.places as P[]).filter((p) => !matches.some((m) => m.name === p.name))];
      if (list.length === 0) setSearchMsg(`Tiada tempat bernama "${t}" dijumpai di Malaysia. Cuba ejaan lain, nama bandar berdekatan, atau guna lokasi telefon.`);
      else if (list.length === 1) choose(list[0]);
      else setFound(list.slice(0, 8));
    } catch {
      if (matches.length > 0) setFound(matches);
      else setSearchMsg("Carian tempat tidak dapat dibuat sekarang. Cuba lagi sebentar, atau guna lokasi telefon.");
    } finally {
      setSearching(false);
    }
  };

  // Support links such as /check?q=manjung from the river map and Tanya.
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) {
      setQ(initial);
      void search(initial);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const list = found ?? matches;

  const useGps = () => {
    if (!navigator.geolocation) return setGpsError("Pelayar ini tidak menyokong GPS.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLocating(false); setGpsError(null); setAt({ name: "Lokasi anda", lat: p.coords.latitude, lon: p.coords.longitude, state: "" }); },
      () => { setLocating(false); setGpsError("Tidak dapat lokasi. Benarkan akses lokasi, atau taip nama tempat."); },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  return (
    <div className="wrap">
      <h1 style={{ fontFamily: "var(--num)", fontSize: 40, lineHeight: 1 }}>Semak rumah saya</h1>
      <p className="dim" style={{ marginTop: 8, maxWidth: 640 }}>Taip nama kampung, taman atau bandar, atau guna lokasi telefon. Lokasi anda tidak disimpan.</p>
      <form onSubmit={(e) => { e.preventDefault(); void search(q); }} style={{ display: "flex", gap: 8, marginTop: 18, flexWrap: "wrap", maxWidth: 820 }}>
        <div style={{ position: "relative", flex: "1 1 320px" }}>
          <input className="input" placeholder="Contoh: Kg. Lemal, Taman Samudera, Segamat" value={q} onChange={(e) => { setQ(e.target.value); setFound(null); setSearchMsg(null); }} aria-label="Nama tempat" />
          {list.length > 0 && (
            <ul role="listbox" style={{ position: "absolute", left: 0, right: 0, top: 46, background: "var(--deck)", border: "1px solid var(--rule2)", listStyle: "none", zIndex: 5 }}>
              {list.map((m) => (
                <li key={`${m.name}-${m.lat}`}>
                  <button type="button" onClick={() => choose(m)} style={{ width: "100%", textAlign: "left", background: "none", border: 0, padding: "9px 14px", cursor: "pointer" }}>
                    {m.name} <span className="faint">{m.state}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="submit" className="btn pri" style={{ height: 44 }} disabled={searching || q.trim().length < 2}>{searching ? "Mencari…" : "Cari"}</button>
        <button type="button" className="btn" style={{ height: 44 }} onClick={useGps} disabled={locating}>{locating ? "Mencari lokasi…" : "Guna lokasi saya"}</button>
      </form>
      {searchMsg && <p style={{ color: "var(--a)", marginTop: 8 }}>{searchMsg}</p>}
      {found && <p className="faint" style={{ marginTop: 6, fontSize: 12.5 }}>Hasil carian tempat: © OpenStreetMap contributors</p>}
      {gpsError && <p style={{ color: "var(--a)", marginTop: 8 }}>{gpsError}</p>}

      {r && meta && at && (
        <div className="hero-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 1, background: "var(--rule)", border: "1px solid var(--rule)", marginTop: 24 }}>
          <div className="pn" style={{ padding: 22 }}>
            <div className="faint">{at.name}</div>
            <div style={{ background: meta.bg, borderLeft: `4px solid ${meta.color}`, padding: "14px 16px", marginTop: 10 }}>
              <div style={{ fontFamily: "var(--num)", fontSize: 34, fontWeight: 700, color: meta.color, lineHeight: 1 }}>{meta.label}</div>
              <p style={{ marginTop: 8 }}>{meta.advice}</p>
            </div>
            <p className="dim" style={{ marginTop: 14 }}>{r.reasonMs}</p>
            <h2 style={{ fontSize: 16, marginTop: 18 }}>Stesen sungai terdekat</h2>
            <table className="tb" style={{ marginTop: 6 }}>
              <tbody>
                {r.nearby.slice(0, 5).map((s) => (
                  <tr key={s.id}>
                    <td><Link href={`/stations/${encodeURIComponent(s.id)}`} style={{ fontWeight: 600 }}>{s.name}</Link><div className="faint" style={{ fontSize: 12.5 }}>{s.km.toFixed(1)} km · {fmtWhen(s.updatedAt)}</div></td>
                    <td className="r num" style={{ fontSize: 17 }}>{fmtLevel(s.level)} m</td>
                    <td><span className={`st ${s.status}`}>{STATUS_LABEL[s.status].ms}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: "flex", gap: 8, marginTop: 16, flexWrap: "wrap" }}>
              <Link className="btn pri" href={`/tanya?q=${encodeURIComponent(`Apa perlu saya buat? Saya tinggal di ${at.name}`)}`}>Tanya apa perlu dibuat</Link>
              <a className="btn" href="tel:999">Kecemasan 999</a>
            </div>
            <p className="faint" style={{ fontSize: 12.5, marginTop: 14 }}>
              Anggaran daripada stesen sungai terdekat{source === "sample" ? " (data contoh)" : ""}, bukan model banjir untuk rumah anda dan bukan amaran rasmi. Model kedalaman air di rumah anda akan tersedia dalam Peringkat 2.
            </p>
          </div>
          <MalaysiaMap stations={r.nearby} height={520} initialRegion={at.lon > 105 ? "borneo" : "peninsula"} marker={{ lat: at.lat, lon: at.lon, label: at.name }} />
        </div>
      )}
    </div>
  );
}
