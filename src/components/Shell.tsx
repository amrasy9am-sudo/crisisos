import Link from "next/link";
import { NavLinks } from "./NavLinks";

export function Mark({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
      <rect x="1" y="1" width="18" height="18" rx="2" fill="none" stroke="#E3E8E4" strokeWidth="1.6" />
      <path d="M1 12.5h4l2-3 2.5 5 2.5-7 2 5h5" fill="none" stroke="#4A9CC4" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function DemoBanner() {
  return (
    <div className="demo" role="note">
      <b>Projek demo, bukan amaran rasmi.</b> Ikut arahan JPS, MET Malaysia dan NADMA. Kecemasan: <b>999</b>.
      <span className="sr-only"> Demonstration project, not an official warning service.</span>
    </div>
  );
}

export function TopBar({ feed }: { feed?: { source: "live" | "sample"; fetchedAt: string } }) {
  return (
    <header className="bar">
      <Link href="/" className="mark">
        <Mark />
        CrisisOS
      </Link>
      <NavLinks />
      <div className="sp" />
      {feed && (
        <div className="feed" title={feed.source === "live" ? "Live river levels from Public InfoBanjir (JPS Malaysia)" : "Public InfoBanjir could not be reached, showing sample data"}>
          <span className="dot" style={{ background: feed.source === "live" ? "var(--n)" : "var(--a)" }} />
          {feed.source === "live" ? "Data JPS langsung" : "Data contoh"}
          <span className="faint">
            {new Date(feed.fetchedAt).toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" })}
          </span>
        </div>
      )}
    </header>
  );
}
