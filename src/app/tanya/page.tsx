import type { Metadata } from "next";
import { Suspense } from "react";
import { TopBar } from "@/components/Shell";
import { TanyaChat } from "@/components/TanyaChat";
import { getStations } from "@/lib/data";

export const revalidate = 300;
export const metadata: Metadata = { title: "Tanya CrisisOS" };

export default async function TanyaPage() {
  const feed = await getStations();
  return (
    <>
      <TopBar feed={feed} />
      <main>
        <Suspense>
          <TanyaChat aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)} />
        </Suspense>
      </main>
    </>
  );
}
