
import { S3Client } from "@aws-sdk/client-s3";
import { env } from "../../config/env";

export type S3Storage = {
  client: S3Client;
  bucket: string;
  region: string;
};

let storage: S3Storage | undefined;

export function getS3Storage(): S3Storage {
  if (storage) return storage;

  const bucket = env.S3_BUCKET?.trim();
  const region = env.AWS_REGION?.trim();
  if (!bucket || !region) {
    throw new Error("S3_BUCKET and AWS_REGION are required for file storage");
  }

  const accessKeyId = env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.AWS_SECRET_ACCESS_KEY?.trim();
  if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
    throw new Error("AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY must be set together");
  }

  const endpoint = env.S3_ENDPOINT?.trim() || undefined;
  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    ...(accessKeyId && secretAccessKey
      ? { credentials: { accessKeyId, secretAccessKey } }
      : {}),
  });

  storage = { client, bucket, region };
  return storage;
}
