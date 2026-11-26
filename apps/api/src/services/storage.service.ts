import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { AppConfig } from "../config/env.js";

const execFileAsync = promisify(execFile);

export interface TranscodedAudioResult {
  s3Key64k: string;
  s3Key128k: string;
  size64kBytes: number;
  size128kBytes: number;
  durationSec: number;
}

export class StorageService {
  private readonly internalS3: S3Client;
  private readonly publicS3: S3Client;
  private readonly bucket: string;

  constructor(config: AppConfig) {
    this.bucket = config.S3_BUCKET;
    const credentials = {
      accessKeyId: config.S3_ACCESS_KEY,
      secretAccessKey: config.S3_SECRET_KEY,
    };
    this.internalS3 = new S3Client({
      endpoint: config.S3_ENDPOINT,
      region: config.S3_REGION,
      forcePathStyle: true,
      credentials,
    });
    this.publicS3 = new S3Client({
      endpoint: config.S3_PUBLIC_ENDPOINT,
      region: config.S3_REGION,
      forcePathStyle: true,
      credentials,
    });
  }

  async getSignedAudioUrl(key: string, expiresInSec = 900): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(this.publicS3, command, { expiresIn: expiresInSec });
  }

  async transcodeAndUploadEpisode(
    channelId: string,
    episodeId: string,
    inputBuffer: Buffer,
    originalFilename: string
  ): Promise<TranscodedAudioResult> {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "webradio-upload-"));
    const ext = path.extname(originalFilename) || ".audio";
    const inputPath = path.join(tmpDir, `source${ext}`);
    const out64Path = path.join(tmpDir, "audio-64k.mp3");
    const out128Path = path.join(tmpDir, "audio-128k.mp3");

    try {
      await fs.writeFile(inputPath, inputBuffer);

      const durationSec = await this.probeDurationSec(inputPath);

      await Promise.all([
        execFileAsync("ffmpeg", [
          "-y",
          "-i",
          inputPath,
          "-vn",
          "-acodec",
          "libmp3lame",
          "-b:a",
          "64k",
          "-ar",
          "44100",
          out64Path,
        ]),
        execFileAsync("ffmpeg", [
          "-y",
          "-i",
          inputPath,
          "-vn",
          "-acodec",
          "libmp3lame",
          "-b:a",
          "128k",
          "-ar",
          "44100",
          out128Path,
        ]),
      ]);

      const [buf64, buf128] = await Promise.all([
        fs.readFile(out64Path),
        fs.readFile(out128Path),
      ]);

      const s3Key64k = `channels/${channelId}/episodes/${episodeId}/audio-64k.mp3`;
      const s3Key128k = `channels/${channelId}/episodes/${episodeId}/audio-128k.mp3`;

      await this.ensureBucket();

      await Promise.all([
        this.internalS3.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: s3Key64k,
            Body: buf64,
            ContentType: "audio/mpeg",
          })
        ),
        this.internalS3.send(
          new PutObjectCommand({
            Bucket: this.bucket,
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
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }

  private async ensureBucket(): Promise<void> {
    try {
      await this.internalS3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      await this.internalS3.send(new CreateBucketCommand({ Bucket: this.bucket }));
    }
  }

  private async probeDurationSec(filePath: string): Promise<number> {
    try {
      const { stdout } = await execFileAsync("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        filePath,
      ]);
      const parsed = Number.parseFloat(stdout.trim());
      return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
    } catch {
      return 0;
    }
  }
}
