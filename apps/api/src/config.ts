import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  JWT_SECRET: z.string().min(8).default("krikbuzz-dev-secret-change-me"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default("gemini-3.5-flash-lite"),
  GROQ_API_KEY: z.string().optional().default(""),
  GROQ_MODEL: z.string().optional().default("openai/gpt-oss-20b"),
  AI_PROVIDER: z.enum(["auto", "gemini", "groq"]).optional().default("auto"),
  ENABLE_SIMULATOR: z.string().optional().default("true")
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = {
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  redisUrl: parsed.data.REDIS_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  geminiApiKey: parsed.data.GEMINI_API_KEY.trim(),
  geminiModel: parsed.data.GEMINI_MODEL.trim(),
  groqApiKey: parsed.data.GROQ_API_KEY.trim(),
  groqModel: parsed.data.GROQ_MODEL.trim(),
  aiProvider: parsed.data.AI_PROVIDER,
  enableSimulator: parsed.data.ENABLE_SIMULATOR === "true"
};