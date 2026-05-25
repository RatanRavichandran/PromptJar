import { describe, expect, it } from "vitest";
import { allPrompts } from "@/lib/prompts";

describe("source dataset", () => {
  it("contains an expanded multi-source prompt pool", () => {
    expect(allPrompts.length).toBeGreaterThanOrEqual(90);
    expect(new Set(allPrompts.map((prompt) => prompt.id)).size).toBe(allPrompts.length);
  });

  it("includes source packs beyond the original drawing prompts", () => {
    const sourceLists = new Set(allPrompts.map((prompt) => prompt.sourceList));

    expect([...sourceLists].some((source) => source.includes("Met Open Access"))).toBe(true);
    expect([...sourceLists].some((source) => source.includes("Smithsonian Open Access"))).toBe(
      true
    );
    expect([...sourceLists].some((source) => source.includes("Wikidata CC0"))).toBe(true);
  });
});
