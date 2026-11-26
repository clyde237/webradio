import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  S3Client,
  CreateBucketCommand,
  HeadBucketCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { createDb, eq } from "./index.js";
import {
  channels,
  channelMembers,
  episodes,
  plans,
  shows,
  users,
} from "./schema.js";

const execFileAsync = promisify(execFile);

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

async function ensureBucket(s3: S3Client, bucket: string): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

async function generateDemoAudio(
  s3: S3Client | null,
  bucket: string,
  channelId: string,
  episodeId: string,
  freqHz: number
): Promise<{
  s3Key64k: string | null;
  s3Key128k: string | null;
  size64kBytes: number;
  size128kBytes: number;
  durationSec: number;
}> {
  if (!s3) {
    return {
      s3Key64k: null,
      s3Key128k: null,
      size64kBytes: 0,
      size128kBytes: 0,
      durationSec: 12,
    };
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "webradio-seed-"));
  const file64 = path.join(tmpDir, "64k.mp3");
  const file128 = path.join(tmpDir, "128k.mp3");
  const durationSec = 12;

  try {
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `sine=frequency=${freqHz}:duration=${durationSec}`,
      "-b:a",
      "64k",
      file64,
    ]);
    await execFileAsync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `sine=frequency=${freqHz}:duration=${durationSec}`,
      "-b:a",
      "128k",
      file128,
    ]);

    const [buf64, buf128] = await Promise.all([
      fs.readFile(file64),
      fs.readFile(file128),
    ]);

    const s3Key64k = `channels/${channelId}/episodes/${episodeId}/audio-64k.mp3`;
    const s3Key128k = `channels/${channelId}/episodes/${episodeId}/audio-128k.mp3`;

    await Promise.all([
      s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: s3Key64k,
          Body: buf64,
          ContentType: "audio/mpeg",
        })
      ),
      s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: s3Key128k,
          Body: buf128,
          ContentType: "audio/mpeg",
        })
      ),
    ]);

    return {
      s3Key64k,
      s3Key128k,
      size64kBytes: buf64.length,
      size128kBytes: buf128.length,
      durationSec,
    };
  } catch {
    return {
      s3Key64k: null,
      s3Key128k: null,
      size64kBytes: 0,
      size128kBytes: 0,
      durationSec,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

async function seed() {
  const databaseUrl =
    process.env.DATABASE_URL ??
    "postgresql://webradio:webradio_dev_password@localhost:5432/webradio";
  const { db, client } = createDb(databaseUrl);

  const s3Endpoint = process.env.S3_ENDPOINT ?? "http://localhost:9100";
  const s3Bucket = process.env.S3_BUCKET ?? "webradio-media";
  const s3 = new S3Client({
    endpoint: s3Endpoint,
    region: process.env.S3_REGION ?? "us-east-1",
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY ?? "minioadmin",
      secretAccessKey: process.env.S3_SECRET_KEY ?? "minioadmin_dev_password",
    },
  });

  await ensureBucket(s3, s3Bucket).catch((err) => {
    console.warn("Warning: could not ensure S3 bucket during seed:", err?.message ?? err);
  });

  try {
    console.log("Seeding plans...");
    await db
      .insert(plans)
      .values([
        {
          slug: "starter",
          name: "Starter",
          description: "Idéal pour lancer une webradio associative ou locale.",
          priceMonthlyXaf: 10000,
          priceYearlyXaf: 100000,
          priceMonthlyEurCents: 1500,
          priceYearlyEurCents: 15000,
          storageLimitMb: 5120,
          maxBitrateKbps: 128,
          maxTeamMembers: 2,
          maxConcurrentListeners: 150,
        },
        {
          slug: "pro",
          name: "Pro",
          description: "Pour les radios actives avec équipe d'animateurs et replays.",
          priceMonthlyXaf: 25000,
          priceYearlyXaf: 250000,
          priceMonthlyEurCents: 3900,
          priceYearlyEurCents: 39000,
          storageLimitMb: 25600,
          maxBitrateKbps: 192,
          maxTeamMembers: 6,
          maxConcurrentListeners: 500,
        },
        {
          slug: "media",
          name: "Média",
          description: "Capacité étendue pour médias établis et grandes audiences.",
          priceMonthlyXaf: 60000,
          priceYearlyXaf: 600000,
          priceMonthlyEurCents: 9000,
          priceYearlyEurCents: 90000,
          storageLimitMb: 102400,
          maxBitrateKbps: 320,
          maxTeamMembers: 20,
          maxConcurrentListeners: 2500,
        },
      ])
      .onConflictDoNothing({ target: plans.slug });

    const [starterPlan] = await db
      .select()
      .from(plans)
      .where(eq(plans.slug, "pro"));

    console.log("Seeding users...");
    await db
      .insert(users)
      .values([
        {
          email: "admin@webradio.local",
          passwordHash: hashPassword("Admin1234!"),
          displayName: "Super Admin",
          globalRole: "super_admin",
        },
        {
          email: "creator@webradio.local",
          passwordHash: hashPassword("Creator1234!"),
          displayName: "Marc (Radio Horizon)",
          globalRole: "user",
        },
        {
          email: "listener@webradio.local",
          passwordHash: hashPassword("Listener1234!"),
          displayName: "Amina Auditrice",
          globalRole: "user",
        },
      ])
      .onConflictDoNothing({ target: users.email });

    const [creator] = await db
      .select()
      .from(users)
      .where(eq(users.email, "creator@webradio.local"));

    if (!creator) {
      throw new Error("Failed to load demo creator user");
    }

    console.log("Seeding demo channel...");
    await db
      .insert(channels)
      .values({
        ownerId: creator.id,
        planId: starterPlan?.id ?? null,
        slug: "demo-fm",
        name: "Radio Horizon FM",
        description:
          "La webradio démo 24/7 : débats tech, culture urbaine et sélections musicales.",
        category: "Culture & Tech",
        mountPoint: "/radio/demo-fm",
        streamSecretHash: hashSecret("webradio_source_dev_pass"),
        status: "active",
        isLiveNow: true,
      })
      .onConflictDoNothing({ target: channels.slug });

    const [demoChannel] = await db
      .select()
      .from(channels)
      .where(eq(channels.slug, "demo-fm"));

    if (demoChannel) {
      await db
        .insert(channelMembers)
        .values({
          channelId: demoChannel.id,
          userId: creator.id,
          role: "owner",
        })
        .onConflictDoNothing();

      const existingShows = await db
        .select()
        .from(shows)
        .where(eq(shows.channelId, demoChannel.id));

      if (existingShows.length === 0) {
        const insertedShows = await db
          .insert(shows)
          .values([
            {
              channelId: demoChannel.id,
              title: "Matinale Tech & Innovation",
              description: "L'actualité numérique, startups et IA en direct.",
              category: "Technologie",
            },
            {
              channelId: demoChannel.id,
              title: "Sessions Afro-Jazz",
              description: "Exploration sonore et découvertes musicales.",
              category: "Musique",
            },
          ])
          .returning();

        const existingEpisodes = await db
          .select()
          .from(episodes)
          .where(eq(episodes.channelId, demoChannel.id));

        if (existingEpisodes.length === 0 && insertedShows.length >= 2) {
          const ep1Id = crypto.randomUUID();
          const ep2Id = crypto.randomUUID();

          const [audio1, audio2] = await Promise.all([
            generateDemoAudio(s3, s3Bucket, demoChannel.id, ep1Id, 330),
            generateDemoAudio(s3, s3Bucket, demoChannel.id, ep2Id, 440),
          ]);

          await db.insert(episodes).values([
            {
              id: ep1Id,
              channelId: demoChannel.id,
              showId: insertedShows[0].id,
              title: "Épisode 1 — Construire une radio libre à l'ère du Web",
              description:
                "Discussion autour de la diffusion audio, du mode hors-ligne et des créateurs indépendants.",
              sourceType: "live_recording",
              ...audio1,
              status: "published",
            },
            {
              id: ep2Id,
              channelId: demoChannel.id,
              showId: insertedShows[1].id,
              title: "Session #14 — Nocturne Acoustique",
              description: "Replay de la session nocturne du vendredi.",
              sourceType: "upload",
              ...audio2,
              status: "published",
            },
          ]);
        }
      }
    }

    console.log("Seed completed successfully.");
  } finally {
    await client.end();
  }
}

seed().catch((error) => {
  console.error("Seed failed:", error);
  process.exit(1);
});
