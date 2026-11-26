import type { FastifyReply, FastifyRequest } from "fastify";
import jwt from "jsonwebtoken";
import type { GlobalRole } from "@webradio/shared";
import type { AppConfig } from "../config/env.js";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  globalRole: GlobalRole;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser: AuthUser | null;
  }
}

export function signAccessToken(user: AuthUser, config: AppConfig): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      displayName: user.displayName,
      globalRole: user.globalRole,
    },
    config.JWT_ACCESS_SECRET,
    { expiresIn: config.JWT_ACCESS_TTL as jwt.SignOptions["expiresIn"] }
  );
}

export function verifyAccessToken(
  token: string,
  config: AppConfig
): AuthUser | null {
  try {
    const payload = jwt.verify(token, config.JWT_ACCESS_SECRET) as {
      sub: string;
      email: string;
      displayName: string;
      globalRole: GlobalRole;
    };
    return {
      id: payload.sub,
      email: payload.email,
      displayName: payload.displayName,
      globalRole: payload.globalRole,
    };
  } catch {
    return null;
  }
}

export function createAuthHooks(config: AppConfig) {
  async function attachOptionalUser(request: FastifyRequest): Promise<void> {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      request.authUser = null;
      return;
    }
    const token = header.slice(7).trim();
    request.authUser = verifyAccessToken(token, config);
  }

  async function requireAuth(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    await attachOptionalUser(request);
    if (!request.authUser) {
      return reply.status(401).send({
        error: "UNAUTHORIZED",
        message: "Authentification requise.",
      });
    }
  }

  async function requireSuperAdmin(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    await requireAuth(request, reply);
    if (reply.sent) return;
    if (request.authUser?.globalRole !== "super_admin") {
      return reply.status(403).send({
        error: "FORBIDDEN",
        message: "Accès réservé au Super Admin.",
      });
    }
  }

  return { attachOptionalUser, requireAuth, requireSuperAdmin };
}
