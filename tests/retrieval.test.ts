import { describe, expect, it } from "vitest";
import { allPrompts } from "@/lib/prompts";
import { scorePrompt, selectPrompts } from "@/lib/retrieval";
import type { UserAnswers } from "@/lib/types";

describe("prompt retrieval", () => {
  it("prioritizes matching mood, charm, drawing type, and effort", () => {
    const answers: UserAnswers = {
      mood: "cozy",
      timeLimit: "10",
      difficulty: "easy",
      drawingType: "object",
      charm: "books"
    };

    const selected = selectPrompts(answers, allPrompts, 5);

    expect(selected).toHaveLength(5);
    expect(selected[0].charms).toContain("books");
    expect(selected.some((prompt) => prompt.prompt.toLowerCase().includes("book"))).toBe(true);
  });

  it("scores direct charm matches above unrelated prompts", () => {
    const answers: UserAnswers = {
      mood: "spooky-cute",
      timeLimit: "20",
      difficulty: "medium",
      drawingType: "creature",
      charm: "ghosts"
    };
    const ghost = allPrompts.find((prompt) => prompt.prompt === "Ghost");
    const teacup = allPrompts.find((prompt) => prompt.prompt === "Teacup");

    expect(ghost).toBeDefined();
    expect(teacup).toBeDefined();
    expect(scorePrompt(ghost!, answers)).toBeGreaterThan(scorePrompt(teacup!, answers));
  });

  it("keeps very short drawing sessions biased toward easy prompts", () => {
    const answers: UserAnswers = {
      mood: "calm",
      timeLimit: "5",
      difficulty: "easy",
      drawingType: "object",
      charm: "tea"
    };

    const selected = selectPrompts(answers, allPrompts, 5);

    expect(selected.filter((prompt) => prompt.difficulty === "easy").length).toBeGreaterThanOrEqual(3);
  });

  it("diversifies the selected source prompt categories", () => {
    const answers: UserAnswers = {
      mood: "dreamy",
      timeLimit: "45+",
      difficulty: "medium",
      drawingType: "scene",
      charm: "stars"
    };

    const selected = selectPrompts(answers, allPrompts, { count: 5 });
    const categories = new Set(selected.flatMap((prompt) => prompt.categories));

    expect(categories.size).toBeGreaterThanOrEqual(4);
  });

  it("can avoid source prompts that were already pulled", () => {
    const answers: UserAnswers = {
      mood: "dreamy",
      timeLimit: "20",
      difficulty: "medium",
      drawingType: "scene",
      charm: "stars"
    };
    const firstPull = selectPrompts(answers, allPrompts, { count: 5 });
    const nextPull = selectPrompts(answers, allPrompts, {
      count: 5,
      randomize: true,
      avoidPromptIds: firstPull.map((prompt) => prompt.id),
      rng: () => 0.5
    });

    expect(nextPull.every((prompt) => !firstPull.some((used) => used.id === prompt.id))).toBe(true);
  });

  it("supports randomized pulls from the same answers", () => {
    const answers: UserAnswers = {
      mood: "cozy",
      timeLimit: "10",
      difficulty: "easy",
      drawingType: "character",
      charm: "books"
    };

    const lowRoll = selectPrompts(answers, allPrompts, {
      count: 5,
      randomize: true,
      rng: () => 0.02
    }).map((prompt) => prompt.id);
    const highRoll = selectPrompts(answers, allPrompts, {
      count: 5,
      randomize: true,
      rng: () => 0.98
    }).map((prompt) => prompt.id);

    expect(lowRoll).not.toEqual(highRoll);
  });
});
