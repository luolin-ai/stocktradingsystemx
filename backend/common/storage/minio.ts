// @ts-ignore
import * as Minio from 'minio';

const endPoint: string = process.env.MINIO_ENDPOINT || '';
const port: number | undefined = process.env.MINIO_PORT ? parseInt(process.env.MINIO_PORT, 10) : undefined;
const useSSL: boolean = (process.env.MINIO_USE_SSL || 'false').toLowerCase() === 'true';
const accessKey = process.env.MINIO_ACCESS_KEY || '';
const secretKey = process.env.MINIO_SECRET_KEY || '';
const defaultBucket = process.env.MINIO_BUCKET || 'innox-reports';
const publicBase = process.env.MINIO_PUBLIC_BASE_URL || '';

let minioClient: any | null = null;

function getClient(): any {
  if (!minioClient) {
    if (!endPoint || !accessKey || !secretKey) {
      throw new Error('MinIO is not configured. Please set MINIO_ENDPOINT/MINIO_ACCESS_KEY/MINIO_SECRET_KEY');
    }
    minioClient = new (Minio as any).Client({ endPoint, port: port as any, useSSL, accessKey, secretKey } as any);
  }
  return minioClient!;
}

export async function ensureBucket(bucket = defaultBucket, region = process.env.MINIO_REGION || 'us-east-1') {
  const client = getClient();
  const exists = await client.bucketExists(bucket).catch(() => false);
  if (!exists) await client.makeBucket(bucket, region);
}

export async function uploadFile(objectPath: string, localPath: string, contentType = 'application/octet-stream', bucket = defaultBucket): Promise<{ bucket: string; object: string; publicUrl: string }> {
  const client = getClient();
  await ensureBucket(bucket);
  const meta: any = { 'Content-Type': contentType };
  await client.fPutObject(bucket, objectPath, localPath, meta);
  const url = await getPublicUrl(bucket, objectPath);
  return { bucket, object: objectPath, publicUrl: url };
}

export async function uploadBuffer(objectPath: string, data: Buffer, contentType = 'application/octet-stream', bucket = defaultBucket): Promise<{ bucket: string; object: string; publicUrl: string }> {
  const client = getClient();
  await ensureBucket(bucket);
  const size = data.byteLength;
  await client.putObject(bucket, objectPath, data, size, { 'Content-Type': contentType } as any);
  const url = await getPublicUrl(bucket, objectPath);
  return { bucket, object: objectPath, publicUrl: url };
}

export async function getPublicUrl(bucket: string, objectPath: string): Promise<string> {
  const client = getClient();
  if (publicBase) {
    const base = publicBase.replace(/\/$/, '');
    const obj = String(objectPath || '').replace(/^\/+/, '');
    const bkt = String(bucket || defaultBucket).replace(/^\/+|\/+$/g, '');
    return `${base}/${bkt}/${obj}`;
  }
  // 回退：未配置公共基址时，返回带有效期的预签名链接（默认7天）
  const expirySeconds = 7 * 24 * 3600;
  const url = await client.presignedGetObject(bucket, objectPath, expirySeconds);
  return url;
}

export function isMinioEnabled(): boolean {
  return !!(endPoint && accessKey && secretKey);
} 