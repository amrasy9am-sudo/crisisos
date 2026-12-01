import "server-only";
import { generateText, stepCountIs, tool } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import type { Station, Warning } from "../types";
import { nearest, riskAt } from "../geo";
import { LEXICON } from "./lexicon";
import { findPlace } from "./places";
import { normalise, isEmergency } from "./normalise";
import { answerWithRules, describeStation, type TanyaReply } from "./answer";

const MODEL = process.env.CRISISOS_MODEL ?? "claude-haiku-5-5";

function system(source: "live" | "sample") {
  const hints = Object.entries(LEXICON)
    .slice(0, 80)
    .map(([k, v]) => `${k}=${v}`)
    .join(", ");
  return `You are Tanya CrisisOS, a flood information assistant for people in Malaysia.
This is a DEMONSTRATION project, not an official warning service.

Rules you must follow:
- Answer in simple Bahasa Melayu (Grade 5 reading level) unless the user writes in English. Keep answers under 120 words.
- Users often write in Kelantan, Terengganu or northern dialect, slang or short forms. Common words: ${hints}.
- Never state a river level, warning or risk from memory. Always call a tool first and use only what it returns.
- Always say the time of the reading and that it comes from JPS (Public InfoBanjir) or MET Malaysia (data.gov.my)${source === "sample" ? " (NOTE: the data is currently a SAMPLE snapshot, say so clearly)" : ""}.
- If data is missing or old, say so. Do not guess.
- If anyone may be in danger, tell them to call 999 first. You cannot send rescue; never imply you can.
- Official warnings from JPS, MET Malaysia and NADMA always come first. Do not contradict them.
- Only discuss floods, weather warnings, evacuation, preparation and recovery. Politely decline anything else.
- If you cannot tell where the user is, ask for the name of their village or town.`;
}

/** Answer a question with the language model and live-data tools. Falls back to rules on any failure. */
export async function answer(
  message: string,
  history: { role: "user" | "assistant"; content: string }[],
  stations: Station[],
  warnings: Warning[],
  source: "live" | "sample",
): Promise<TanyaReply> {
  if (!process.env.ANTHROPIC_API_KEY || isEmergency(message)) {
    return answerWithRules(message, stations, warnings, source);
  }
  const sources = new Set<string>();
  const tools = {
    find_place: tool({
      description: "Resolve a village, town or district name (any spelling or dialect) to coordinates.",
      inputSchema: z.object({ text: z.string().describe("the place name or the user's whole sentence") }),
      execute: async ({ text }) => findPlace(text, stations) ?? { error: "place not found" },
    }),
    risk_at: tool({
      description: "Indicative flood risk and the nearest JPS river gauges for a coordinate.",
      inputSchema: z.object({ lat: z.number(), lon: z.number() }),
      execute: async ({ lat, lon }) => {
        sources.add(source === "live" ? "JPS Public InfoBanjir" : "sample data");
        const r = riskAt(stations, { lat, lon });
        return {
          risk: r.level,
          reason: r.reasonMs,
          gauges: r.nearby.slice(0, 4).map((s) => ({ km: Number(s.km.toFixed(1)), summary: describeStation(s) })),
        };
      },
    }),
    gauges_in_state: tool({
      description: "Gauges at alert level or above in a state, most severe first.",
      inputSchema: z.object({ state: z.string() }),
      execute: async ({ state }) => {
        sources.add(source === "live" ? "JPS Public InfoBanjir" : "sample data");
        const list = stations
          .filter((s) => s.state.toLowerCase().includes(state.toLowerCase()))
          .filter((s) => s.status === "danger" || s.status === "warning" || s.status === "alert")
          .slice(0, 8);
        return list.length ? list.map(describeStation) : { note: `No gauges at alert level or above in ${state}.` };
      },
    }),
    active_warnings: tool({
      description: "Active MET Malaysia weather warnings.",
      inputSchema: z.object({}),
      execute: async () => {
        sources.add(source === "live" ? "MET Malaysia via data.gov.my" : "sample data");
        return warnings.slice(0, 5).map((w) => ({ title: w.titleMs || w.titleEn, text: w.textMs || w.textEn, validTo: w.validTo }));
      },
    }),
    nearest_gauges: tool({
      description: "The nearest river gauges to a coordinate, regardless of status.",
      inputSchema: z.object({ lat: z.number(), lon: z.number() }),
      execute: async ({ lat, lon }) => {
        sources.add(source === "live" ? "JPS Public InfoBanjir" : "sample data");
        return nearest(stations, { lat, lon }, 3).map((s) => ({ km: Number(s.km.toFixed(1)), summary: describeStation(s) }));
      },
    }),
  };
  try {
    const result = await generateText({
      model: anthropic(MODEL),
      system: system(source),
      messages: [...history.slice(-6), { role: "user", content: message }],
      tools,
      stopWhen: stepCountIs(5),
      maxOutputTokens: 500,
    });
    const text = result.text.trim();
    if (!text) throw new Error("empty answer");
    return { text, understood: normalise(message), sources: [...sources], mode: "ai" };
  } catch (e) {
    console.error("tanya ai failed, using rules", e);
    return answerWithRules(message, stations, warnings, source);
  }
}
