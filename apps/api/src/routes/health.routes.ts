import type { FastifyInstance } from "fastify";
import type { Database } from "@webradio/database";
import { sql } from "@webradio/database";
import type { Redis } from "ioredis";

export function registerHealthRoutes(
  app: FastifyInstance,
  deps: { db: Database; redis: Redis }
) {
  app.get("/health", async (_request, reply) => {
    const status = {
      ok: true,
      postgres: "down",
      redis: "down",
      timestamp: new Date().toISOString(),
    };

    try {
      await deps.db.execute(sql`SELECT 1`);
      status.postgres = "up";
    } catch {
      status.ok = false;
    }

    try {
      const pong = await deps.redis.ping();
      if (pong === "PONG") status.redis = "up";
    } catch {
      status.ok = false;
    }

    return reply.status(status.ok ? 200 : 503).send(status);
  });
}
