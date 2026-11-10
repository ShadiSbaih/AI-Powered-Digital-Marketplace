import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectsCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
export const safeName = (name: string) => {
  let result = "";
  const allowed =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_.-";
  for (const character of name) {
    const next = allowed.includes(character) ? character : "-";
    if (next !== "-" || !result.endsWith("-")) result += next;
  }
  return result.slice(-120);
};
export const keys = {
  media: (id: string, name: string) =>
    `media/${id}/${randomUUID()}-${safeName(name)}`,
  file: (id: string, name: string) =>
    `files/${id}/${randomUUID()}-${safeName(name)}`,
};
export const isPublicMediaKey = (key: string) =>
  key.startsWith("media/") &&
  !key.split("/").some((part) => part === ".." || part === ".");
@Injectable()
export class StorageService {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly logger = new Logger(StorageService.name);
  constructor(config: ConfigService) {
    this.bucket = config.get<string>("S3_BUCKET", "pollen-marketplace");
    this.client = new S3Client({
      endpoint: config.getOrThrow<string>("AWS_ENDPOINT_URL_S3"),
      region: config.get<string>("AWS_REGION", "us-east-1"),
      credentials: {
        accessKeyId: config.getOrThrow<string>("AWS_ACCESS_KEY_ID"),
        secretAccessKey: config.getOrThrow<string>("AWS_SECRET_ACCESS_KEY"),
      },
      forcePathStyle: true,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  async ensureBucket(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch (error) {
      if (!(
        error instanceof Error &&
        (("$metadata" in error &&
          (error.$metadata as { httpStatusCode?: number }).httpStatusCode ===
            404) ||
          error.name === "NotFound")
      ))
        throw error;
      await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
    }
  }
  async putObject(
    key: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );
    return key;
  }
  async deleteObjects(list: (string | null | undefined)[]): Promise<void> {
    const objects = list
      .filter((key): key is string => Boolean(key))
      .map((Key) => ({ Key }));
    if (!objects.length) return;
    try {
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: { Objects: objects },
        }),
      );
    } catch (error) {
      this.logger.warn(
        `Storage cleanup failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }
  signedMediaUrl(key: string, expiresIn = 3600): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn },
    );
  }
  signedDownloadUrl(
    key: string,
    name: string,
    expiresIn = 300,
  ): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ResponseContentDisposition: `attachment; filename="${safeName(name)}"`,
      }),
      { expiresIn },
    );
  }
  onModuleDestroy(): void {
    this.client.destroy();
  }
}
