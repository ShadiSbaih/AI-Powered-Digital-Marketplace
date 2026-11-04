import { request } from "../../lib/api";
import type {
  AiStatusDto,
  AssistantInputDto,
  AssistantResultDto,
  ListingDraftDto,
} from "../../lib/types";
export const aiApi = {
  status: () => request<AiStatusDto>("GET", "/ai/status"),
  listing: (form: FormData) =>
    request<ListingDraftDto>("POST", "/ai/listing", { form }),
  assistant: (body: AssistantInputDto) =>
    request<AssistantResultDto>("POST", "/ai/assistant", { body }),
};
