import { GoogleGenAI } from "@google/genai";
import { config } from "../config.js";

type ProviderName = "gemini" | "groq";

interface GenerateOptions {
  prompt: string;
  temperature?: number;
  json?: boolean;
}

const geminiClient = config.geminiApiKey
  ? new GoogleGenAI({ apiKey: config.geminiApiKey })
  : null;

const configuredProviders: ProviderName[] = [];
if (geminiClient) {
  configuredProviders.push("gemini");
}
if (config.groqApiKey) {
  configuredProviders.push("groq");
}

const RATE_LIMIT_COOLDOWN_MS = 15 * 60 * 1000;
const ERROR_COOLDOWN_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 12 * 1000;

const cooldownUntil: Record<ProviderName, number> = {
  gemini: 0,
  groq: 0
};

let roundRobinIndex = 0;

export function isAiEnabled(): boolean {
  return configuredProviders.length > 0;
}

function isRateLimitError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes("429") ||
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("rate_limit") ||
    message.includes("resource_exhausted") ||
    message.includes("too many requests")
  );
}

function sanitizeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return raw
    .replace(/AIza[0-9A-Za-z_-]+/g, "[REDACTED_GEMINI_KEY]")
    .replace(/gsk_[0-9A-Za-z_-]+/g, "[REDACTED_GROQ_KEY]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

function markProviderFailure(provider: ProviderName, error: unknown): void {
  const rateLimited = isRateLimitError(error);
  const durationMs = rateLimited ? RATE_LIMIT_COOLDOWN_MS : ERROR_COOLDOWN_MS;
  cooldownUntil[provider] = Date.now() + durationMs;
  const label = rateLimited ? "rate-limited/quota reached" : "error";
  console.warn(
    `AI provider "${provider}" ${label}; cooling down for ${Math.round(durationMs / 1000)}s. Detail: ${sanitizeErrorMessage(error)}`
  );
}

function getOrderedProviders(): ProviderName[] {
  if (configuredProviders.length === 0) {
    return [];
  }

  const now = Date.now();
  const healthy = configuredProviders.filter((provider) => cooldownUntil[provider] <= now);
  if (healthy.length === 0) {
    return [];
  }
  if (healthy.length === 1) {
    return healthy;
  }

  if (config.aiProvider === "gemini") {
    return ["gemini", "groq"];
  }
  if (config.aiProvider === "groq") {
    return ["groq", "gemini"];
  }

  const start = roundRobinIndex % healthy.length;
  roundRobinIndex += 1;
  return [...healthy.slice(start), ...healthy.slice(0, start)];
}

async function callGemini(options: GenerateOptions): Promise<string> {
  if (!geminiClient) {
    throw new Error("Gemini API key is not configured");
  }

  const response = await geminiClient.models.generateContent({
    model: config.geminiModel,
    contents: options.prompt,
    config: {
      temperature: options.temperature ?? 0.3,
      ...(options.json ? { responseMimeType: "application/json" } : {})
    }
  });

  return (response.text ?? "").trim();
}

async function callGroq(options: GenerateOptions): Promise<string> {
  if (!config.groqApiKey) {
    throw new Error("Groq API key is not configured");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.groqApiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.groqModel,
      messages: [{ role: "user", content: options.prompt }],
      temperature: options.temperature ?? 0.3,
      ...(options.json ? { response_format: { type: "json_object" } } : {})
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Groq HTTP ${response.status}: ${body.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };

  return (data.choices?.[0]?.message?.content ?? "").trim();
}

export async function generateAiText(
  options: GenerateOptions
): Promise<{ text: string; provider: ProviderName } | null> {
  const providers = getOrderedProviders();
  if (providers.length === 0) {
    return null;
  }

  for (const provider of providers) {
    try {
      const text =
        provider === "gemini" ? await callGemini(options) : await callGroq(options);
      if (text) {
        return { text, provider };
      }
      throw new Error(`Empty response from ${provider}`);
    } catch (error) {
      markProviderFailure(provider, error);
    }
  }

  return null;
}
