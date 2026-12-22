# Chat file uploads with Amazon S3

**Status:** Partially implemented. Upload initiation/finalization, atomic message attachment claims, authorized downloads, and DM/group browser controls are in the working branch. Isolated HTTP/S3 integration checks passed for image and PDF attachments. Quotas, application cleanup, and manual browser QA remain. This is the low cost first version for direct and group chats. It uses the existing Express API, PostgreSQL, and Socket.IO. The browser sends file bytes directly to a private S3 bucket. There is no queue, separate worker, or CDN.

## System flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Hermes API
    participant D as PostgreSQL
    participant R as Private S3
    B->>A: Initiate upload (conversation, name, type, size)
    A->>D: Check membership and quota; create UploadIntent
    A-->>B: uploadId + signed PUT URL
    B->>R: PUT to temporary key (show progress)
    B->>A: Finalize uploadId
    A->>R: HEAD and inspect object; copy to final key; delete temporary key
    A->>D: Mark READY
    B->>A: Send message with uploadId
    A->>D: Transactionally claim upload, create message and attachment
    A-->>B: Persisted message
    A->>B: Broadcast message over Socket.IO
```

Upload is asynchronous from the user's perspective while the browser shows progress. Finalization is a short API operation. Messages still follow the existing persist-then-broadcast rule. File bytes never go through Socket.IO or PostgreSQL.

## S3 setup and environment

1. Create a dedicated **S3 Standard** bucket in the region near the API and users. Enable **Block all public access**. Keep objects private; do not add a public bucket policy.
2. Create a dedicated IAM principal for Hermes, scoped to this bucket and its object prefix. It needs `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on the object ARN, plus s3:ListBucket on this dedicated bucket so a missing upload produces 404 rather than 403 during HeadObject. `HeadObject` uses GetObject permission; CopyObject needs GetObject on the source and PutObject on the destination. Avoid root or shared application keys. If the host supports IAM roles, prefer a role over long-lived keys. [AWS access control](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-management.html)
3. The API package includes `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`. Configure one S3 client with `AWS_REGION`, credentials from the server environment, and no custom endpoint for AWS S3. The browser never receives AWS credentials.
4. Set `S3_BUCKET` and `AWS_REGION` in `apps/api/.env` or the deployment secret manager. For local static credentials, set `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Do not commit populated secrets. Optionally use `S3_ENDPOINT` only for an S3-compatible local or future R2 provider. Do not use `NEXT_PUBLIC_` for secrets.
5. Configure bucket CORS for the web origins that perform direct PUTs or fetch previews. Example for the current local Compose port:

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "http://localhost:13080"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

Add the production web origin separately. The browser must send the exact signed `Content-Type`. CORS is a browser rule, not authorization. Signed URLs are bearer credentials; use a short expiry such as five minutes and never log their query strings. [S3 presigned upload guide](https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html)

## API and data model

| Operation | Contract |
| --- | --- |
| `POST /api/v1/workspaces/:workspaceSlug/chat/media/initiate-upload` | Authenticated member supplies `conversationId`, file name, declared MIME type, and byte size. Return `uploadId`, signed PUT URL, required headers, and expiry after checks. |
| `POST /api/v1/workspaces/:workspaceSlug/chat/media/finalize-upload` | Upload owner supplies `uploadId`. API verifies the temporary object, copies it to an API-only final key, deletes the temporary object, and marks it `READY`. Retrying is safe. |
| Existing send-message operation | Accepts a bounded list of `READY` upload IDs. In one DB transaction, claim each once, create the message and attachments, and assign its sequence. |
| `GET /api/v1/workspaces/:workspaceSlug/chat/media/:attachmentId/download` | Check current conversation membership and return a short-lived signed GET URL or redirect. |

Add an `UploadIntent` table because the existing `MessageAttachment.messageId` is required before a message exists. Fields: `id`, `conversationId`, `ownerId`, `storageProvider`, `bucket`, `region`, `temporaryKey`, `finalKey`, `fileName`, `declaredMimeType`, `verifiedMimeType`, `declaredSizeBytes`, `actualSizeBytes`, `status`, `expiresAt`, `messageId?`, timestamps. States: `PENDING -> READY -> ATTACHED`, with terminal `REJECTED` and `EXPIRED`. Enforce a single claim in the message transaction.

`MessageAttachment` remains the permanent message relation. Remove or deprecate its current `fileUrl`: signed URLs expire, so store provider, bucket, region, final key, and metadata, and issue download URLs on demand. Never use a user file name as an object key.

## Validation and security

- Initiate only for active conversation members. Limit upload attempts, file size, attachments per message, and total bytes per user/workspace. Start with JPEG, PNG, WebP, and PDF if needed; exclude SVG, HTML, executables, and archives until scanning exists.
- Generate random keys such as `pending/<uploadId>` and `objects/<randomId>`. Sign PUT for one key and content type. Presigned PUT does **not** reliably enforce declared byte size; verify actual size using `HeadObject` at finalization.
- Inspect initial bytes to confirm the allowed file signature. Use the HEAD ETag for a conditional range read and a conditional source copy, so a replacement PUT cannot change the object between inspection and copying. Reject and delete mismatches. Basic signature checking is not malware scanning. Serve PDFs and other documents as downloads, not inline previews.
- Presigned PUT URLs can be reused until expiry. Copy the verified temporary object to a final key known only to the API so the client cannot overwrite an attached file. If verification or copying fails, do not attach it.
- Check membership again for downloads, including after group removal. Treat signed GET URLs as shareable until they expire. Keep their lifetime short.

## Cleanup, cost, and provider migration

Run a small scheduled cleanup in the existing API deployment for expired pending or unattached ready intents. Delete their objects. Add an S3 lifecycle rule on `pending/` as a backup, leaving final `objects/` outside that rule. Track stored bytes and upload counts in PostgreSQL for quotas. Use an AWS Budget alert. S3 costs depend on storage, requests, and internet downloads; direct browser upload keeps file bandwidth off the API host. [S3 pricing](https://aws.amazon.com/s3/pricing/), [S3 lifecycle](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html)

The storage adapter should take provider, bucket, region, endpoint, and credentials from server configuration and expose operations for signed PUT/GET, HEAD, range read, conditional copy, and delete. R2 uses the same S3 SDK with a different endpoint and region `auto`. The existing files do not move merely by changing configuration: either copy them to R2 and update their stored locator, or keep an S3 reader for old attachments while new uploads use R2. [R2 S3 compatibility](https://developers.cloudflare.com/r2/get-started/s3/)

Add a queue and worker only when scanning, thumbnails, or large multipart uploads become necessary. Add authenticated CDN caching only if private attachment download traffic warrants it.

## Files to add or change during implementation

| File | Planned change |
| --- | --- |
| `apps/api/src/config/env.ts` and `apps/api/example.env` | Parse and document S3 bucket, region, and optional endpoint; use standard AWS credential variables or an IAM role. |
| `apps/api/src/infrastructure/storage/s3.client.ts` | Build the S3 client from server-only configuration. |
| `apps/api/src/infrastructure/storage/object-storage.ts` | Provider-facing methods for signing, HEAD, range read, conditional copy, and delete. |
| `apps/api/prisma/schema.prisma` plus a migration | Add `UploadIntent` and status enum; store provider locator on permanent attachments; deprecate stored `fileUrl`. |
| `apps/api/src/modules/chat/media/media.schema.ts` | Validate initiate and finalize inputs, MIME allowlist, and size limits. |
| `apps/api/src/modules/chat/media/media.service.ts` | Authorization, quota checks, random keys, verification, finalization, and download authorization. |
| `apps/api/src/modules/chat/media/media.controller.ts` and `media.routes.ts` | Expose workspace-scoped initiate, finalize, and download operations. |
| `apps/api/src/modules/workspace/workspace.route.ts` | Mount media routes under `/:workspaceSlug/chat/media`. |
| `apps/api/src/modules/chat/conversation/conversation.schema.ts` and `conversation.service.ts` | Accept ready upload IDs and atomically claim them when sending a message. Preserve sequence and client message idempotency. |
| `apps/web/components/chat/AttachmentPicker.tsx` and `AttachmentCard.tsx` | Select files, show progress/retry, and render authorized image or download cards. |
| Chat composer and API client in `apps/web` | Initiate, direct PUT, finalize, then send message with upload IDs. |
| Cleanup task and focused tests | Expire unused upload intents; test membership, size/signature checks, retries, and one-time attachment claims. |

The frontend needs no AWS SDK package: it uses the API and performs a normal HTTP PUT to the signed URL.

## Delivery order

1. Provision the private S3 bucket, scoped IAM access, CORS, and an AWS Budget alert.
2. Add `UploadIntent` and adjust permanent attachment metadata.
3. Add initiate, finalize, and authorized download endpoints.
4. Claim ready uploads in the message transaction without changing message ordering or idempotency.
5. Add browser progress, retry, image previews, and file cards.
6. Add quotas, cleanup, and tests for access, oversized or spoofed files, retries, and attachment reuse.
