import type { Metadata } from "next";
import { TopBar } from "@/components/Shell";
import { CheckHome } from "@/components/CheckHome";
import { getStations } from "@/lib/data";
import { PLACES } from "@/lib/tanya/places";

export const revalidate = 300;
export const metadata: Metadata = { title: "Semak rumah saya" };

export default async function CheckPage() {
  const feed = await getStations();
  return (
    <>
      <TopBar feed={feed} />
      <main>
        <CheckHome stations={feed.items} places={PLACES.map(({ name, lat, lon, state }) => ({ name, lat, lon, state }))} source={feed.source} />
      </main>
    </>
  );
}
