import enrichedPrompts from "@/data/enriched-prompts.json";
import additionalPrompts from "@/data/additional-prompts.json";
import type { SourcePrompt } from "@/lib/types";

export const allPrompts = [...enrichedPrompts, ...additionalPrompts] as SourcePrompt[];

const promptById = new Map(allPrompts.map((prompt) => [prompt.id, prompt]));

export function findPromptsByIds(ids: string[]) {
  return ids
    .map((id) => promptById.get(id))
    .filter((prompt): prompt is SourcePrompt => Boolean(prompt));
}

export function promptExists(id: string) {
  return promptById.has(id);
}
