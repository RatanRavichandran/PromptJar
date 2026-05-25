import { describe, expect, it } from "vitest";
import { validateCustomCharm, validateCustomMood } from "@/lib/freeform";
import { userAnswersSchema } from "@/lib/remix-schema";

describe("freeform answer validation", () => {
  it("accepts actual mood words", () => {
    expect(validateCustomMood("wistful").valid).toBe(true);
    expect(validateCustomMood("quiet brave").valid).toBe(true);
  });

  it("rejects non-mood text in the mood field", () => {
    expect(validateCustomMood("teapot").valid).toBe(false);
    expect(validateCustomMood("123").valid).toBe(false);
  });

  it("accepts short visual charms", () => {
    expect(validateCustomCharm("candles").valid).toBe(true);
    expect(validateCustomCharm("tiny ribbons").valid).toBe(true);
  });

  it("rejects charm text that is too broad or mood-like", () => {
    expect(validateCustomCharm("cozy").valid).toBe(false);
    expect(validateCustomCharm("a very long full drawing prompt").valid).toBe(false);
  });

  it("applies the same checks to API answers", () => {
    const result = userAnswersSchema.safeParse({
      mood: "cozy",
      timeLimit: "10",
      difficulty: "easy",
      drawingType: "character",
      charm: "books",
      customMood: "playful",
      customCharm: "candles"
    });

    expect(result.success).toBe(true);
  });
});
