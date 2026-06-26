import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

/**
 * S3-compatible storage. Works with:
 *  - MinIO (self-hosted in docker-compose) — set S3_ENDPOINT=http://minio:9000
 *  - AWS S3 (managed) — omit S3_ENDPOINT, set S3_REGION
 *  - Cloudflare R2 — set S3_ENDPOINT to your R2 URL, S3_REGION=auto
 *
 * All uploads are private; reads go through the auth-checked proxy route
 * /api/cases/[id]/image/[kind].
 */

const BUCKET = process.env.S3_BUCKET || "invisalign";

let _client: S3Client | null = null;
function client() {
  if (_client) return _client;
  _client = new S3Client({
    region: process.env.S3_REGION || "us-east-1",
    endpoint: process.env.S3_ENDPOINT || undefined,
    // forcePathStyle is mandatory for MinIO and most non-AWS S3 implementations.
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials:
      process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
        ? {
            accessKeyId: process.env.S3_ACCESS_KEY_ID,
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
          }
        : undefined, // fall back to default chain (IAM role, ~/.aws, etc.)
  });
  return _client;
}

export async function uploadPng(key: string, data: Buffer): Promise<string> {
  await client().send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: data,
      ContentType: "image/png",
    }),
  );
  return key;
}

export async function downloadBytes(key: string): Promise<Buffer | null> {
  try {
    const res = await client().send(
      new GetObjectCommand({ Bucket: BUCKET, Key: key }),
    );
    const body = res.Body;
    if (!body) return null;
    // Body is a Web ReadableStream in Node 18+ when using the modern SDK.
    if (typeof (body as { transformToByteArray?: () => Promise<Uint8Array> })
      .transformToByteArray === "function"
    ) {
      const arr = await (
        body as { transformToByteArray: () => Promise<Uint8Array> }
      ).transformToByteArray();
      return Buffer.from(arr);
    }
    // Fallback: collect chunks from a Node stream.
    const chunks: Buffer[] = [];
    for await (const chunk of body as AsyncIterable<Buffer | Uint8Array>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  } catch {
    return null;
  }
}

export async function getPublicUrl(_key: string): Promise<string | null> {
  // Storage is private — partners read via the auth-checked proxy route.
  return null;
}

export async function deletePath(key: string): Promise<void> {
  try {
    await client().send(
      new DeleteObjectCommand({ Bucket: BUCKET, Key: key }),
    );
  } catch {
    /* swallow */
  }
}
