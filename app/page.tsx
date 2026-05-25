"use client";

import {
  ArrowRight,
  BookOpen,
  Brush,
  Cat,
  CloudRain,
  Coffee,
  Copy,
  Flower2,
  Ghost,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  WandSparkles
} from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { FREEFORM_LIMIT, validateCustomCharm, validateCustomMood } from "@/lib/freeform";
import { OPENAI_FAILURE_MESSAGE } from "@/lib/remix-result";
import { remixResultSchema } from "@/lib/remix-schema";
import type { Charm, DrawingType, RemixResult, UserAnswers } from "@/lib/types";

type Stage = "landing" | "questions" | "jar" | "result";
type AsyncStatus = "idle" | "loading" | "revealing" | "error";
type JarMode = "display" | "ready" | "mixing" | "open";
type RemixErrorPayload = {
  error?: string;
  detail?: string;
  localRequestId?: string;
  openAIStatus?: number;
  openAICode?: string;
  openAIType?: string;
};

const initialAnswers: UserAnswers = {
  mood: "cozy",
  timeLimit: "10",
  difficulty: "easy",
  drawingType: "character",
  charm: "books",
  customMood: "",
  customCharm: ""
};

const moodChoices = [
  { value: "cozy", label: "Cozy", hint: "warm corners and soft light" },
  { value: "dreamy", label: "Dreamy", hint: "stars, clouds, and impossible tiny things" },
  { value: "silly", label: "Silly", hint: "weird little guys with a lot to say" },
  { value: "spooky-cute", label: "Spooky-cute", hint: "gentle October magic" },
  { value: "calm", label: "Calm", hint: "the slow, satisfying kind" },
  { value: "adventurous", label: "Adventurous", hint: "maps, paths, and small quests" }
] as const;

const timeChoices = [
  { value: "5", label: "5 min", hint: "just a warm-up" },
  { value: "10", label: "10 min", hint: "quick and loose" },
  { value: "20", label: "20 min", hint: "enough to get into it" },
  { value: "45+", label: "45+ min", hint: "take your time :)" }
] as const;

const difficultyChoices = [
  { value: "easy", label: "Easy", hint: "keep it loose" },
  { value: "medium", label: "Medium", hint: "a bit more to explore" },
  { value: "detailed", label: "Detailed", hint: "the full thing" }
] as const;

const drawingTypeChoices = [
  { value: "character", label: "Character", hint: "someone tiny to meet" },
  { value: "object", label: "Object", hint: "one charming thing" },
  { value: "scene", label: "Scene", hint: "a place to get lost in" },
  { value: "creature", label: "Creature", hint: "friendly and strange" },
  { value: "pattern", label: "Pattern", hint: "fill a whole page" }
] as const;

const charmChoices = [
  { value: "books", label: "Books", Icon: BookOpen },
  { value: "stars", label: "Stars", Icon: Star },
  { value: "rain", label: "Rain", Icon: CloudRain },
  { value: "flowers", label: "Flowers", Icon: Flower2 },
  { value: "ghosts", label: "Ghosts", Icon: Ghost },
  { value: "cats", label: "Cats", Icon: Cat },
  { value: "tea", label: "Tea", Icon: Coffee },
  { value: "mushrooms", label: "Mushrooms", Icon: Sparkles },
  { value: "lanterns", label: "Lanterns", Icon: WandSparkles }
] as const;

const stageSteps: Array<{ key: Stage; label: string }> = [
  { key: "landing", label: "Warm up" },
  { key: "questions", label: "Tune" },
  { key: "jar", label: "Pull" },
  { key: "result", label: "Draw" }
];

const paperSlips = [
  { x: "15%", y: "57%", rotate: "-13deg", color: "#fff0bd" },
  { x: "52%", y: "54%", rotate: "11deg", color: "#ffd7d1" },
  { x: "34%", y: "43%", rotate: "23deg", color: "#d7f4e5" },
  { x: "10%", y: "70%", rotate: "8deg", color: "#e3ebff" },
  { x: "45%", y: "72%", rotate: "-8deg", color: "#fff7e3" },
  { x: "65%", y: "66%", rotate: "-22deg", color: "#f5d9ff" },
  { x: "24%", y: "31%", rotate: "7deg", color: "#f7ffd1" },
  { x: "57%", y: "32%", rotate: "-12deg", color: "#ffdfbf" },
  { x: "35%", y: "62%", rotate: "18deg", color: "#d7f7ff" },
  { x: "20%", y: "79%", rotate: "-18deg", color: "#fce5ef" },
  { x: "58%", y: "80%", rotate: "12deg", color: "#e7f8da" },
  { x: "39%", y: "19%", rotate: "-8deg", color: "#fff3c7" },
  { x: "4%", y: "47%", rotate: "19deg", color: "#e5dcff" },
  { x: "72%", y: "47%", rotate: "-5deg", color: "#ffd6e2" },
  { x: "46%", y: "5%", rotate: "10deg", color: "#d8f2ff" },
  { x: "18%", y: "15%", rotate: "-17deg", color: "#f7ebcf" },
  { x: "70%", y: "18%", rotate: "15deg", color: "#d8f5ee" },
  { x: "7%", y: "30%", rotate: "-4deg", color: "#ffe5bc" }
];

function wrapCanvasText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(" ");
  let line = "";
  let currentY = y;

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    const width = context.measureText(testLine).width;

    if (width > maxWidth && line) {
      context.fillText(line, x, currentY);
      line = word;
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }

  if (line) {
    context.fillText(line, x, currentY);
  }

  return currentY + lineHeight;
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

function StageRail({ stage }: { stage: Stage }) {
  const currentIndex = stageSteps.findIndex((step) => step.key === stage);

  return (
    <div className="stage-rail" aria-label="Prompt jar progress">
      {stageSteps.map((step, index) => (
        <span
          className="stage-pill"
          data-active={index <= currentIndex}
          data-current={step.key === stage}
          key={step.key}
        >
          <span className="stage-dot" />
          {step.label}
        </span>
      ))}
    </div>
  );
}

function JarIllustration({
  mode,
  disabled,
  onPull,
  result
}: {
  mode: JarMode;
  disabled?: boolean;
  onPull?: () => void;
  result?: RemixResult | null;
}) {
  return (
    <button
      className={`jar-button jar-button--${mode}`}
      disabled={disabled || !onPull}
      onClick={onPull}
      type="button"
      aria-label="Pull a paper slip from the drawing prompt jar"
    >
      <span className="jar-aura" />
      <span className="summon-slip" aria-hidden={!result}>
        <span className="summon-slip-rule" />
        <span className="summon-slip-title">{result?.title ?? "A prompt is forming"}</span>
        <span className="summon-slip-text">{result?.finalPrompt ?? "Paper, ink, and a tiny idea."}</span>
      </span>
      <span className="jar-lid">
        <span className="lid-ridges" />
      </span>
      <span className="jar-neck" />
      <span className="jar-glass">
        <span className="jar-liquid" />
        {paperSlips.map((slip, index) => (
          <span
            className="paper-slip"
            key={`${slip.x}-${slip.y}`}
            style={
              {
                "--slip-x": slip.x,
                "--slip-y": slip.y,
                "--slip-rotate": slip.rotate,
                "--slip-color": slip.color,
                "--slip-delay": `${index * 42}ms`
              } as CSSProperties
            }
          >
            <span />
          </span>
        ))}
        <span className="jar-spark jar-spark-one" />
        <span className="jar-spark jar-spark-two" />
        <span className="jar-spark jar-spark-three" />
        <span className="jar-shine" />
      </span>
      <span className="jar-foot" />
      <span className="jar-shadow" />
    </button>
  );
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("landing");
  const [answers, setAnswers] = useState<UserAnswers>(initialAnswers);
  const [result, setResult] = useState<RemixResult | null>(null);
  const [status, setStatus] = useState<AsyncStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [avoidPromptIds, setAvoidPromptIds] = useState<string[]>([]);
  const revealTimer = useRef<number | null>(null);

  const moodValidation = validateCustomMood(answers.customMood);
  const charmValidation = validateCustomCharm(answers.customCharm);
  const canPull = moodValidation.valid && charmValidation.valid;
  const jarMode: JarMode =
    status === "loading"
      ? "mixing"
      : status === "revealing" || stage === "result"
        ? "open"
        : stage === "jar"
          ? "ready"
          : "display";

  useEffect(() => {
    return () => {
      if (revealTimer.current) {
        window.clearTimeout(revealTimer.current);
      }
    };
  }, []);

  function updateAnswer<Key extends keyof UserAnswers>(key: Key, value: UserAnswers[Key]) {
    setAnswers((current) => ({
      ...current,
      [key]: value
    }));
  }

  function goToJar() {
    if (!canPull) {
      setStatus("error");
      setError("Check the custom mood or charm before pulling a slip.");
      return;
    }

    setStage("jar");
    setStatus("idle");
    setError(null);
  }

  async function pullPrompt() {
    if (!canPull) {
      setStage("questions");
      setStatus("error");
      setError("Check the custom mood or charm before pulling a slip.");
      return;
    }

    if (revealTimer.current) {
      window.clearTimeout(revealTimer.current);
      revealTimer.current = null;
    }

    setStage("jar");
    setStatus("loading");
    setError(null);
    setResult(null);
    setCopied(false);

    try {
      const response = await fetch("/api/remix", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          answers,
          avoidPromptIds
        })
      });
      const payload = await response.json();

      if (!response.ok) {
        const apiError = payload as RemixErrorPayload;
        console.error("Jar remix API failed", {
          status: response.status,
          error: apiError.error,
          detail: apiError.detail,
          localRequestId: apiError.localRequestId,
          openAIStatus: apiError.openAIStatus,
          openAICode: apiError.openAICode,
          openAIType: apiError.openAIType
        });

        throw new Error(
          [
            apiError.error ?? OPENAI_FAILURE_MESSAGE,
            apiError.detail,
            apiError.localRequestId ? `Request ID: ${apiError.localRequestId}` : undefined
          ]
            .filter(Boolean)
            .join(" ")
        );
      }

      const parsed = remixResultSchema.parse(payload);
      setResult(parsed);
      setAvoidPromptIds((current) =>
        [...parsed.sourcePromptIds, ...current]
          .filter((id, index, source) => source.indexOf(id) === index)
          .slice(0, 30)
      );
      setStatus("revealing");
      revealTimer.current = window.setTimeout(() => {
        setStage("result");
        setStatus("idle");
        revealTimer.current = null;
      }, 2100);
    } catch (caught) {
      console.error("Jar pull failed", caught);
      setStatus("error");
      setError(caught instanceof Error ? caught.message : OPENAI_FAILURE_MESSAGE);
    }
  }

  async function copyPrompt() {
    if (!result) return;

    const text = [result.title, "", result.finalPrompt].join("\n");

    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function createShareCard() {
    if (!result) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 900;
    const context = canvas.getContext("2d");

    if (!context) return;

    const gradient = context.createLinearGradient(0, 0, 1200, 900);
    gradient.addColorStop(0, "#fff3c4");
    gradient.addColorStop(0.38, "#d8fff4");
    gradient.addColorStop(0.72, "#ffe1dc");
    gradient.addColorStop(1, "#e6ddff");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 1200, 900);

    context.fillStyle = "rgba(33, 29, 42, 0.1)";
    for (let index = 0; index < 84; index += 1) {
      const x = (index * 173) % 1200;
      const y = (index * 97) % 900;
      context.beginPath();
      context.rect(x, y, index % 2 === 0 ? 5 : 3, index % 3 === 0 ? 5 : 3);
      context.fill();
    }

    drawRoundedRect(context, 130, 120, 940, 650, 8);
    context.fillStyle = "rgba(255, 250, 238, 0.92)";
    context.fill();
    context.strokeStyle = "#211d2a";
    context.lineWidth = 5;
    context.stroke();

    context.fillStyle = "#211d2a";
    context.font = "800 54px Georgia, serif";
    context.fillText(result.title, 190, 220);

    context.font = "500 40px Georgia, serif";
    wrapCanvasText(context, result.finalPrompt, 190, 315, 820, 58);

    context.font = "800 24px Arial, sans-serif";
    context.fillStyle = "#0f766e";
    context.fillText("Prompt Jar", 190, 735);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));

    if (!blob) return;

    const file = new File([blob], "cozy-drawing-prompt-jar.png", { type: "image/png" });

    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title: result.title,
        text: result.shareText,
        files: [file]
      });
      return;
    }

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cozy-drawing-prompt-jar.png";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand-mark" href="#top" aria-label="Prompt Jar">
          <Sparkles aria-hidden="true" size={18} />
          <span>Prompt Jar</span>
        </a>
        <StageRail stage={stage} />
      </header>

      <section
        className={`hero-scene ${stage !== "landing" ? "hero-scene--compact" : ""}`}
        id="top"
      >
        <div className="hero-copy">
          <p className="eyebrow">Your sketchbook ritual ✦</p>
          <h1>Prompt Jar</h1>
          <p className="hero-lede">
            You da real artist.
          </p>
          {stage === "landing" ? (
            <div className="hero-actions">
              <button className="primary-action" onClick={() => setStage("questions")} type="button">
                <WandSparkles aria-hidden="true" size={20} />
                Customize the jar
              </button>
              <button className="secondary-action" onClick={pullPrompt} type="button">
                <Brush aria-hidden="true" size={20} />
                Just start drawing
              </button>
            </div>
          ) : null}
        </div>
        <div className="hero-art">
          <JarIllustration mode={jarMode} disabled={stage === "landing"} result={result} />
        </div>
      </section>

      {stage === "questions" ? (
        <section className="question-flow" aria-label="Drawing prompt preferences">
          <div className="section-heading">
            <p className="eyebrow">A few quick questions</p>
            <h2>Tell it what you&apos;re in the mood for today.</h2>
          </div>

          <div className="question-grid">
            <div className="question-group question-group--wide">
              <div className="question-title">
                <span className="question-index">01</span>
                <h3>Mood</h3>
              </div>
              <div className="option-grid option-grid--wide">
                {moodChoices.map((choice) => (
                  <button
                    aria-pressed={answers.mood === choice.value}
                    className="choice-button"
                    key={choice.value}
                    onClick={() => updateAnswer("mood", choice.value)}
                    type="button"
                  >
                    <span>{choice.label}</span>
                    <small>{choice.hint}</small>
                  </button>
                ))}
              </div>
              <div className="freeform-control">
                <label htmlFor="custom-mood">Custom mood</label>
                <div className="freeform-input-row">
                  <input
                    aria-describedby="custom-mood-help"
                    aria-invalid={!moodValidation.valid}
                    id="custom-mood"
                    maxLength={FREEFORM_LIMIT}
                    onChange={(event) => updateAnswer("customMood", event.target.value)}
                    placeholder="wistful, playful, gentle"
                    value={answers.customMood ?? ""}
                  />
                  <span>
                    {(answers.customMood ?? "").length}/{FREEFORM_LIMIT}
                  </span>
                </div>
                <small
                  className={
                    moodValidation.valid ? "freeform-help" : "freeform-help freeform-help--error"
                  }
                  id="custom-mood-help"
                >
                  {moodValidation.valid ? "Optional, type anything you like. :)" : moodValidation.message}
                </small>
              </div>
            </div>

            <div className="question-group">
              <div className="question-title">
                <span className="question-index">02</span>
                <h3>Time</h3>
              </div>
              <div className="option-grid">
                {timeChoices.map((choice) => (
                  <button
                    aria-pressed={answers.timeLimit === choice.value}
                    className="choice-button"
                    key={choice.value}
                    onClick={() => updateAnswer("timeLimit", choice.value)}
                    type="button"
                  >
                    <span>{choice.label}</span>
                    <small>{choice.hint}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="question-group">
              <div className="question-title">
                <span className="question-index">03</span>
                <h3>Effort</h3>
              </div>
              <div className="option-grid">
                {difficultyChoices.map((choice) => (
                  <button
                    aria-pressed={answers.difficulty === choice.value}
                    className="choice-button"
                    key={choice.value}
                    onClick={() => updateAnswer("difficulty", choice.value)}
                    type="button"
                  >
                    <span>{choice.label}</span>
                    <small>{choice.hint}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="question-group">
              <div className="question-title">
                <span className="question-index">04</span>
                <h3>Format</h3>
              </div>
              <div className="option-grid">
                {drawingTypeChoices.map((choice) => (
                  <button
                    aria-pressed={answers.drawingType === choice.value}
                    className="choice-button"
                    key={choice.value}
                    onClick={() => updateAnswer("drawingType", choice.value as DrawingType)}
                    type="button"
                  >
                    <span>{choice.label}</span>
                    <small>{choice.hint}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="question-group question-group--wide">
              <div className="question-title">
                <span className="question-index">05</span>
                <h3>Charm</h3>
              </div>
              <div className="charm-grid">
                {charmChoices.map(({ value, label, Icon }) => (
                  <button
                    aria-pressed={answers.charm === value}
                    className="charm-button"
                    key={value}
                    onClick={() => updateAnswer("charm", value as Charm)}
                    title={label}
                    type="button"
                  >
                    <Icon aria-hidden="true" size={21} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="freeform-control">
                <label htmlFor="custom-charm">Custom charm</label>
                <div className="freeform-input-row">
                  <input
                    aria-describedby="custom-charm-help"
                    aria-invalid={!charmValidation.valid}
                    id="custom-charm"
                    maxLength={FREEFORM_LIMIT}
                    onChange={(event) => updateAnswer("customCharm", event.target.value)}
                    placeholder="candles, tiny ribbons"
                    value={answers.customCharm ?? ""}
                  />
                  <span>
                    {(answers.customCharm ?? "").length}/{FREEFORM_LIMIT}
                  </span>
                </div>
                <small
                  className={
                    charmValidation.valid ? "freeform-help" : "freeform-help freeform-help--error"
                  }
                  id="custom-charm-help"
                >
                  {charmValidation.valid ? "Optional. Go wild or keep it simple." : charmValidation.message}
                </small>
              </div>
            </div>
          </div>

          <div className="flow-actions">
            <button className="secondary-action" onClick={() => setStage("landing")} type="button">
              <RotateCcw aria-hidden="true" size={19} />
              Back
            </button>
            <button className="primary-action" disabled={!canPull} onClick={goToJar} type="button">
              <ArrowRight aria-hidden="true" size={20} />
              Ready, pull a slip
            </button>
          </div>
        </section>
      ) : null}

      {stage === "jar" ? (
        <section className="jar-stage" aria-live="polite">
          <div className="section-heading section-heading--center">
            <p className="eyebrow">The jar is warming up...</p>
            <h2>{status === "revealing" ? "Here it comes..." : "Give the jar a tap whenever you're ready."}</h2>
          </div>
          <JarIllustration
            mode={jarMode}
            disabled={status === "loading" || status === "revealing"}
            onPull={pullPrompt}
            result={result}
          />
          {status === "loading" ? <p className="status-text">Mixing your settings into something good...</p> : null}
          {status === "revealing" ? <p className="status-text">Almost ready...</p> : null}
          {status === "error" ? (
            <div className="error-panel" role="alert">
              <strong>{error ?? OPENAI_FAILURE_MESSAGE}</strong>
              <span>Double-check your API key, or try pulling again. Sometimes that works! :)</span>
            </div>
          ) : null}
          <div className="flow-actions flow-actions--center">
            <button
              className="secondary-action"
              disabled={status === "loading" || status === "revealing"}
              onClick={() => setStage("questions")}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={19} />
              Adjust
            </button>
            <button
              className="primary-action"
              disabled={status === "loading" || status === "revealing" || !canPull}
              onClick={pullPrompt}
              type="button"
            >
              <Brush aria-hidden="true" size={20} />
              Pull a slip
            </button>
          </div>
        </section>
      ) : null}

      {stage === "result" && result ? (
        <section className="result-stage" aria-live="polite">
          <div className="result-theater">
            <JarIllustration mode="open" disabled result={result} />
            <article className="result-slip">
              <p className="eyebrow">Here&apos;s your prompt ✦</p>
              <h2>{result.title}</h2>
              <p className="final-prompt">{result.finalPrompt}</p>
            </article>
          </div>

          <div className="flow-actions flow-actions--center">
            <button className="secondary-action" onClick={copyPrompt} type="button">
              <Copy aria-hidden="true" size={19} />
              {copied ? "Copied" : "Copy"}
            </button>
            <button className="secondary-action" onClick={createShareCard} type="button">
              <Share2 aria-hidden="true" size={19} />
              Share card
            </button>
            <button
              className="secondary-action"
              onClick={() => {
                setResult(null);
                setStage("questions");
              }}
              type="button"
            >
              <RotateCcw aria-hidden="true" size={19} />
              Start over
            </button>
            <button className="primary-action" onClick={pullPrompt} type="button">
              <WandSparkles aria-hidden="true" size={19} />
              Try another
            </button>
          </div>
        </section>
      ) : null}
    </main>
  );
}
