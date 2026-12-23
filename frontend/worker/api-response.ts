import type { ApiErrorCode } from "@/features/records/sync/sync-contract";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
  ) {
    super(code);
  }
}

export function createJsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function createErrorResponse({ status, code }: ApiError): Response {
  return createJsonResponse({ error: code }, status);
}
