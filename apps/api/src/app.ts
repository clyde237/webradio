import Fastify, { type FastifyError } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import type { Database } from "@webradio/database";
import type { Redis } from "ioredis";
import type { AppConfig } from "./config/env.js";
import { registerAuthRoutes } from "./routes/auth.routes.js";
import { registerChannelRoutes } from "./routes/channels.routes.js";
import { registerEpisodeRoutes } from "./routes/episodes.routes.js";
import { registerHealthRoutes } from "./routes/health.routes.js";
import { registerPlanRoutes } from "./routes/plans.routes.js";
import { AuthService } from "./services/auth.service.js";
import { ChannelService } from "./services/channel.service.js";
import { EpisodeService } from "./services/episode.service.js";
import { StorageService } from "./services/storage.service.js";
import { createAuthHooks } from "./utils/auth-guard.js";

export interface AppDependencies {
  config: AppConfig;
  db: Database;
  redis: Redis;
  storageService?: StorageService;
  authService?: AuthService;
  channelService?: ChannelService;
  episodeService?: EpisodeService;
}

export async function buildApp(deps: AppDependencies) {
  const app = Fastify({
    logger: process.env.NODE_ENV !== "test",
  });

  app.decorateRequest("authUser", null);

  await app.register(cors, {
    origin: deps.config.CORS_ORIGIN.split(",").map((o) => o.trim()),
    credentials: true,
  });

  await app.register(cookie);

  await app.register(multipart, {
    limits: {
      fileSize: 100 * 1024 * 1024, // 100 MB max per audio upload
      files: 1,
    },
  });

  await app.register(rateLimit, {
    max: 120,
    timeWindow: "1 minute",
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    const statusCode =
      typeof error.statusCode === "number" && error.statusCode >= 400
        ? error.statusCode
        : 500;

    if (statusCode >= 500) {
      request.log.error(error, "Unhandled server error");
    }

    return reply.status(statusCode).send({
      error: statusCode >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR",
      message:
        statusCode >= 500
          ? "Une erreur interne est survenue."
          : error.message || "Requête invalide.",
    });
  });

  const authHooks = createAuthHooks(deps.config);
  const storageService =
    deps.storageService ?? new StorageService(deps.config);
  const authService =
    deps.authService ?? new AuthService(deps.db, deps.config);
  const channelService =
    deps.channelService ?? new ChannelService(deps.db, deps.config);
  const episodeService =
    deps.episodeService ??
    new EpisodeService(deps.db, storageService, channelService);

  registerHealthRoutes(app, { db: deps.db, redis: deps.redis });
  registerAuthRoutes(app, { authService, config: deps.config, authHooks });
  registerPlanRoutes(app, { db: deps.db });
  registerChannelRoutes(app, { channelService, authHooks });
  registerEpisodeRoutes(app, { episodeService, authHooks });

  return app;
}
