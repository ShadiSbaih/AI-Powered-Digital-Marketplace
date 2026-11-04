import { getAccessToken } from "./auth";
import type { ErrorDto, QueryParams } from "./types";
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: Partial<ErrorDto> | null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export async function request<T>(
  method: string,
  path: string,
  options: { body?: unknown; form?: FormData; params?: QueryParams } = {},
): Promise<T> {
  const url = new URL(`/api${path}`, window.location.origin);
  Object.entries(options.params ?? {}).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== "" &&
      value !== false
    )
      url.searchParams.set(key, String(value));
  });
  const headers: Record<string, string> = {};
  const token = await getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body:
        options.form ??
        (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });
  } catch {
    throw new ApiError("Unable to reach the marketplace. Please try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body =
      data && typeof data === "object" ? (data as Partial<ErrorDto>) : null;
    throw new ApiError(
      typeof body?.error === "string"
        ? body.error
        : `Request failed (${response.status})`,
      response.status,
      body,
    );
  }
  return data as T;
}
declare module "@tanstack/react-query" {
  interface Register {
    defaultError: ApiError;
  }
}
