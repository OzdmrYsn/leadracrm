import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    /** Sunucu alan başına sorun bildirdiyse (ör. web formunda {"email": "email"}). */
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  // Çok parçalı form (dosya yükleme) olduğu gibi gider; başlığı tarayıcı koyar.
  const form = body instanceof FormData;
  const response = await fetch(path, {
    method,
    headers: body === undefined || form ? headers : { ...headers, "Content-Type": "application/json" },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  if (!response.ok) {
    let code = "unknown";
    let message = response.statusText;
    let fields: Record<string, string> | undefined;
    try {
      const parsed = (await response.json()) as ApiErrorBody;
      code = parsed.error.code;
      message = parsed.error.message;
      fields = parsed.error.fields;
    } catch {
      // Gövde JSON değilse durum metni yeterli.
    }
    throw new ApiError(response.status, code, message, fields);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  /** headers: adres çubuğuna düşmemesi gereken değerler için (ör. site sohbetinde ziyaretçi kimliği). */
  get: <T>(path: string, headers?: Record<string, string>) => request<T>("GET", path, undefined, headers),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  delete: (path: string) => request<void>("DELETE", path),
};
