import { describe, expect, it } from "vitest";
import { allPrompts, promptExists } from "@/lib/prompts";
import { composeRemixResult } from "@/lib/remix-result";
import { remixResultSchema } from "@/lib/remix-schema";

describe("remix result schema", () => {
  it("composes a validated result with authoritative source citations", () => {
    const sources = allPrompts.slice(0, 3);
    const result = composeRemixResult(
      {
        title: "Mushroom Library Glow",
        finalPrompt:
          "Draw a tiny mushroom librarian reading beside a lantern. Add one warm window and one little book stack.",
        usedSeeds: ["Mushroom", "Lantern", "Book"],
        shareText:
          "A tiny mushroom librarian reads beside a lantern, with one warm window and a book stack."
      },
      sources
    );

    expect(result.sourcePromptIds).toEqual(sources.map((source) => source.id));
    expect(remixResultSchema.parse(result)).toEqual(result);
  });

  it("rejects malformed model-shaped data before the UI renders it", () => {
    const invalid = {
      title: "Tiny",
      finalPrompt: "Too short",
      usedSeeds: [],
      shareText: "Too short",
      sourcePromptIds: [],
      sourcePrompts: []
    };

    expect(() => remixResultSchema.parse(invalid)).toThrow();
  });

  it("keeps every cited source id traceable to enriched prompt data", () => {
    const sources = allPrompts.slice(3, 8);
    const result = composeRemixResult(
      {
        title: "Ghost Rain Teacup",
        finalPrompt:
          "Draw a shy little ghost holding a teacup under gentle rain. Add soft stars in the puddles.",
        usedSeeds: ["Ghost", "Rain", "Teacup"],
        shareText:
          "A shy ghost, a rainy teacup, and soft starry puddles make a tiny drawing prompt."
      },
      sources
    );

    expect(result.sourcePromptIds.every((id) => promptExists(id))).toBe(true);
  });
});
