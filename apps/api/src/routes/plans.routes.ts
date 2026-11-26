import type { FastifyInstance } from "fastify";
import { asc, eq } from "@webradio/database";
import type { Database } from "@webradio/database";
import { plans } from "@webradio/database";

export function registerPlanRoutes(
  app: FastifyInstance,
  deps: { db: Database }
) {
  app.get("/plans", async (_request, reply) => {
    const activePlans = await deps.db
      .select()
      .from(plans)
      .where(eq(plans.isActive, true))
      .orderBy(asc(plans.priceMonthlyXaf));

    return reply.send({ plans: activePlans });
  });
}
