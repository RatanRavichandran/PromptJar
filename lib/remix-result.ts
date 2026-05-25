import { remixResultSchema, type ModelRemix } from "@/lib/remix-schema";
import type { RemixResult, SourcePrompt } from "@/lib/types";

export const OPENAI_FAILURE_MESSAGE =
  "OpenAI failed to create a drawing prompt. Please try pulling another slip.";

export function composeRemixResult(modelResult: ModelRemix, sourcePrompts: SourcePrompt[]): RemixResult {
  return remixResultSchema.parse({
    ...modelResult,
    sourcePromptIds: sourcePrompts.map((prompt) => prompt.id),
    sourcePrompts: sourcePrompts.map((prompt) => ({
      id: prompt.id,
      prompt: prompt.prompt,
      sourceList: prompt.sourceList,
      sourceYear: prompt.sourceYear
    }))
  });
}
