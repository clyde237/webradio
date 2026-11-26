import { and, desc, eq, sql } from "@webradio/database";
import type { Database } from "@webradio/database";
import {
  auditLogs,
  channelMembers,
  channels,
  episodes,
  follows,
  plans,
  shows,
} from "@webradio/database";
import {
  hasChannelPermission,
  type ChannelRole,
  type CreateChannelInput,
  type CreateShowInput,
} from "@webradio/shared";
import type { AppConfig } from "../config/env.js";
import { generateOpaqueToken, sha256Hex } from "../utils/password.js";

export class ChannelService {
  constructor(
    private readonly db: Database,
    private readonly config: AppConfig
  ) {}

  async listPublicChannels(userId?: string | null) {
    const rows = await this.db
      .select({
        id: channels.id,
        slug: channels.slug,
        name: channels.name,
        description: channels.description,
        category: channels.category,
        logoUrl: channels.logoUrl,
        coverUrl: channels.coverUrl,
        mountPoint: channels.mountPoint,
        isLiveNow: channels.isLiveNow,
        status: channels.status,
      })
      .from(channels)
      .where(eq(channels.status, "active"))
      .orderBy(desc(channels.isLiveNow), channels.name);

    let followedIds = new Set<string>();
    if (userId) {
      const userFollows = await this.db
        .select({ channelId: follows.channelId })
        .from(follows)
        .where(eq(follows.userId, userId));
      followedIds = new Set(userFollows.map((f) => f.channelId));
    }

    return rows.map((ch) => ({
      ...ch,
      streamUrl: `${this.config.ICECAST_PUBLIC_URL}${ch.mountPoint}`,
      isFollowed: followedIds.has(ch.id),
    }));
  }

  async getPublicChannelBySlug(slug: string, userId?: string | null) {
    const [channel] = await this.db
      .select({
        id: channels.id,
        slug: channels.slug,
        name: channels.name,
        description: channels.description,
        category: channels.category,
        logoUrl: channels.logoUrl,
        coverUrl: channels.coverUrl,
        mountPoint: channels.mountPoint,
        isLiveNow: channels.isLiveNow,
        status: channels.status,
        createdAt: channels.createdAt,
      })
      .from(channels)
      .where(and(eq(channels.slug, slug), eq(channels.status, "active")))
      .limit(1);

    if (!channel) return null;

    const [channelShows, channelEpisodes, followerCountRes] = await Promise.all([
      this.db
        .select()
        .from(shows)
        .where(and(eq(shows.channelId, channel.id), eq(shows.isActive, true))),
      this.db
        .select()
        .from(episodes)
        .where(
          and(
            eq(episodes.channelId, channel.id),
            eq(episodes.status, "published")
          )
        )
        .orderBy(desc(episodes.publishedAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(follows)
        .where(eq(follows.channelId, channel.id)),
    ]);

    let isFollowed = false;
    if (userId) {
      const [follow] = await this.db
        .select()
        .from(follows)
        .where(
          and(eq(follows.userId, userId), eq(follows.channelId, channel.id))
        )
        .limit(1);
      isFollowed = Boolean(follow);
    }

    return {
      ...channel,
      streamUrl: `${this.config.ICECAST_PUBLIC_URL}${channel.mountPoint}`,
      followersCount: followerCountRes[0]?.count ?? 0,
      isFollowed,
      shows: channelShows,
      episodes: channelEpisodes,
    };
  }

  async listManagedChannels(userId: string) {
    const rows = await this.db
      .select({
        id: channels.id,
        slug: channels.slug,
        name: channels.name,
        description: channels.description,
        category: channels.category,
        mountPoint: channels.mountPoint,
        status: channels.status,
        isLiveNow: channels.isLiveNow,
        storageUsedBytes: channels.storageUsedBytes,
        role: channelMembers.role,
      })
      .from(channelMembers)
      .innerJoin(channels, eq(channels.id, channelMembers.channelId))
      .where(eq(channelMembers.userId, userId));

    return rows.map((ch) => ({
      ...ch,
      streamUrl: `${this.config.ICECAST_PUBLIC_URL}${ch.mountPoint}`,
      icecastHost: this.config.ICECAST_HOST,
      icecastPort: this.config.ICECAST_PORT,
    }));
  }

  /**
   * Phase 1 channel creation (provisions dev/test channel directly with Starter plan;
   * Phase 3 wires SasPay checkout before setting status to 'active').
   */
  async createChannel(userId: string, input: CreateChannelInput, ip?: string) {
    const existing = await this.db
      .select({ id: channels.id })
      .from(channels)
      .where(eq(channels.slug, input.slug))
      .limit(1);

    if (existing.length > 0) {
      const err = new Error("Ce slug de chaîne est déjà réservé.");
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }

    const [starterPlan] = await this.db
      .select()
      .from(plans)
      .where(eq(plans.slug, "starter"))
      .limit(1);

    const rawStreamSecret = generateOpaqueToken(18);
    const mountPoint = `/radio/${input.slug}`;

    const created = await this.db.transaction(async (tx) => {
      const [ch] = await tx
        .insert(channels)
        .values({
          ownerId: userId,
          planId: starterPlan?.id ?? null,
          slug: input.slug,
          name: input.name,
          description: input.description,
          category: input.category,
          mountPoint,
          streamSecretHash: sha256Hex(rawStreamSecret),
          status: "active",
        })
        .returning();

      await tx.insert(channelMembers).values({
        channelId: ch.id,
        userId,
        role: "owner",
      });

      await tx.insert(auditLogs).values({
        actorId: userId,
        action: "channel.created",
        entityType: "channel",
        entityId: ch.id,
        afterJson: { slug: ch.slug, name: ch.name },
        ipAddress: ip ?? null,
      });

      return ch;
    });

    return {
      channel: {
        ...created,
        streamUrl: `${this.config.ICECAST_PUBLIC_URL}${created.mountPoint}`,
      },
      broadcastCredentials: {
        host: this.config.ICECAST_HOST,
        port: this.config.ICECAST_PORT,
        mountPoint: created.mountPoint,
        streamSecretOnce: rawStreamSecret,
      },
    };
  }

  async createShow(
    userId: string,
    slug: string,
    input: CreateShowInput
  ) {
    const channel = await this.requireChannelPermission(userId, slug, "editor");
    const [show] = await this.db
      .insert(shows)
      .values({
        channelId: channel.id,
        title: input.title,
        description: input.description,
        category: input.category,
      })
      .returning();
    return show;
  }

  async toggleFollow(userId: string, slug: string) {
    const [channel] = await this.db
      .select({ id: channels.id })
      .from(channels)
      .where(and(eq(channels.slug, slug), eq(channels.status, "active")))
      .limit(1);

    if (!channel) {
      const err = new Error("Chaîne introuvable.");
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    const [existing] = await this.db
      .select()
      .from(follows)
      .where(
        and(eq(follows.userId, userId), eq(follows.channelId, channel.id))
      )
      .limit(1);

    if (existing) {
      await this.db
        .delete(follows)
        .where(
          and(eq(follows.userId, userId), eq(follows.channelId, channel.id))
        );
      return { followed: false };
    }

    await this.db.insert(follows).values({
      userId,
      channelId: channel.id,
    });
    return { followed: true };
  }

  async requireChannelPermission(
    userId: string,
    slug: string,
    requiredRole: ChannelRole
  ) {
    const [row] = await this.db
      .select({
        channel: channels,
        role: channelMembers.role,
      })
      .from(channels)
      .leftJoin(
        channelMembers,
        and(
          eq(channelMembers.channelId, channels.id),
          eq(channelMembers.userId, userId)
        )
      )
      .where(eq(channels.slug, slug))
      .limit(1);

    if (!row) {
      const err = new Error("Chaîne introuvable.");
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    if (!hasChannelPermission(row.role, requiredRole)) {
      const err = new Error(
        "Permissions insuffisantes pour gérer cette chaîne."
      );
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }

    return row.channel;
  }
}
