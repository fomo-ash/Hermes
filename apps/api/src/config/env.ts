import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.string().default("development"),
  PORT: z.string().default("8000"),
  DATABASE_URL: z.string(),
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
  JWT_SECRET: z.string(),
  FRONTEND_URL: z.string(),
  API_PUBLIC_URL: z.string().url().default("http://localhost:8000"),
  REDIS_URL: z.string(),
  OTEL_SERVICE_NAME: z.string().optional().default("hermes-api"),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.string().optional(),
  SIGNOZ_INGESTION_KEY: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  AWS_REGION: z.string().optional(),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),
  MEDIASOUP_LISTEN_IP: z.string().default("127.0.0.1"),
  MEDIASOUP_ANNOUNCED_ADDRESS: z.string().optional(),
  MEDIASOUP_RTC_MIN_PORT: z.coerce
    .number()
    .int()
    .min(1024)
    .max(65535)
    .default(40000),
  MEDIASOUP_RTC_MAX_PORT: z.coerce
    .number()
    .int()
    .min(1024)
    .max(65535)
    .default(40100),
  MEDIASOUP_LOG_LEVEL: z
    .enum(["debug", "warn", "error", "none"])
    .default("warn"),
  MEDIASOUP_LISTEN_IP: z.string().default("127.0.0.1"),
  MEDIASOUP_ANNOUNCED_ADDRESS: z.string().optional(),
  MEDIASOUP_RTC_MIN_PORT: z.coerce
    .number()
    .int()
    .min(1024)
    .max(65535)
    .default(40000),
  MEDIASOUP_RTC_MAX_PORT: z.coerce
    .number()
    .int()
    .min(1024)
    .max(65535)
    .default(40100),
  MEDIASOUP_LOG_LEVEL: z
    .enum(["debug", "warn", "error", "none"])
    .default("warn"),
  ENABLE_OTEL: z
    .string()
    .optional()
    .transform((val) => val === "true"),
});

export const env = envSchema.parse(process.env);
