export class ApiError extends Error {
  status: number;
  code: string;
  body: Record<string, unknown>;

  constructor(status: number, message: string, code: string, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
  });
  const contentType = res.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? ((await res.json()) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data.error === 'string' ? data.error : `Request failed with HTTP ${res.status}`,
      typeof data.code === 'string' ? data.code : 'HTTP_ERROR',
      data,
    );
  }
  return data as T;
}
