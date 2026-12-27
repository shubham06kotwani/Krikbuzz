import { redis } from "../plugins/redis.js";
import { generateAiText, isAiEnabled } from "./ai.js";

const BLOCKED_TERMS = [
  "fuck",
  "fucking",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "dick",
  "pussy",
  "cunt",
  "slut",
  "whore",
  "motherfucker",
  "madarchod",
  "behenchod",
  "chutiya",
  "bhosdike",
  "harami",
  "kamina",
  "randi",
  "faggot",
  "nigger",
  "retard",
  "kys"
];

const BLOCKED_REGEX = new RegExp(`\\b(${BLOCKED_TERMS.join("|")})\\b`, "i");
const SPAM_URL_REGEX = /(https?:\/\/|www\.|t\.me\/|bit\.ly\/)/i;
const FLOOD_REPEAT_REGEX = /(.)\1{9,}/;

function normalizeForFilter(input: string): string {
  return input
    .toLowerCase()
    .replace(/@/g, "a")
    .replace(/3/g, "e")
    .replace(/1/g, "i")
    .replace(/0/g, "o")
    .replace(/\$/g, "s")
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function localModerationCheck(
  text: string
): { allowed: boolean; reason: string } {
  if (SPAM_URL_REGEX.test(text)) {
    return { allowed: false, reason: "External links are not allowed in fan chat." };
  }
  if (FLOOD_REPEAT_REGEX.test(text)) {
    return { allowed: false, reason: "Repeated character spam is not allowed." };
  }
  const normalized = normalizeForFilter(text);
  if (BLOCKED_REGEX.test(normalized) || BLOCKED_REGEX.test(text)) {
    return { allowed: false, reason: "Abusive or offensive language detected." };
  }
  return { allowed: true, reason: "ok" };
}

export async function checkChatRateLimit(userId: string): Promise<boolean> {
  const key = `ratelimit:chat:${userId}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, 10);
  }
  return count <= 5;
}

export async function moderateChatText(
  text: string
): Promise<{ allowed: boolean; reason: string }> {
  const local = localModerationCheck(text);
  if (!local.allowed) {
    return local;
  }

  if (!isAiEnabled()) {
    return { allowed: true, reason: "ok" };
  }

  const prompt = `You are a cricket fan chat moderator.
Check whether the message below contains hate speech, slurs, harassment, threats, explicit sexual content, or severe spam.
Normal friendly banter about players or teams is allowed.
Return strictly JSON with shape {"allowed": boolean, "reason": string}.

Message: """${text}"""`;

  try {
    const result = await generateAiText({
      prompt,
      temperature: 0,
      json: true
    });

    if (!result) {
      return { allowed: true, reason: "moderation_unavailable" };
    }

    const parsed = JSON.parse(result.text) as {
      allowed?: boolean;
      reason?: string;
    };

    return {
      allowed: Boolean(parsed.allowed),
      reason: String(parsed.reason ?? "")
    };
  } catch {
    return { allowed: true, reason: "moderation_unavailable" };
  }
}
