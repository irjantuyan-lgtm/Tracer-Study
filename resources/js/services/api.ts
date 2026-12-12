import { getAuthToken } from "../utils/auth";

export interface ApiEnvelope<T> {
  status?: "success" | "error";
  message?: string;
  data: T;
  errors?: Record<string, string[]>;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly errors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function requestHeaders(headers?: HeadersInit): Headers {
  const result = new Headers(headers);
  result.set("Accept", result.get("Accept") || "application/json");
  const token = getAuthToken();
  if (token) {
    result.set("Authorization", `Bearer ${token}`);
  }
  return result;
}

async function responseJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return await response.json() as Record<string, unknown>;
  } catch {
    return {};
  }
}

function responseError(
  response: Response,
  json: Record<string, unknown>,
  fallback: string,
): ApiError {
  const errors = json.errors as Record<string, string[]> | undefined;
  const validationMessage = errors
    ? Object.values(errors).flat().join(" ")
    : "";
  const message = apiErrorMessage(
    response.status,
    validationMessage || (typeof json.message === "string" ? json.message : ""),
    fallback,
  );
  return new ApiError(message, response.status, errors || {});
}

export function apiErrorMessage(status: number, message: string, fallback: string): string {
  if (status === 403) {
    return "Anda tidak memiliki hak akses";
  }
  return message || fallback;
}

export async function apiRequestRaw<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = requestHeaders(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(path, { ...options, headers });
  const json = await responseJson(response);
  if (!response.ok || json.status === "error") {
    throw responseError(response, json, "Permintaan gagal.");
  }
  return json as unknown as T;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiEnvelope<T>> {
  return apiRequestRaw<ApiEnvelope<T>>(path, options);
}

export async function apiBlob(
  path: string,
  accept = "application/pdf, application/json",
): Promise<Blob> {
  const response = await fetch(path, {
    headers: requestHeaders({ Accept: accept }),
  });
  const contentType = response.headers.get("Content-Type") || "";
  if (!response.ok || contentType.includes("application/json")) {
    const json = await responseJson(response);
    throw responseError(response, json, "Gagal mengunduh berkas.");
  }
  return response.blob();
}

export function selectedQuery<T extends object>(values: T): string {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (typeof value === "string" && value) {
      params.set(key, value);
    }
  });
  return params.toString();
}
