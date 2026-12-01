import { NextResponse } from "next/server";
import { z } from "zod";
import { getStations, getWarnings } from "@/lib/data";
import { answer } from "@/lib/tanya/agent";
import { allow, clientKey } from "@/lib/ratelimit";

export const maxDuration = 30;

const Body = z.object({
  message: z.string().trim().min(1).max(600),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(2000) }))
    .max(12)
    .default([]),
});

/** POST /api/tanya { message, history } */
export async function POST(req: Request) {
  if (!allow(clientKey(req), 20, 10 * 60 * 1000)) {
    return NextResponse.json({ error: { code: "RATE_LIMITED", message: "Terlalu banyak soalan. Cuba lagi dalam 10 minit." } }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: { code: "BAD_REQUEST", message: "message is required (max 600 characters)" } }, { status: 400 });
  }
  const [stations, warnings] = await Promise.all([getStations(), getWarnings()]);
  const reply = await answer(parsed.data.message, parsed.data.history, stations.items, warnings.items, stations.source);
  return NextResponse.json({ ...reply, dataSource: stations.source, fetchedAt: stations.fetchedAt });
}
