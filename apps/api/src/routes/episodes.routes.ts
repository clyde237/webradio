import type { FastifyInstance } from "fastify";
import { createEpisodeSchema, updateProgressSchema } from "@webradio/shared";
import type { EpisodeService } from "../services/episode.service.js";
import type { createAuthHooks } from "../utils/auth-guard.js";

const ALLOWED_AUDIO_MIME = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/aac",
  "audio/mp4",
  "audio/m4a",
  "audio/webm",
  "audio/flac",
]);

export function registerEpisodeRoutes(
  app: FastifyInstance,
  deps: {
    episodeService: EpisodeService;
    authHooks: ReturnType<typeof createAuthHooks>;
  }
) {
  app.get("/episodes", async (_request, reply) => {
    const items = await deps.episodeService.listRecentPublishedEpisodes(24);
    return reply.send({ episodes: items });
  });

  app.get<{ Params: { id: string }; Querystring: { quality?: string } }>(
    "/episodes/:id/stream-url",
    async (request, reply) => {
      const quality = request.query.quality === "64k" ? "64k" : "128k";
      const result = await deps.episodeService.getStreamUrl(
        request.params.id,
        quality
      );
      return reply.send(result);
    }
  );

  app.post<{ Params: { slug: string } }>(
    "/channels/:slug/episodes",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const filePart = await request.file();
      if (!filePart) {
        return reply.status(400).send({
          error: "MISSING_AUDIO",
          message: "Veuillez joindre un fichier audio.",
        });
      }

      if (!ALLOWED_AUDIO_MIME.has(filePart.mimetype)) {
        return reply.status(400).send({
          error: "UNSUPPORTED_MEDIA_TYPE",
          message: `Format audio non supporté (${filePart.mimetype}).`,
        });
      }

      const fields = filePart.fields;
      const getFieldVal = (key: string): string | undefined => {
        const field = fields[key];
        if (!field || Array.isArray(field)) return undefined;
        if ("value" in field && typeof field.value === "string") {
          return field.value;
        }
        return undefined;
      };

      const parsed = createEpisodeSchema.safeParse({
        title: getFieldVal("title") ?? "",
        description: getFieldVal("description") ?? "",
        showId: getFieldVal("showId") || null,
      });

      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Données invalides.",
          issues: parsed.error.issues,
        });
      }

      const audioBuffer = await filePart.toBuffer();
      if (audioBuffer.length === 0) {
        return reply.status(400).send({
          error: "EMPTY_FILE",
          message: "Le fichier audio est vide.",
        });
      }

      const episode = await deps.episodeService.uploadAndPublishEpisode(
        request.authUser!.id,
        request.params.slug,
        parsed.data,
        audioBuffer,
        filePart.filename
      );

      return reply.status(201).send({ episode });
    }
  );

  app.put<{ Params: { id: string } }>(
    "/episodes/:id/progress",
    { preHandler: [deps.authHooks.requireAuth] },
    async (request, reply) => {
      const parsed = updateProgressSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message ?? "Données invalides.",
          issues: parsed.error.issues,
        });
      }

      const progress = await deps.episodeService.saveProgress(
        request.authUser!.id,
        request.params.id,
        parsed.data
      );
      return reply.send({ progress });
    }
  );
}
