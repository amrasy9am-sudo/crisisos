import { NextResponse } from "next/server";
import { getStations, getWarnings } from "@/lib/data";
import { answer } from "@/lib/tanya/agent";
import { allow } from "@/lib/ratelimit";

export const maxDuration = 30;

/**
 * Telegram webhook for the Tanya CrisisOS bot.
 * Setup (once): create a bot with @BotFather, set TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET on Vercel, then call
 * https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://<your-domain>/api/telegram&secret_token=<SECRET>
 */
export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!token || !secret) return NextResponse.json({ ok: false, error: "telegram not configured" }, { status: 503 });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== secret) return NextResponse.json({ ok: false }, { status: 401 });

  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const chatId = msg?.chat?.id;
  const text: string | undefined = msg?.text;
  if (!chatId || !text) return NextResponse.json({ ok: true });

  let reply: string;
  if (text.startsWith("/start")) {
    reply =
      "Salam! Saya Tanya CrisisOS (projek demo, bukan amaran rasmi).\nTanya apa saja pasal banjir, contohnya: \"bah doh sapa pasir mas ko?\"\nKecemasan: telefon 999.";
  } else if (!allow(`tg:${chatId}`, 15, 10 * 60 * 1000)) {
    reply = "Terlalu banyak soalan. Cuba lagi dalam 10 minit.";
  } else {
    const [stations, warnings] = await Promise.all([getStations(), getWarnings()]);
    const r = await answer(text.slice(0, 600), [], stations.items, warnings.items, stations.source);
    reply = `${r.text}${r.sources.length ? `\n\nSumber: ${r.sources.join(", ")}` : ""}\n\n(Projek demo, bukan amaran rasmi)`;
  }
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: reply }),
  });
  return NextResponse.json({ ok: true });
}
