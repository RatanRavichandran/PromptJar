import type { UserAnswers } from "@/lib/types";

const palettes: Record<UserAnswers["mood"], string[]> = {
  cozy: ["warm lamplight", "quiet shelf corners", "soft socks", "a tiny pause"],
  dreamy: ["moonlit edges", "slow sparkles", "floating crumbs of light", "cloud-soft shapes"],
  silly: ["crooked little props", "over-serious expressions", "tiny hats", "friendly nonsense"],
  "spooky-cute": ["gentle shadows", "friendly hauntings", "candle glow", "not-too-scary magic"],
  calm: ["soft rain sounds", "still water", "slow leaves", "a quiet breath"],
  adventurous: ["folded maps", "small paths", "a brave little object", "the first step of a quest"]
};

const drawingNotes: Record<UserAnswers["drawingType"], string[]> = {
  character: ["give them a simple pose", "add one tiny accessory", "make the expression specific"],
  object: ["treat it like it has a little personality", "add one lived-in detail", "keep the silhouette clear"],
  scene: ["make the scene small enough to fit in a sketchbook margin", "use two or three clear objects", "leave space around the focal point"],
  creature: ["make it friendly before it is strange", "give it one memorable feature", "keep the body shape drawable"],
  pattern: ["make the repeated element simple", "vary one small detail each time", "let the charm carry the rhythm"]
};

const timeNotes: Record<UserAnswers["timeLimit"], string[]> = {
  "5": ["one subject, no background", "use big simple shapes"],
  "10": ["one subject plus one setting clue", "use only a few supporting details"],
  "20": ["one focal subject with two or three small details", "allow a small environment"],
  "45+": ["a fuller little scene is okay", "add layers, but keep the idea clear"]
};

function pick(values: string[], rng: () => number) {
  return values[Math.floor(rng() * values.length)] ?? values[0];
}

export function buildCreativeContext(answers: UserAnswers, rng: () => number = Math.random) {
  return {
    atmosphere: pick(palettes[answers.mood], rng),
    drawingNote: pick(drawingNotes[answers.drawingType], rng),
    timeNote: pick(timeNotes[answers.timeLimit], rng)
  };
}
