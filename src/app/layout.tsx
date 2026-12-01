import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoBanner } from "@/components/Shell";

export const metadata: Metadata = {
  title: { default: "CrisisOS Malaysia", template: "%s · CrisisOS Malaysia" },
  description:
    "Flood intelligence on live JPS river gauges and MET Malaysia warnings. Check your home's risk, see every river gauge on one map, and ask questions in your own dialect. Demonstration project, not an official warning service.",
  openGraph: {
    title: "CrisisOS Malaysia",
    description: "Live river gauges, weather warnings and a dialect-aware flood assistant for Malaysia.",
    type: "website",
  },
};

export const viewport: Viewport = { themeColor: "#0e1416", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ms">
      <body>
        <DemoBanner />
        {children}
      </body>
    </html>
  );
}
