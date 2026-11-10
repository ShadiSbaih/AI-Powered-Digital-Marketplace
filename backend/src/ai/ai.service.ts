import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { CatalogRepository } from "../catalog/catalog.repository.js";
import { effectivePrice } from "../catalog/pricing.js";
import { serializeProduct } from "../catalog/catalog.mapper.js";
import {
  GeminiService,
  heuristicListing,
  heuristicRecommend,
  keywords,
} from "./gemini.service.js";
import { AssistantInputDto, ListingInputDto } from "./ai.dto.js";
import { summarizeUpload } from "./archive.js";
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly gemini: GeminiService,
  ) {}

  status() {
    return this.gemini.status();
  }

  async listing(input: ListingInputDto, file?: Express.Multer.File) {
    if (!input.name && !input.notes && !file)
      throw new BadRequestException(
        "Add a working name, a few notes, or the product file.",
      );
    const categories = await this.catalog.categories();
    if (!categories.length)
      throw new BadRequestException(
        "Add catalog categories before generating listings.",
      );
    const payload = {
      ...input,
      fileSummary: summarizeUpload(file),
      categories,
    };
    try {
      return await this.gemini.generateListing(payload);
    } catch {
      this.logger.warn(
        "Using the listing heuristic after AI generation failed.",
      );
      return {
        ...heuristicListing(payload),
        notice:
          "The AI service was unavailable, so this draft was generated with basic rules.",
      };
    }
  }

  async assistant(input: AssistantInputDto) {
    const context = [
      ...input.history
        .filter((turn) => turn.role === "user")
        .map((turn) => turn.content),
      input.message,
    ].join(" ");
    const candidates = (
      await this.catalog.candidates(keywords(context).slice(0, 12))
    ).map((product) => ({
      ...product,
      final_cents: effectivePrice(product).finalCents,
    }));
    let result;
    try {
      result = await this.gemini.recommendProducts({ ...input, candidates });
    } catch {
      result = heuristicRecommend({ message: context, candidates });
    }

    const byId = new Map(candidates.map((product) => [product.id, product]));
    return {
      reply: result.reply,
      followUp: result.followUp || null,
      source: result.source,
      recommendations: result.picks.flatMap((pick) => {
        const product = byId.get(pick.productId);
        return product
          ? [{ reason: pick.reason, product: serializeProduct(product) }]
          : [];
      }),
    };
  }
}
