import { SYNC_PATH } from "@/features/records/sync/sync-contract";
import {
  ApiError,
  createErrorResponse,
  createJsonResponse,
} from "./api-response";
import { authenticateAccessSubject } from "./auth/access-subject";
import {
  assertApiHost,
  assertJsonContent,
  assertSameOrigin,
} from "./request-guards";
import { syncPlayData } from "./sync/sync-play-data";
import type { WorkerEnv } from "./worker-env";

async function respond(request: Request, env: WorkerEnv): Promise<Response> {
  if (new URL(request.url).pathname !== SYNC_PATH) {
    throw new ApiError(404, "not-found");
  }
  if (request.method !== "POST") {
    throw new ApiError(405, "method-not-allowed");
  }

  const accessSubject = await authenticateAccessSubject(request, env);
  assertApiHost(request, env);
  assertSameOrigin(request);
  assertJsonContent(request);
  return createJsonResponse(
    await syncPlayData(request, env, accessSubject, Date.now()),
  );
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      return await respond(request, env);
    } catch (error) {
      if (error instanceof ApiError) {
        return createErrorResponse(error);
      }
      console.error("api-request-failed", String(error));
      return createErrorResponse(new ApiError(500, "internal-error"));
    }
  },
} satisfies ExportedHandler<WorkerEnv>;
