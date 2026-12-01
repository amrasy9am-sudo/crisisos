import type { Metadata } from "next";
import { getStations, getWarnings } from "@/lib/data";
import { getInsights } from "@/lib/insights";
import { TopBar } from "@/components/Shell";
import { CommandView } from "@/components/CommandView";
import { SourceNotice } from "@/components/SourceNotice";

export const revalidate = 300;
export const metadata: Metadata = { title: "Peta sungai" };

export default async function CommandPage() {
  const [stations, warnings] = await Promise.all([getStations(), getWarnings()]);
  const insights = stations.source === "live" ? await getInsights(stations.items) : null;
  return (
    <>
      <TopBar feed={stations} />
      <main>
        <SourceNotice source={stations.source} />
        <h1 className="sr-only">Peta sungai Malaysia: stesen JPS dan amaran MET</h1>
        <CommandView stations={stations.items} warnings={warnings.items} insights={insights} />
      </main>
    </>
  );
}
