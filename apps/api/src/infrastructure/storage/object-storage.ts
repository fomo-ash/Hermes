import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getS3Storage } from "./s3.client";

const UPLOAD_URL_SECONDS = 5 * 60;
const DOWNLOAD_URL_SECONDS = 60;
const MAX_SIGNATURE_BYTES = 4096;

export type StoredObject = {
  key: string;
  etag: string;
  sizeBytes: number;
  contentType?: string;
};

export async function createUploadUrl(key: string, contentType: string) {
  const { client, bucket } = getS3Storage();
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
  });
  const url = await getSignedUrl(client, command, {
    expiresIn: UPLOAD_URL_SECONDS,
    signableHeaders: new Set(["content-type"]),
  });

  return {
    url,
    headers: { "Content-Type": contentType },
    expiresInSeconds: UPLOAD_URL_SECONDS,
  };
}

export async function createDownloadUrl(
  key: string,
  fileName: string,
  mimeType: string,
  disposition: "attachment" | "inline",
): Promise<string> {
  const { client, bucket } = getS3Storage();
  const encodedFileName = encodeURIComponent(fileName).replace(
    /[!'()*]/g,
    (character) => "%" + character.charCodeAt(0).toString(16).toUpperCase(),
  );
  const contentDisposition =
    disposition + "; filename=\"download\"; filename*=UTF-8''" + encodedFileName;
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: contentDisposition,
      ResponseContentType: mimeType,
    }),
    { expiresIn: DOWNLOAD_URL_SECONDS },
  );
}

export const DOWNLOAD_URL_LIFETIME_SECONDS = DOWNLOAD_URL_SECONDS;

export async function headObject(key: string): Promise<StoredObject> {
  const { client, bucket } = getS3Storage();
  const result = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  if (!result.ETag || result.ContentLength === undefined) {
    throw new Error("S3 object is missing an ETag or content length");
  }

  return {
    key,
    etag: result.ETag,
    sizeBytes: result.ContentLength,
    contentType: result.ContentType,
  };
}

export async function readObjectPrefix(
  key: string,
  etag: string,
  length: number,
): Promise<Uint8Array> {
  if (!Number.isInteger(length) || length < 1 || length > MAX_SIGNATURE_BYTES) {
    throw new RangeError(`Prefix length must be between 1 and ${MAX_SIGNATURE_BYTES} bytes`);
  }

  const { client, bucket } = getS3Storage();
  const result = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      IfMatch: etag,
      Range: `bytes=0-${length - 1}`,
    }),
  );
  if (!result.Body) throw new Error("S3 object has no response body");
  return result.Body.transformToByteArray();
}

export async function copyObjectIfMatch(
  sourceKey: string,
  destinationKey: string,
  etag: string,
): Promise<void> {
  const { client, bucket } = getS3Storage();
  const encodedSourceKey = sourceKey.split("/").map(encodeURIComponent).join("/");
  const result = await client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: destinationKey,
      CopySource: `${bucket}/${encodedSourceKey}`,
      CopySourceIfMatch: etag,
    }),
  );
  if (!result.CopyObjectResult?.ETag) {
    throw new Error("S3 copy did not return an ETag");
  }
}

export async function deleteObject(key: string): Promise<void> {
  const { client, bucket } = getS3Storage();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
