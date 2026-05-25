import { z } from "zod";
import {
  charmOptions,
  difficultyOptions,
  drawingTypeOptions,
  moodOptions,
  timeLimitOptions
} from "@/lib/types";
import { FREEFORM_LIMIT, validateCustomCharm, validateCustomMood } from "@/lib/freeform";

export const userAnswersSchema = z.object({
  mood: z.enum(moodOptions),
  timeLimit: z.enum(timeLimitOptions),
  difficulty: z.enum(difficultyOptions),
  drawingType: z.enum(drawingTypeOptions),
  charm: z.enum(charmOptions),
  customMood: z.string().max(FREEFORM_LIMIT).optional(),
  customCharm: z.string().max(FREEFORM_LIMIT).optional()
}).superRefine((answers, context) => {
  const mood = validateCustomMood(answers.customMood);
  const charm = validateCustomCharm(answers.customCharm);

  if (!mood.valid) {
    context.addIssue({
      code: "custom",
      path: ["customMood"],
      message: mood.message
    });
  }

  if (!charm.valid) {
    context.addIssue({
      code: "custom",
      path: ["customCharm"],
      message: charm.message
    });
  }
});

export const modelRemixSchema = z.object({
  title: z.string().min(3).max(70),
  finalPrompt: z.string().min(30).max(200),
  usedSeeds: z.array(z.string().min(1).max(40)).min(2).max(4),
  shareText: z.string().min(30).max(280)
});

export const sourcePromptCitationSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  sourceList: z.string().min(1),
  sourceYear: z.number().int()
});

export const remixResultSchema = modelRemixSchema.extend({
  sourcePromptIds: z.array(z.string().min(1)).min(1).max(5),
  sourcePrompts: z.array(sourcePromptCitationSchema).min(1).max(5)
});

export type ModelRemix = z.infer<typeof modelRemixSchema>;
