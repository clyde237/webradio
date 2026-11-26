import crypto from "node:crypto";
import { and, desc, eq, sql } from "@webradio/database";
import type { Database } from "@webradio/database";
import {
  channels,
  episodes,
  playbackProgress,
  plans,
  shows,
} from "@webradio/database";
import type { CreateEpisodeInput, UpdateProgressInput } from "@webradio/shared";
import { ChannelService } from "./channel.service.js";
import { StorageService } from "./storage.service.js";

export class EpisodeService {
  constructor(
    private readonly db: Database,
    private readonly storage: StorageService,
    private readonly channelService: ChannelService
  ) {}

  async listRecentPublishedEpisodes(limit = 20) {
    return this.db
      .select({
        id: episodes.id,
        title: episodes.title,
        description: episodes.description,
        durationSec: episodes.durationSec,
        sourceType: episodes.sourceType,
        publishedAt: episodes.publishedAt,
        size64kBytes: episodes.size64kBytes,
        size128kBytes: episodes.size128kBytes,
        channelId: channels.id,
        channelSlug: channels.slug,
        channelName: channels.name,
        showTitle: shows.title,
      })
      .from(episodes)
      .innerJoin(channels, eq(channels.id, episodes.channelId))
      .leftJoin(shows, eq(shows.id, episodes.showId))
      .where(
        and(eq(episodes.status, "published"), eq(channels.status, "active"))
      )
      .orderBy(desc(episodes.publishedAt))
      .limit(limit);
  }

  async uploadAndPublishEpisode(
    userId: string,
    channelSlug: string,
    input: CreateEpisodeInput,
    audioBuffer: Buffer,
    originalFilename: string
  ) {
    const channel = await this.channelService.requireChannelPermission(
      userId,
      channelSlug,
      "editor"
    );

    if (channel.planId) {
      const [plan] = await this.db
        .select()
        .from(plans)
        .where(eq(plans.id, channel.planId))
        .limit(1);
      if (plan) {
        const limitBytes = plan.storageLimitMb * 1024 * 1024;
        if (channel.storageUsedBytes + audioBuffer.length > limitBytes) {
          const err = new Error(
            "Quota de stockage du forfait atteint. Passez au palier supérieur."
          );
          (err as Error & { statusCode?: number }).statusCode = 413;
          throw err;
        }
      }
    }

    const episodeId = crypto.randomUUID();
    const transcoded = await this.storage.transcodeAndUploadEpisode(
      channel.id,
      episodeId,
      audioBuffer,
      originalFilename
    );

    const addedBytes = transcoded.size64kBytes + transcoded.size128kBytes;

    return this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(episodes)
        .values({
          id: episodeId,
          channelId: channel.id,
          showId: input.showId ?? null,
          title: input.title,
          description: input.description,
          sourceType: "upload",
          s3Key64k: transcoded.s3Key64k,
          s3Key128k: transcoded.s3Key128k,
          size64kBytes: transcoded.size64kBytes,
          size128kBytes: transcoded.size128kBytes,
          durationSec: transcoded.durationSec,
          status: "published",
        })
        .returning();

      await tx
        .update(channels)
        .set({
          storageUsedBytes: sql`${channels.storageUsedBytes} + ${addedBytes}`,
          updatedAt: new Date(),
        })
        .where(eq(channels.id, channel.id));

      return created;
    });
  }

  async getStreamUrl(episodeId: string, quality: "64k" | "128k" = "128k") {
    const [episode] = await this.db
      .select()
      .from(episodes)
      .where(and(eq(episodes.id, episodeId), eq(episodes.status, "published")))
      .limit(1);

    if (!episode) {
      const err = new Error("Émission introuvable.");
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    const key =
      quality === "64k"
        ? episode.s3Key64k ?? episode.s3Key128k
        : episode.s3Key128k ?? episode.s3Key64k;

    if (!key) {
      const err = new Error("Fichier audio indisponible pour cet épisode.");
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    const url = await this.storage.getSignedAudioUrl(key, 900);
    return {
      episodeId: episode.id,
      quality,
      url,
      durationSec: episode.durationSec,
    };
  }

  async saveProgress(
    userId: string,
    episodeId: string,
    input: UpdateProgressInput
  ) {
    const [episode] = await this.db
      .select({ id: episodes.id })
      .from(episodes)
      .where(eq(episodes.id, episodeId))
      .limit(1);

    if (!episode) {
      const err = new Error("Émission introuvable.");
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    const now = new Date();
    const [saved] = await this.db
      .insert(playbackProgress)
      .values({
        userId,
        episodeId,
        positionSec: input.positionSec,
        completed: input.completed,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [playbackProgress.userId, playbackProgress.episodeId],
        set: {
          positionSec: input.positionSec,
          completed: input.completed,
          updatedAt: now,
        },
      })
      .returning();

    return saved;
  }
}
