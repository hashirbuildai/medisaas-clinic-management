export interface ApiResult<T> {
  available: boolean;
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

/**
 * Calls Cloudflare Pages Functions (/api/*) with cookies and CSRF header.
 * Returns available: false when running in static/local preview without /api backend.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'MediSaaS',
        ...(options.headers || {}),
      },
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      // Likely Vite dev/static SPA HTML fallback because /api Functions are not running
      return { available: false, ok: false, status: res.status };
    }

    const data = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      return {
        available: true,
        ok: false,
        status: res.status,
        error: data?.error || `Request failed (${res.status})`,
      };
    }

    return { available: true, ok: true, status: res.status, data };
  } catch {
    return { available: false, ok: false, status: 0 };
  }
}
