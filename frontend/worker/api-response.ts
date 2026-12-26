import type { ApiErrorCode } from "@/features/records/sync/sync-contract";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
  ) {
    super(code);
  }
}

const apiHeaders = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

export function createJsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: apiHeaders });
}

export function createEmptyResponse(): Response {
  return new Response(null, { status: 204, headers: apiHeaders });
}

export function createErrorResponse({ status, code }: ApiError): Response {
  return createJsonResponse({ error: code }, status);
}
