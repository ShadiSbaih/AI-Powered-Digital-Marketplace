import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { randomBytes, randomUUID } from "node:crypto";
import type { Product } from "../database/entities.js";
import {
  serializeProduct,
  serializeProductDetail,
} from "../catalog/catalog.mapper.js";
import { keys, StorageService } from "../storage/storage.service.js";
import type { ProductUploads } from "../storage/upload.js";
import {
  CreateProductDto,
  PricingDto,
  UpdateProductDto,
} from "./seller.dto.js";
import { SellerRepository } from "./seller.repository.js";
interface StoredUploads {
  file?: { key: string; name: string; size: number };
  thumbnailKey?: string;
  screenshotKeys: string[];
  allKeys: string[];
}
@Injectable()
export class SellerService {
  constructor(
    private readonly repository: SellerRepository,
    private readonly storage: StorageService,
  ) {}
  async list(id: string) {
    return (await this.repository.list(id)).map((row) => ({
      ...serializeProduct(row),
      viewCount: row.view_count,
      revenueCents: Number(row.revenue_cents),
    }));
  }
  async detail(id: string, user: string) {
    const row = await this.own(id, user);
    return serializeProductDetail(row);
  }
  private async own(id: string, user: string) {
    const row = await this.repository.own(id, user);
    if (!row) throw new NotFoundException("Product not found.");
    return row;
  }
  private async slug(title: string) {
    let base = "";
    const allowed = "abcdefghijklmnopqrstuvwxyz0123456789";
    const normalized = [...title.toLowerCase().normalize("NFKD")]
      .filter(
        (character) =>
          allowed.includes(character) ||
          character === "_" ||
          character === "-" ||
          !character.trim(),
      )
      .join("")
      .trim();
    for (const character of normalized) {
      if (allowed.includes(character)) base += character;
      else if (character === "_" || character === "-" || !character.trim()) {
        if (!base.endsWith("-")) base += "-";
      }
    }
    base = base.slice(0, 60) || "product";
    return (await this.repository.slugExists(base))
      ? `${base}-${randomBytes(6).toString("hex")}`
      : base;
  }
  private async store(
    id: string,
    files: ProductUploads,
  ): Promise<StoredUploads> {
    const out: StoredUploads = { screenshotKeys: [], allKeys: [] };
    const put = async (file: Express.Multer.File, kind: "file" | "media") => {
      const key = keys[kind](id, file.originalname);
      await this.storage.putObject(key, file.buffer, file.mimetype);
      out.allKeys.push(key);
      return key;
    };
    try {
      if (files.file?.[0]) {
        const file = files.file[0];
        out.file = {
          key: await put(file, "file"),
          name: file.originalname,
          size: file.size,
        };
      }
      if (files.thumbnail?.[0])
        out.thumbnailKey = await put(files.thumbnail[0], "media");
      for (const file of files.screenshots ?? [])
        out.screenshotKeys.push(await put(file, "media"));
      return out;
    } catch (error) {
      await this.storage.deleteObjects(out.allKeys);
      throw error;
    }
  }
  private fields(body: Partial<CreateProductDto>): Partial<Product> {
    const mapped: Partial<Product> = {
      title: body.title,
      price_cents: body.priceCents,
      tagline: body.tagline,
      description: body.description,
      features: body.features,
      tags: body.tags
        ? [...new Set(body.tags.map((tag) => tag.trim().toLowerCase()))].slice(
            0,
            15,
          )
        : undefined,
      discount_percent: body.discountPercent,
      target_audience: body.targetAudience,
      seo_title: body.seoTitle,
      seo_description: body.seoDescription,
      version: body.version,
      status: body.status,
    };
    if (body.discountEndsAt !== undefined)
      mapped.discount_ends_at = body.discountEndsAt
        ? new Date(body.discountEndsAt)
        : null;
    return Object.fromEntries(
      Object.entries(mapped).filter(([, value]) => value !== undefined),
    );
  }
  async create(
    user: string,
    body: CreateProductDto,
    files: ProductUploads = {},
  ) {
    if (body.status === "published" && !files.file?.[0])
      throw new BadRequestException(
        "Attach the product file before publishing, or save as a draft.",
      );
    const id = randomUUID();
    const slug = await this.slug(body.title);
    const category = await this.repository.category(body.categorySlug);
    const stored = await this.store(id, files);
    try {
      await this.repository.insert({
        id,
        seller_id: user,
        slug,
        category_id: category,
        tagline: "",
        description: "",
        features: [],
        tags: [],
        target_audience: "",
        seo_title: "",
        seo_description: "",
        discount_percent: 0,
        discount_ends_at: null,
        version: "1.0.0",
        status: "draft",
        ...this.fields(body),
        file_key: stored.file?.key ?? null,
        file_name: stored.file?.name ?? null,
        file_size: stored.file?.size ?? null,
        thumbnail_key: stored.thumbnailKey ?? null,
        screenshot_keys: stored.screenshotKeys,
      });
    } catch (error) {
      await this.storage.deleteObjects(stored.allKeys);
      throw error;
    }
    return this.detail(id, user);
  }
  async update(
    id: string,
    user: string,
    body: UpdateProductDto,
    files: ProductUploads = {},
  ) {
    const existing = await this.own(id, user);
    const remove = body.removeScreenshots ?? [];
    if (remove.some((key) => !existing.screenshot_keys.includes(key)))
      throw new BadRequestException(
        "Only this product’s screenshots can be removed.",
      );
    const remaining = existing.screenshot_keys.filter(
      (key) => !remove.includes(key),
    );
    if (remaining.length + (files.screenshots?.length ?? 0) > 6)
      throw new BadRequestException(
        "A product can have at most six screenshots.",
      );
    if (
      (body.status ?? existing.status) === "published" &&
      !existing.file_key &&
      !files.file?.[0]
    )
      throw new BadRequestException(
        "Attach the product file before publishing.",
      );
    const stored = await this.store(id, files);
    try {
      await this.repository.update(id, {
        ...this.fields(body),
        ...(body.categorySlug !== undefined
          ? { category_id: await this.repository.category(body.categorySlug) }
          : {}),
        ...(stored.file
          ? {
              file_key: stored.file.key,
              file_name: stored.file.name,
              file_size: stored.file.size,
            }
          : {}),
        ...(stored.thumbnailKey ? { thumbnail_key: stored.thumbnailKey } : {}),
        screenshot_keys: [...remaining, ...stored.screenshotKeys],
      });
    } catch (error) {
      await this.storage.deleteObjects(stored.allKeys);
      throw error;
    }
    await this.storage.deleteObjects([
      ...remove,
      stored.thumbnailKey ? existing.thumbnail_key : null,
      stored.file ? existing.file_key : null,
    ]);
    return this.detail(id, user);
  }
  async pricing(id: string, user: string, body: PricingDto) {
    const existing = await this.own(id, user);
    if (body.status === "published" && !existing.file_key)
      throw new BadRequestException(
        "Attach the product file before publishing.",
      );
    await this.repository.update(id, this.fields(body));
    return this.detail(id, user);
  }
  async remove(id: string, user: string) {
    const existing = await this.own(id, user);
    if (existing.sales_count > 0 || (await this.repository.hasOrders(id))) {
      await this.repository.update(id, { status: "archived" });
      return { archived: true };
    }
    await this.repository.remove(id);
    await this.storage.deleteObjects([
      existing.file_key,
      existing.thumbnail_key,
      ...existing.screenshot_keys,
    ]);
    return { deleted: true };
  }
  stats(user: string, days: number) {
    return this.repository.stats(days, user);
  }
  orders(user: string, limit: number) {
    return this.repository.orders(user, limit);
  }
  reviews(user: string) {
    return this.repository.reviews(user);
  }
}
