import type { FastifyInstance } from "fastify";
import { loginSchema, registerSchema } from "@webradio/shared";
import type { AppConfig } from "../config/env.js";
import type { AuthService } from "../services/auth.service.js";
import type { createAuthHooks } from "../utils/auth-guard.js";

const REFRESH_COOKIE_NAME = "webradio_refresh";

export function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    authService: AuthService;
    config: AppConfig;
    authHooks: ReturnType<typeof createAuthHooks>;
  }
) {
  const isProd = process.env.NODE_ENV === "production";

  function setRefreshCookie(
    reply: import("fastify").FastifyReply,
    refreshToken: string
  ) {
    reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/auth",
      maxAge: deps.config.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60,
    });
  }

  app.post(
    "/auth/register",
    {
      config: {
        rateLimit: { max: 15, timeWindow: "1 minute" },
      },
    },
    async (request, reply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Données invalides.",
          issues: parsed.error.issues,
        });
      }

      const session = await deps.authService.register(parsed.data);
      setRefreshCookie(reply, session.refreshToken);
      return reply.status(201).send({
        user: session.user,
        accessToken: session.accessToken,
      });
    }
  );

  app.post(
    "/auth/login",
    {
      config: {
        rateLimit: { max: 20, timeWindow: "1 minute" },
      },
    },
    async (request, reply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Données invalides.",
          issues: parsed.error.issues,
        });
      }

      const session = await deps.authService.login(parsed.data);
      setRefreshCookie(reply, session.refreshToken);
      return reply.send({
        user: session.user,
        accessToken: session.accessToken,
      });
    }
  );

  app.post("/auth/refresh", async (request, reply) => {
    const rawToken = request.cookies[REFRESH_COOKIE_NAME];
    if (!rawToken) {
      return reply.status(401).send({
        error: "NO_REFRESH_TOKEN",
        message: "Aucune session active.",
      });
    }

    const session = await deps.authService.refresh(rawToken);
    setRefreshCookie(reply, session.refreshToken);
    return reply.send({
      user: session.user,
      accessToken: session.accessToken,
    });
  });

  app.post("/auth/logout", async (request, reply) => {
    const rawToken = request.cookies[REFRESH_COOKIE_NAME];
    if (rawToken) {
      await deps.authService.revokeRefreshToken(rawToken);
    }
    reply.clearCookie(REFRESH_COOKIE_NAME, { path: "/auth" });
    return reply.send({ ok: true });
  });

  app.get(
    "/auth/me",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const profile = await deps.authService.getUserProfile(
        request.authUser!.id
      );
      if (!profile) {
        return reply.status(404).send({
          error: "NOT_FOUND",
          message: "Utilisateur introuvable.",
        });
      }
      return reply.send({ user: profile });
    }
  );
}
