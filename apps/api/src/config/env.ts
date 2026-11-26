import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://webradio:webradio_dev_password@localhost:5432/webradio"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_HOST: z.string().default("0.0.0.0"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("dev_access_secret_change_me_at_least_32_chars_long"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("dev_refresh_secret_change_me_at_least_32_chars_long"),
  JWT_ACCESS_TTL: z.string().default("15m"),
  JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
  S3_ENDPOINT: z.string().default("http://localhost:9100"),
  S3_PUBLIC_ENDPOINT: z.string().default("http://localhost:9100"),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("webradio-media"),
  S3_ACCESS_KEY: z.string().default("minioadmin"),
  S3_SECRET_KEY: z.string().default("minioadmin_dev_password"),
  ICECAST_HOST: z.string().default("localhost"),
  ICECAST_PORT: z.coerce.number().int().positive().default(8000),
  ICECAST_PUBLIC_URL: z.string().default("http://localhost:8000"),
  ICECAST_SOURCE_PASSWORD: z.string().default("webradio_source_dev_pass"),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  return envSchema.parse(source);
}
