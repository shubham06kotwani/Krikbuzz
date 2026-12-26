import { z } from "zod";

export const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(60)
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const predictionSchema = z.object({
  innings: z.number().int().positive(),
  over: z.number().int().min(0),
  bucket: z.enum(["0-5", "6-10", "11+"])
});

export const chatSchema = z.object({
  text: z.string().min(1).max(300)
});

export const askSchema = z.object({
  question: z.string().min(2).max(300)
});

export const reactionSchema = z.object({
  type: z.enum(["fire", "clap", "shock", "six"])
});
