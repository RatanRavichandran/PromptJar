import type { SourcePrompt, UserAnswers } from "@/lib/types";
import { cleanFreeform } from "@/lib/freeform";

type ScoredPrompt = {
  prompt: SourcePrompt;
  score: number;
};

type SelectionOptions = {
  count?: number;
  randomize?: boolean;
  rng?: () => number;
  avoidPromptIds?: string[];
};

const difficultyRank = {
  easy: 0,
  medium: 1,
  detailed: 2
} as const;

const moodAffinities: Record<UserAnswers["mood"], string[]> = {
  cozy: ["warm", "soft", "sleepy", "gentle", "home", "tea", "candle", "library"],
  dreamy: ["moon", "star", "cloud", "glow", "secret", "wonder", "sleepy", "night"],
  silly: ["tiny", "friendly", "pocket", "frog", "snail", "monster", "crown", "odd"],
  "spooky-cute": ["ghost", "bat", "pumpkin", "potion", "candle", "spell", "moon", "monster"],
  calm: ["rain", "cloud", "garden", "flower", "tea", "window", "herbs", "quiet"],
  adventurous: ["map", "path", "gate", "house", "lantern", "quest", "pocket", "travel"]
};

const charmAffinities: Record<UserAnswers["charm"], string[]> = {
  books: ["book", "library", "shelf", "pages", "bookmark", "note", "spellbook"],
  stars: ["star", "moon", "night", "glow", "sparkle", "crystal", "fireflies"],
  rain: ["rain", "cloud", "puddle", "boots", "window", "umbrella", "storm"],
  flowers: ["flower", "bouquet", "garden", "gate", "petals", "herbs", "leaves"],
  ghosts: ["ghost", "bat", "pumpkin", "potion", "candle", "monster", "spooky"],
  cats: ["cat", "paws", "scarf", "sleepy", "crown", "tea", "whiskers"],
  tea: ["tea", "teacup", "steam", "herbs", "party", "window", "candle"],
  mushrooms: ["mushroom", "snail", "frog", "forest", "garden", "leaf", "fireflies"],
  lanterns: ["lantern", "candle", "glow", "window", "path", "moon", "fireflies"]
};

function tokenize(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 1);
}

function unique(values: string[]) {
  return [...new Set(values)];
}

function promptTerms(prompt: SourcePrompt) {
  return tokenize(
    [
      prompt.prompt,
      ...prompt.moods,
      ...prompt.categories,
      prompt.difficulty,
      ...prompt.drawingTypes,
      ...prompt.visualTags,
      ...prompt.charms
    ].join(" ")
  );
}

function answerTerms(answers: UserAnswers) {
  return unique([
    answers.mood,
    answers.charm,
    answers.difficulty,
    answers.drawingType,
    ...moodAffinities[answers.mood],
    ...charmAffinities[answers.charm],
    ...tokenize(cleanFreeform(answers.customMood) ?? ""),
    ...tokenize(cleanFreeform(answers.customCharm) ?? "")
  ]);
}

function timeDifficultyBoost(timeLimit: UserAnswers["timeLimit"], prompt: SourcePrompt) {
  const rank = difficultyRank[prompt.difficulty];

  if (timeLimit === "5") {
    return rank === 0 ? 2 : rank === 1 ? 0.5 : -1;
  }

  if (timeLimit === "10") {
    return rank <= 1 ? 1.25 : -0.25;
  }

  if (timeLimit === "20") {
    return rank === 1 ? 1.25 : 0.75;
  }

  return rank === 2 ? 1.5 : 0.75;
}

export function scorePrompt(prompt: SourcePrompt, answers: UserAnswers) {
  let score = 0;
  const customMood = cleanFreeform(answers.customMood);
  const customCharm = cleanFreeform(answers.customCharm);
  const promptTokenSet = new Set(promptTerms(prompt));
  const matchedAnswerTerms = answerTerms(answers).filter((term) => promptTokenSet.has(term));

  if (prompt.moods.includes(answers.mood)) score += 4;
  if (prompt.charms.includes(answers.charm)) score += 5;
  if (prompt.drawingTypes.includes(answers.drawingType)) score += 3.5;
  if (prompt.difficulty === answers.difficulty) score += 3;
  if (prompt.categories.includes(answers.drawingType)) score += 1;
  if (prompt.visualTags.includes(answers.charm)) score += 1.5;
  score += Math.min(matchedAnswerTerms.length * 0.8, 4);

  const requestedRank = difficultyRank[answers.difficulty];
  const promptRank = difficultyRank[prompt.difficulty];
  const distance = Math.abs(requestedRank - promptRank);

  if (distance === 1) score += 0.75;
  if (distance > 1) score -= 1.5;

  if (customMood && tokenize(customMood).some((term) => promptTokenSet.has(term))) score += 3;
  if (customCharm && tokenize(customCharm).some((term) => promptTokenSet.has(term))) score += 4.5;

  score += timeDifficultyBoost(answers.timeLimit, prompt);

  return score;
}

function overlapCount(left: string[], right: string[]) {
  const rightSet = new Set(right);
  return left.filter((item) => rightSet.has(item)).length;
}

function diversityPenalty(candidate: SourcePrompt, selected: SourcePrompt[]) {
  const candidateTerms = promptTerms(candidate);

  return selected.reduce((penalty, current) => {
    const termOverlap = overlapCount(candidateTerms, promptTerms(current));
    const sameCharm = overlapCount(candidate.charms, current.charms);
    const sameType = overlapCount(candidate.drawingTypes, current.drawingTypes);
    const sameCategory = overlapCount(candidate.categories, current.categories);
    const sameSourceList = candidate.sourceList === current.sourceList ? 1 : 0;
    const sameDifficulty = candidate.difficulty === current.difficulty ? 1 : 0;

    return (
      penalty +
      termOverlap * 0.24 +
      sameCharm * 1.15 +
      sameType * 0.7 +
      sameCategory * 0.55 +
      sameSourceList * 0.55 +
      sameDifficulty * 0.22
    );
  }, 0);
}

function weightedPickIndex(
  candidates: ScoredPrompt[],
  selected: SourcePrompt[],
  rng: () => number
) {
  const adjusted = candidates.map((candidate) => ({
    score: candidate.score - diversityPenalty(candidate.prompt, selected),
    candidate
  }));
  const maxScore = Math.max(...adjusted.map((item) => item.score));
  const weights = adjusted.map((item) => Math.exp((item.score - maxScore) / 2.8) + 0.08);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = rng() * total;

  for (let index = 0; index < weights.length; index += 1) {
    cursor -= weights[index];

    if (cursor <= 0) {
      return index;
    }
  }

  return weights.length - 1;
}

export function selectPrompts(
  answers: UserAnswers,
  prompts: SourcePrompt[],
  countOrOptions: number | SelectionOptions = 5
) {
  const options =
    typeof countOrOptions === "number" ? { count: countOrOptions } : countOrOptions;
  const count = options.count ?? 5;
  const avoidPromptIds = new Set(options.avoidPromptIds ?? []);
  const eligiblePrompts = prompts.filter((prompt) => !avoidPromptIds.has(prompt.id));
  const promptPool = eligiblePrompts.length >= count ? eligiblePrompts : prompts;
  const scored = promptPool
    .map((prompt) => ({
      prompt,
      score: scorePrompt(prompt, answers)
    }))
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return left.prompt.id.localeCompare(right.prompt.id);
    });
  const candidatePool = scored.slice(
    0,
    options.randomize ? Math.max(count * 12, 50) : Math.max(count * 6, 18)
  );
  const selected: SourcePrompt[] = [];
  const rng = options.rng ?? Math.random;

  while (selected.length < count && candidatePool.length > 0) {
    const bestIndex = options.randomize
      ? weightedPickIndex(candidatePool, selected, rng)
      : candidatePool.reduce(
          (best, candidate, index) => {
            const adjustedScore =
              candidate.score -
              diversityPenalty(candidate.prompt, selected);

            if (adjustedScore > best.score) {
              return { index, score: adjustedScore };
            }

            return best;
          },
          { index: 0, score: Number.NEGATIVE_INFINITY }
        ).index;

    const [picked] = candidatePool.splice(bestIndex, 1) as [ScoredPrompt];
    selected.push(picked.prompt);
  }

  return selected;
}
