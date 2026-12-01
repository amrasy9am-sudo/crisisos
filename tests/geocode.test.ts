import { describe, expect, it } from "vitest";
import { parseNominatim } from "@/lib/geocode";

describe("parseNominatim", () => {
  it("builds a readable name with the surrounding area", () => {
    expect(
      parseNominatim({ lat: "4.2071", lon: "100.6612", name: "Taman Samudera", address: { suburb: "Seri Manjung", state: "Perak" } }),
    ).toEqual({ name: "Taman Samudera, Seri Manjung", lat: 4.2071, lon: 100.6612, state: "Perak" });
  });
  it("rejects points outside Malaysia", () => {
    expect(parseNominatim({ lat: "1.29", lon: "98.1", name: "Somewhere" })).toBeNull();
  });
});
