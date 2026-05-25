export const moodOptions = [
  "cozy",
  "dreamy",
  "silly",
  "spooky-cute",
  "calm",
  "adventurous"
] as const;

export const timeLimitOptions = ["5", "10", "20", "45+"] as const;
export const difficultyOptions = ["easy", "medium", "detailed"] as const;
export const drawingTypeOptions = [
  "character",
  "object",
  "scene",
  "creature",
  "pattern"
] as const;
export const charmOptions = [
  "books",
  "stars",
  "rain",
  "flowers",
  "ghosts",
  "cats",
  "tea",
  "mushrooms",
  "lanterns"
] as const;

export type Mood = (typeof moodOptions)[number];
export type TimeLimit = (typeof timeLimitOptions)[number];
export type Difficulty = (typeof difficultyOptions)[number];
export type DrawingType = (typeof drawingTypeOptions)[number];
export type Charm = (typeof charmOptions)[number];

export type UserAnswers = {
  mood: Mood;
  timeLimit: TimeLimit;
  difficulty: Difficulty;
  drawingType: DrawingType;
  charm: Charm;
  customMood?: string;
  customCharm?: string;
};

export type SourcePrompt = {
  id: string;
  prompt: string;
  sourceList: string;
  sourceMonth: string;
  sourceYear: number;
  moods: Mood[];
  categories: string[];
  difficulty: Difficulty;
  drawingTypes: DrawingType[];
  visualTags: string[];
  charms: Charm[];
  license: string;
};

export type SourcePromptCitation = Pick<SourcePrompt, "id" | "prompt" | "sourceList" | "sourceYear">;

export type RemixResult = {
  title: string;
  finalPrompt: string;
  sourcePromptIds: string[];
  sourcePrompts: SourcePromptCitation[];
  usedSeeds: string[];
  shareText: string;
};
