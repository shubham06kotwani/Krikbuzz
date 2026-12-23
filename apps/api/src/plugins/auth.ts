import type { FastifyReply, FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";
import type { Role } from "@krikbuzz/shared";
import { config } from "../config.js";

export interface AuthUser {
  userId: string;
  email: string;
  name: string;
  role: Role;
}

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

export function signToken(payload: AuthUser): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
}

export function verifyToken(token: string): AuthUser {
  return jwt.verify(token, config.jwtSecret) as AuthUser;
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const header = request.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return reply.code(401).send({ error: "Missing Bearer token" });
  }

  const token = header.slice(7).trim();
  try {
    request.user = verifyToken(token);
  } catch {
    return reply.code(401).send({ error: "Invalid or expired token" });
  }
}

export function requireRole(role: Role) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    await requireAuth(request, reply);
    if (reply.sent) {
      return;
    }
    if (!request.user || request.user.role !== role) {
      return reply.code(403).send({ error: "Forbidden" });
    }
  };
}