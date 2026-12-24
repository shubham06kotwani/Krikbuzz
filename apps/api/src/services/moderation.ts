import { redis } from "../plugins/redis.js";
import { generateAiText, isAiEnabled } from "./ai.js";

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
