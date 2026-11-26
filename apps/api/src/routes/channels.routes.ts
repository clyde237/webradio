import type { FastifyInstance } from "fastify";
import { createChannelSchema, createShowSchema } from "@webradio/shared";
import type { ChannelService } from "../services/channel.service.js";
import type { createAuthHooks } from "../utils/auth-guard.js";

export function registerChannelRoutes(
  app: FastifyInstance,
  deps: {
    channelService: ChannelService;
    authHooks: ReturnType<typeof createAuthHooks>;
  }
) {
  app.get(
    "/channels",
    { preHandler: [deps.authHooks.attachOptionalUser] },
    async (request, reply) => {
      const items = await deps.channelService.listPublicChannels(
        request.authUser?.id
      );
      return reply.send({ channels: items });
    }
  );

  app.get(
    "/channels/me/managed",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const items = await deps.channelService.listManagedChannels(
        request.authUser!.id
      );
      return reply.send({ channels: items });
    }
  );

  app.get<{ Params: { slug: string } }>(
    "/channels/:slug",
    { preHandler: [deps.authHooks.attachOptionalUser] },
    async (request, reply) => {
      const channel = await deps.channelService.getPublicChannelBySlug(
        request.params.slug,
        request.authUser?.id
      );
      if (!channel) {
        return reply.status(404).send({
          error: "NOT_FOUND",
          message: "Chaîne introuvable.",
        });
      }
      return reply.send({ channel });
    }
  );

  app.post(
    "/channels",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const parsed = createChannelSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Données invalides.",
          issues: parsed.error.issues,
        });
      }

      const result = await deps.channelService.createChannel(
        request.authUser!.id,
        parsed.data,
        request.ip
      );
      return reply.status(201).send(result);
    }
  );

  app.post<{ Params: { slug: string } }>(
    "/channels/:slug/shows",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const parsed = createShowSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Données invalides.",
          issues: parsed.error.issues,
        });
      }

      const show = await deps.channelService.createShow(
        request.authUser!.id,
        request.params.slug,
        parsed.data
      );
      return reply.status(201).send({ show });
    }
  );

  app.post<{ Params: { slug: string } }>(
    "/channels/:slug/follow",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const result = await deps.channelService.toggleFollow(
        request.authUser!.id,
        request.params.slug
      );
      return reply.send(result);
    }
  );
}
