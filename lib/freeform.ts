const moodWords = new Set([
  "angry",
  "anxious",
  "bittersweet",
  "blue",
  "bold",
  "brave",
  "bright",
  "calm",
  "cheerful",
  "cozy",
  "curious",
  "dreamy",
  "eerie",
  "excited",
  "gentle",
  "gloomy",
  "happy",
  "hopeful",
  "joyful",
  "lonely",
  "melancholy",
  "mellow",
  "mischievous",
  "moody",
  "mysterious",
  "peaceful",
  "playful",
  "quiet",
  "sad",
  "sleepy",
  "soft",
  "spooky",
  "strange",
  "sweet",
  "tender",
  "wistful",
  "wonder"
]);

const charmBlocklist = new Set([
  "angry",
  "calm",
  "cozy",
  "dreamy",
  "happy",
  "medium",
  "mood",
  "sad",
  "silly",
  "spooky",
  "time"
]);

export const FREEFORM_LIMIT = 24;

function normalizeFreeform(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function hasOnlyWords(value: string) {
  return /^[a-z][a-z -]*[a-z]$/i.test(value);
}

export function cleanFreeform(value?: string) {
  const cleaned = normalizeFreeform(value ?? "");
  return cleaned.length > 0 ? cleaned : undefined;
}

export function validateCustomMood(value?: string) {
  const cleaned = cleanFreeform(value);

  if (!cleaned) return { valid: true, value: undefined, message: "" };
  if (cleaned.length > FREEFORM_LIMIT) {
    return { valid: false, value: cleaned, message: `Keep it under ${FREEFORM_LIMIT} characters.` };
  }
  if (!hasOnlyWords(cleaned)) {
    return { valid: false, value: cleaned, message: "Use letters, spaces, or hyphens only." };
  }

  const words = cleaned.split(/[ -]/).filter(Boolean);
  const looksLikeMood =
    words.some((word) => moodWords.has(word)) ||
    cleaned.endsWith("ful") ||
    cleaned.endsWith("y") ||
    cleaned.endsWith("ive") ||
    cleaned.endsWith("ous");

  if (!looksLikeMood) {
    return { valid: false, value: cleaned, message: "Use an actual mood, like wistful or playful." };
  }

  return { valid: true, value: cleaned, message: "" };
}

export function validateCustomCharm(value?: string) {
  const cleaned = cleanFreeform(value);

  if (!cleaned) return { valid: true, value: undefined, message: "" };
  if (cleaned.length > FREEFORM_LIMIT) {
    return { valid: false, value: cleaned, message: `Keep it under ${FREEFORM_LIMIT} characters.` };
  }
  if (!hasOnlyWords(cleaned)) {
    return { valid: false, value: cleaned, message: "Use letters, spaces, or hyphens only." };
  }

  const words = cleaned.split(/[ -]/).filter(Boolean);

  if (words.length > 3) {
    return { valid: false, value: cleaned, message: "Use a small charm, not a full prompt." };
  }
  if (words.some((word) => charmBlocklist.has(word))) {
    return { valid: false, value: cleaned, message: "Use a visual charm, like ribbons or candles." };
  }

  return { valid: true, value: cleaned, message: "" };
}
