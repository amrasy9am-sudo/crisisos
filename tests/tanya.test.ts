import { describe, expect, it } from "vitest";
import { intentOf, isEmergency, normalise } from "@/lib/tanya/normalise";
import { findPlace } from "@/lib/tanya/places";
import { answerWithRules } from "@/lib/tanya/answer";
import { parseStation } from "@/lib/parse";
import sample from "../data/sample-flood-warning.json";
import type { Station } from "@/lib/types";

const stations = (sample as Record<string, unknown>[]).map(parseStation).filter(Boolean) as Station[];

describe("normalise", () => {
  it("turns Kelantan dialect into standard Malay", () => {
    expect(normalise("bah doh sapa ghumoh kawe ko")).toBe("banjir sudah sampai rumah saya ke");
  });
  it("handles northern dialect and short forms", () => {
    expect(normalise("ayaq dah naik ka skrg")).toBe("air sudah naik ke sekarang");
    expect(normalise("mak aku x leh jalan jauh")).toBe("mak saya tidak boleh jalan jauh");
  });
  it("collapses stretched letters", () => {
    expect(normalise("tolonggggg")).toBe("tolong");
  });
});

describe("emergencies", () => {
  it.each(["tolong saya air dah masuk rumah", "kami terperangkap atas bumbung", "help me trapped", "anak saya hanyut"])("%s is an emergency", (m) => {
    expect(isEmergency(m)).toBe(true);
  });
  it("a polite request is not an emergency", () => {
    expect(isEmergency("tolong bgtau paras sungai kat kuantan")).toBe(false);
  });
});

describe("intentOf", () => {
  it.each([
    ["bah doh sapa pasir mas ko", "river"],
    ["ada amaran hujan tak", "warning"],
    ["kena pindah ke mana", "evacuate"],
    ["nak bawa apa dalam beg kecemasan", "prepare"],
    ["lepas banjir nak bersih rumah mcm mana", "after"],
    ["siapa menang bola semalam", "offtopic"],
  ] as const)("%s → %s", (m, want) => expect(intentOf(m)).toBe(want));
});

describe("findPlace", () => {
  it.each([
    ["kawe duk kg lemal", "Kg. Lemal"],
    ["ayaq naik ka kat pokok sena", "Pokok Sena"],
    ["banjir kat KB teruk ke", "Kota Bharu"],
    ["rumah mak kat kuala krai", "Kuala Krai"],
  ])("%s → %s", (m, want) => expect(findPlace(m, stations)?.name).toBe(want));
});

describe("answerWithRules", () => {
  it("always gives 999 in an emergency", () => {
    expect(answerWithRules("tolong saya air dah masuk rumah", stations, [], "live").text).toContain("999");
  });
  it("grounds river answers in a gauge and says it is not official", () => {
    const r = answerWithRules("bah doh sapa ghumoh kawe ko? kawe duk kg lemal", stations, [], "live");
    expect(r.text).toMatch(/Risiko banjir di kawasan Kg\. Lemal/);
    expect(r.text).toMatch(/bukan amaran rasmi/);
    expect(r.sources.length).toBeGreaterThan(0);
  });
  it("asks for a place when none is given", () => {
    expect(answerWithRules("banjir dah sampai ke", stations, [], "live").text).toMatch(/nama tempat/);
  });
  it("declines off-topic questions", () => {
    expect(answerWithRules("siapa menang bola semalam", stations, [], "live").text).toMatch(/cuma boleh bantu/);
  });
});
