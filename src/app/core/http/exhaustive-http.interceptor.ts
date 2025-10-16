import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import {
  Observable,
  catchError,
  delay,
  finalize,
  of,
  retry,
  tap,
  throwError,
  timeout,
  timer,
} from 'rxjs';

interface CachedHttpEntry {
  response: HttpResponse<unknown>;
  expiresAtEpochMs: number;
}

export interface NormalizedHttpError {
  status: number;
  code: string;
  message: string;
  requestId: string;
  url: string;
  details?: unknown;
}

const REQUEST_TIMEOUT_MS = 15000;
const CACHE_TTL_MS = 30_000; // 30 seconds
const ENABLE_HTTP_LOGGING = true;
const ENABLE_HTTP_MOCKS = true; // Toggle to quickly mock common flows during development

// Simple in-memory cache for GET requests
const responseCache = new Map<string, CachedHttpEntry>();

function createCorrelationId(): string {
  try {
    // @ts-ignore - randomUUID is supported in modern browsers
    if (typeof crypto !== 'undefined' && (crypto as any).randomUUID) {
      return (crypto as any).randomUUID();
    }
  } catch {
    // ignore
  }
  return `req_${Math.random().toString(36).slice(2)}_${Date.now()}`;
}

function isFormData(value: unknown): value is FormData {
  return typeof FormData !== 'undefined' && value instanceof FormData;
}

function getAuthToken(): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null;
  } catch {
    return null;
  }
}

function isCacheableRequest(req: HttpRequest<unknown>): boolean {
  if (req.method !== 'GET') return false;
  if (req.headers.has('x-cache-skip')) return false;
  const cacheControl = req.headers.get('Cache-Control') ?? '';
  if (/no-cache|no-store/i.test(cacheControl)) return false;
  return true;
}

function cacheKeyFor(req: HttpRequest<unknown>): string {
  return `${req.method} ${req.urlWithParams}`;
}

function readCache(req: HttpRequest<unknown>): HttpResponse<unknown> | null {
  const key = cacheKeyFor(req);
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (entry.expiresAtEpochMs <= Date.now()) {
    responseCache.delete(key);
    return null;
  }
  return entry.response.clone();
}

function writeCache(req: HttpRequest<unknown>, res: HttpResponse<unknown>): void {
  const key = cacheKeyFor(req);
  responseCache.set(key, {
    response: res.clone(),
    expiresAtEpochMs: Date.now() + CACHE_TTL_MS,
  });
}

function shouldRetry(req: HttpRequest<unknown>, error: unknown): boolean {
  if (!(error instanceof HttpErrorResponse)) return false;
  // Retry only safe/idempotent methods
  const method = req.method.toUpperCase();
  const isIdempotent = ['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE'].includes(method);
  if (!isIdempotent) return false;
  // Retry network or 5xx errors
  return error.status === 0 || (error.status >= 500 && error.status < 600);
}

function backoffDelayMs(attempt: number): number {
  // Exponential backoff with jitter, capped at 2s
  const base = 250 * Math.pow(2, attempt);
  const jitter = Math.random() * 100;
  return Math.min(2000, base + jitter);
}

function getPathnameFromUrl(url: string): string {
  try {
    const base = typeof location !== 'undefined' ? location.origin : 'http://localhost';
    return new URL(url, base).pathname;
  } catch {
    return url;
  }
}

function normalizeError(
  error: unknown,
  requestId: string,
  url: string,
): NormalizedHttpError {
  if (error instanceof HttpErrorResponse) {
    const details = (error as HttpErrorResponse).error ?? undefined;
    const code = error.status === 0 ? 'NETWORK_ERROR' : `HTTP_${error.status}`;
    const message =
      error.status === 0
        ? 'Network error. Please check your internet connection.'
        : error.message || 'Unexpected HTTP error';
    return {
      status: error.status,
      code,
      message,
      requestId,
      url,
      details,
    };
  }
  return {
    status: 0,
    code: 'UNKNOWN',
    message: (error as Error)?.message ?? 'Unknown error',
    requestId,
    url,
  };
}

export const exhaustiveHttpInterceptor: HttpInterceptorFn = (
  initialRequest: HttpRequest<unknown>,
  next: HttpHandlerFn,
): Observable<HttpEvent<unknown>> => {
  const requestId = createCorrelationId();
  const startedAt = (typeof performance !== 'undefined' && (performance as any).now)
    ? (performance as any).now()
    : Date.now();

  // Provide a simple local mock for common dev flows
  if (ENABLE_HTTP_MOCKS) {
    const path = getPathnameFromUrl(initialRequest.url);
    if (initialRequest.method === 'POST' && path === '/api/register') {
      const body = (initialRequest.body ?? {}) as Record<string, unknown>;
      const mockResponse = new HttpResponse({
        status: 201,
        body: { id: createCorrelationId(), ...body },
        headers: initialRequest.headers,
        url: initialRequest.url,
      });
      if (ENABLE_HTTP_LOGGING) {
        // eslint-disable-next-line no-console
        console.log('[HTTP mock]', initialRequest.method, initialRequest.url, { requestId });
      }
      return of(mockResponse).pipe(delay(500));
    }
  }

  // Enrich headers
  let request = initialRequest;
  const headerMutations: Record<string, string> = { 'X-Request-Id': requestId };
  if (!request.headers.has('Accept')) headerMutations['Accept'] = 'application/json';
  if (
    request.body != null &&
    !isFormData(request.body) &&
    !request.headers.has('Content-Type')
  ) {
    headerMutations['Content-Type'] = 'application/json; charset=utf-8';
  }
  const token = getAuthToken();
  if (token && !request.headers.has('Authorization')) {
    headerMutations['Authorization'] = `Bearer ${token}`;
  }
  request = request.clone({ setHeaders: headerMutations });

  // Serve from cache when applicable
  if (isCacheableRequest(request)) {
    const cached = readCache(request);
    if (cached) {
      if (ENABLE_HTTP_LOGGING) {
        // eslint-disable-next-line no-console
        console.log('[HTTP cache hit]', request.method, request.urlWithParams, { requestId });
      }
      return of(cached);
    }
  }

  const stream$ = next(request).pipe(
    timeout(REQUEST_TIMEOUT_MS),
    tap((event) => {
      if (event instanceof HttpResponse) {
        if (isCacheableRequest(request)) {
          const respCacheControl = event.headers.get('Cache-Control') ?? '';
          if (!/no-store/i.test(respCacheControl)) {
            writeCache(request, event);
          }
        }
        if (ENABLE_HTTP_LOGGING) {
          // eslint-disable-next-line no-console
          console.log('[HTTP response]', request.method, request.urlWithParams, {
            status: event.status,
            requestId,
          });
        }
      }
    }),
    retry({
      count: 2,
      resetOnSuccess: true,
      delay: (error, retryCount) => {
        if (!shouldRetry(request, error)) {
          // Stop retrying by rethrowing the error
          throw error;
        }
        return timer(backoffDelayMs(retryCount));
      },
    }),
    catchError((error: unknown) => {
      const normalized = normalizeError(error, requestId, request.urlWithParams);
      if (ENABLE_HTTP_LOGGING) {
        // eslint-disable-next-line no-console
        console.error('[HTTP error]', request.method, request.urlWithParams, normalized);
      }
      return throwError(() => normalized);
    }),
    finalize(() => {
      if (ENABLE_HTTP_LOGGING) {
        const finishedAt = (typeof performance !== 'undefined' && (performance as any).now)
          ? (performance as any).now()
          : Date.now();
        const durationMs = Math.round(finishedAt - startedAt);
        // eslint-disable-next-line no-console
        console.log('[HTTP finalize]', request.method, request.urlWithParams, {
          durationMs,
          requestId,
        });
      }
    }),
  );

  return stream$;
};
