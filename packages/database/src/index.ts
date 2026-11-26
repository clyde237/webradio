import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export * from "./schema.js";
export * from "drizzle-orm";

export function createDb(connectionString: string) {
  const client = postgres(connectionString, {
    max: 15,
    idle_timeout: 20,
  });
  const db = drizzle(client, { schema });
  return { db, client };
}

export type Database = ReturnType<typeof createDb>["db"];
