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
  ENABLE_OTEL: z
    .string()
    .optional()
    .transform((val) => val === "true"),
});

export const env = envSchema.parse(process.env);
