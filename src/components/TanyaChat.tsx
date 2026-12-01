"use client";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

type Msg = { role: "user" | "assistant"; content: string; understood?: string; sources?: string[]; mode?: "ai" | "rules" };

const EXAMPLES = [
  "bah doh sapa ghumoh kawe ko belum? kawe duk kg lemal",
  "ayaq dah naik ka kat alor setar skrg?",
  "ada amaran hujan tak hari ni",
  "nak sediakan apa sebelum banjir",
  "lepas banjir nak bersih rumah mcm mana",
];

export function TanyaChat({ aiEnabled }: { aiEnabled: boolean }) {
  const params = useSearchParams();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  async function send(message: string) {
    const m = message.trim();
    if (!m || busy) return;
    setError(null);
    const history = msgs.map(({ role, content }) => ({ role, content }));
    setMsgs((x) => [...x, { role: "user", content: m }]);
    setText("");
    setBusy(true);
    try {
      const res = await fetch("/api/tanya", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: m, history }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message ?? "Ralat pelayan");
      setMsgs((x) => [...x, { role: "assistant", content: body.text, understood: body.understood, sources: body.sources, mode: body.mode }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ralat");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const q = params.get("q");
    if (q && !asked.current) { asked.current = true; send(q); }
  }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  return (
    <div style={{ maxWidth: 760, width: "100%", margin: "0 auto", padding: "24px 16px 0", display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <h1 style={{ fontFamily: "var(--num)", fontSize: 36, lineHeight: 1 }}>Tanya CrisisOS</h1>
      <p className="dim" style={{ marginTop: 6 }}>Tanya apa saja pasal banjir, dalam bahasa atau loghat anda. Jawapan berdasarkan data JPS dan MET semasa.</p>
      <p className="faint" style={{ fontSize: 13, marginTop: 4 }}>{aiEnabled ? "Mod AI aktif." : "Mod asas: jawapan berpandukan peraturan. Mod AI aktif bila kunci API ditetapkan."} Kecemasan: telefon 999.</p>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 12, padding: "18px 0" }} aria-live="polite">
        {msgs.length === 0 && (
          <div>
            <div className="faint" style={{ fontSize: 13.5, marginBottom: 8 }}>Cuba tanya:</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {EXAMPLES.map((e) => (
                <button key={e} onClick={() => send(e)} className="btn" style={{ height: "auto", padding: "8px 12px", fontWeight: 500, borderRadius: 999, textAlign: "left" }}>{e}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} style={{ alignSelf: "flex-end", background: "var(--deep)", padding: "9px 13px", borderRadius: "12px 12px 3px 12px", maxWidth: "82%" }}>{m.content}</div>
          ) : (
            <div key={i} style={{ alignSelf: "flex-start", maxWidth: "92%" }}>
              {m.understood && <div className="faint" style={{ fontSize: 12.5, marginBottom: 4 }}>Saya faham: <i>{m.understood}</i></div>}
              <div style={{ background: "var(--deck2)", padding: "10px 14px", borderRadius: "12px 12px 12px 3px", whiteSpace: "pre-wrap" }}>{m.content}</div>
              {m.sources && m.sources.length > 0 && <div className="faint" style={{ fontSize: 12, marginTop: 4 }}>Sumber: {m.sources.join(", ")}{m.mode === "rules" ? " · mod asas" : ""}</div>}
            </div>
          ),
        )}
        {busy && <div className="faint">Menyemak data semasa…</div>}
        {error && <div style={{ color: "var(--a)" }}>{error}</div>}
        <div ref={end} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(text); }} style={{ position: "sticky", bottom: 0, background: "var(--ground)", padding: "10px 0 18px", display: "flex", gap: 8 }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Taip soalan, contoh: banjir dah sampai pasir mas ke?" maxLength={600} aria-label="Your question" />
        <button className="btn pri" style={{ height: 44 }} disabled={busy || !text.trim()}>Hantar</button>
      </form>
    </div>
  );
}
