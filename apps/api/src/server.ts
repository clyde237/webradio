import { Redis } from "ioredis";
import { createDb } from "@webradio/database";
import { buildApp } from "./app.js";
import { loadConfig } from "./config/env.js";

async function start() {
  const config = loadConfig();
  const { db, client } = createDb(config.DATABASE_URL);
  const redis = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: 2,
    lazyConnect: false,
  });

  const app = await buildApp({ config, db, redis });

  const shutdown = async () => {
    app.log.info("Shutting down API...");
    await app.close();
    await redis.quit();
    await client.end();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ port: config.API_PORT, host: config.API_HOST });
}

start().catch((error) => {
  console.error("Failed to start API server:", error);
  process.exit(1);
});
