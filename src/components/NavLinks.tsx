"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/command", label: "Peta sungai" },
  { href: "/check", label: "Semak rumah saya" },
  { href: "/tanya", label: "Tanya CrisisOS" },
  { href: "/sources", label: "Sumber data" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
