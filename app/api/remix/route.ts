import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { NextResponse } from "next/server";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { buildCreativeContext } from "@/lib/creative-context";
import { allPrompts, findPromptsByIds } from "@/lib/prompts";
import { selectPrompts } from "@/lib/retrieval";
import { modelRemixSchema, userAnswersSchema } from "@/lib/remix-schema";
import { composeRemixResult, OPENAI_FAILURE_MESSAGE } from "@/lib/remix-result";

export const runtime = "nodejs";

const remixRequestSchema = z.object({
  answers: userAnswersSchema,
  avoidPromptIds: z.array(z.string()).max(30).optional(),
  selectedPromptIds: z.array(z.string()).max(5).optional(),
  selectedPrompts: z
    .array(
      z.object({
        id: z.string(),
        prompt: z.string()
      })
    )
    .max(5)
    .optional()
});

function isDevelopment() {
  return process.env.NODE_ENV !== "production";
}

async function logEvent(
  level: "info" | "warn" | "error",
  message: string,
  details: Record<string, unknown>
) {
  console[level](message, details);

  if (!isDevelopment()) return;

  try {
    const logDirectory = path.join(process.cwd(), ".logs");
    await mkdir(logDirectory, { recursive: true });
    await appendFile(
      path.join(logDirectory, "remix.log"),
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        level,
        message,
        ...details
      })}\n`
    );
  } catch (logError) {
    console.warn("Failed to write remix diagnostic log", logError);
  }
}

function errorDiagnostic(error: unknown) {
  if (!error || typeof error !== "object") {
    return {
      name: "UnknownError",
      message: String(error)
    };
  }

  const record = error as Record<string, unknown>;

  return {
    name: typeof record.name === "string" ? record.name : error.constructor.name,
    message: typeof record.message === "string" ? record.message : "No error message provided.",
    status: typeof record.status === "number" ? record.status : undefined,
    code: typeof record.code === "string" ? record.code : undefined,
    type: typeof record.type === "string" ? record.type : undefined,
    requestId:
      typeof record.request_id === "string"
        ? record.request_id
        : typeof record.requestID === "string"
          ? record.requestID
          : undefined
  };
}

function shouldRetryOpenAI(error: unknown) {
  const diagnostic = errorDiagnostic(error);
  return diagnostic.status === undefined || diagnostic.status === 429 || diagnostic.status >= 500;
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function pickAuthoritativePrompts(input: z.infer<typeof remixRequestSchema>) {
  const selectedIds =
    input.selectedPromptIds ?? input.selectedPrompts?.map((prompt) => prompt.id) ?? [];
  const fromClient = findPromptsByIds(selectedIds).slice(0, 5);

  if (fromClient.length >= 3) {
    return fromClient;
  }

  return selectPrompts(input.answers, allPrompts, {
    count: 3,
    randomize: true,
    avoidPromptIds: input.avoidPromptIds
  });
}

function buildSystemPrompt() {
  return [
    "You write short sketchbook prompts for a drawing prompt jar.",
    "Pick one source prompt as your subject. Add one small detail and a light background or setting — just enough to place the subject somewhere.",
    "Do not combine multiple source prompts. Do not stack objects, accessories, or sub-instructions.",
    "One sentence only. No second sentence.",
    "Write plainly. No robotic or flowery phrases.",
    "You may use the creative context as a light background or atmosphere hint.",
    "Match the tone and length of these examples exactly:",
    "A frog reading a tiny book under the rain.",
    "Draw a moth near a candle on a windowsill.",
    "A crow with a stolen coin on a mossy wall.",
    "Draw a cat in a too-big jacket on a rainy step.",
    "A ghost with hiccups in an empty hallway.",
    "Draw a snail with an umbrella on a garden path.",
    "A mushroom with a front door at the edge of a forest.",
    "A tired bear with one boot missing by a cold campfire."
  ].join(" ");
}

export async function POST(request: Request) {
  const localRequestId = crypto.randomUUID();
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    await logEvent("warn", "Jar remix request was not valid JSON", { localRequestId });

    return NextResponse.json(
      { error: "The jar slip request was not valid JSON.", localRequestId },
      { status: 400 }
    );
  }

  const parsedRequest = remixRequestSchema.safeParse(body);

  if (!parsedRequest.success) {
    await logEvent("warn", "Jar remix request failed validation", {
      localRequestId,
      issues: parsedRequest.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    });

    return NextResponse.json(
      {
        error: "The jar slip request was missing a few drawing preferences.",
        localRequestId,
        issues: isDevelopment()
          ? parsedRequest.error.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message
            }))
          : undefined
      },
      { status: 400 }
    );
  }

  const sourcePrompts = pickAuthoritativePrompts(parsedRequest.data);
  const model = process.env.OPENAI_MODEL ?? "gpt-5.5";
  const creativeContext = buildCreativeContext(parsedRequest.data.answers);

  await logEvent("info", "Jar remix request started", {
    localRequestId,
    model,
    mood: parsedRequest.data.answers.mood,
    customMood: parsedRequest.data.answers.customMood || undefined,
    difficulty: parsedRequest.data.answers.difficulty,
    drawingType: parsedRequest.data.answers.drawingType,
    charm: parsedRequest.data.answers.charm,
    customCharm: parsedRequest.data.answers.customCharm || undefined,
    avoidedPromptCount: parsedRequest.data.avoidPromptIds?.length ?? 0,
    sourcePromptIds: sourcePrompts.map((prompt) => prompt.id),
    creativeContext
  });

  if (!process.env.OPENAI_API_KEY) {
    await logEvent("warn", "Jar remix missing OPENAI_API_KEY", { localRequestId, model });

    return NextResponse.json(
      {
        error: OPENAI_FAILURE_MESSAGE,
        detail: "OPENAI_API_KEY is not configured.",
        localRequestId
      },
      { status: 503 }
    );
  }

  try {
    const client = new OpenAI();

    let response: Awaited<ReturnType<typeof client.responses.parse>> | undefined;
    let lastOpenAIError: unknown;

    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        await logEvent("info", "OpenAI remix attempt started", {
          localRequestId,
          model,
          sourcePromptIds: sourcePrompts.map((prompt) => prompt.id),
          attempt
        });

        response = await client.responses.parse({
          model,
          input: [
            {
              role: "system",
              content: buildSystemPrompt()
            },
            {
              role: "user",
              content: JSON.stringify({
                answers: parsedRequest.data.answers,
                creativeContext,
                sourcePrompts: sourcePrompts.map((prompt) => ({
                  id: prompt.id,
                  prompt: prompt.prompt
                })),
                requiredOutput: {
                  title: "short natural title, no colon",
                  finalPrompt:
                    "one sentence. One subject from the source prompts, one small detail at most. Nothing else.",
                  usedSeeds:
                    "2-4 words or short phrases from the source prompts that appear in the final prompt",
                  shareText: "friendly share-ready text, not salesy"
                }
              })
            }
          ],
          reasoning: {
            effort: "low"
          },
          text: {
            format: zodTextFormat(modelRemixSchema, "drawing_prompt_remix"),
            verbosity: "low"
          },
          max_output_tokens: 900
        });

        break;
      } catch (attemptError) {
        lastOpenAIError = attemptError;
        const diagnostic = errorDiagnostic(attemptError);

        await logEvent("warn", "OpenAI remix attempt failed", {
          localRequestId,
          model,
          attempt,
          ...diagnostic
        });

        if (attempt === 2 || !shouldRetryOpenAI(attemptError)) {
          throw attemptError;
        }

        await sleep(500);
      }
    }

    if (!response) {
      throw lastOpenAIError ?? new Error("OpenAI response was not returned.");
    }

    if (!response.output_parsed) {
      throw new Error("OpenAI response did not include parsed output.");
    }

    const parsedOutput = modelRemixSchema.parse(response.output_parsed);

    await logEvent("info", "Jar remix request completed", {
      localRequestId,
      model,
      outputId: response.id,
      sourcePromptIds: sourcePrompts.map((prompt) => prompt.id)
    });

    return NextResponse.json(composeRemixResult(parsedOutput, sourcePrompts));
  } catch (error) {
    const diagnostic = errorDiagnostic(error);

    await logEvent("error", "OpenAI remix failed", {
      localRequestId,
      model,
      sourcePromptIds: sourcePrompts.map((prompt) => prompt.id),
      ...diagnostic
    });

    return NextResponse.json(
      {
        error: OPENAI_FAILURE_MESSAGE,
        localRequestId,
        detail: isDevelopment() ? diagnostic.message : undefined,
        openAIStatus: isDevelopment() ? diagnostic.status : undefined,
        openAICode: isDevelopment() ? diagnostic.code : undefined,
        openAIType: isDevelopment() ? diagnostic.type : undefined
      },
      { status: diagnostic.status && diagnostic.status >= 400 ? diagnostic.status : 502 }
    );
  }
}
