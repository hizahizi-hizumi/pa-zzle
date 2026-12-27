import { ERROR_REPORTS_PATH } from "@pa-zzle/shared/error-reports/error-report-contract";
import { SYNC_PATH } from "@pa-zzle/shared/records/sync-contract";
import {
  ApiError,
  createEmptyResponse,
  createErrorResponse,
  createJsonResponse,
} from "./api-response";
import { authenticateAccessSubject } from "./auth/access-subject";
import { saveErrorReports } from "./errors/save-error-reports";
import {
  assertApiHost,
  assertJsonContent,
  assertSameOrigin,
} from "./request-guards";
import { syncPlayData } from "./sync/sync-play-data";
import type { WorkerEnv } from "./worker-env";

type ApiHandler = (
  request: Request,
  env: WorkerEnv,
  accessSubject: string,
) => Promise<Response>;

const apiHandlers = new Map<string, ApiHandler>([
  [
    SYNC_PATH,
    async (request, env, accessSubject) =>
      createJsonResponse(
        await syncPlayData(request, env, accessSubject, Date.now()),
      ),
  ],
  [
    ERROR_REPORTS_PATH,
    async (request, env, accessSubject) => {
      await saveErrorReports(request, env, accessSubject, Date.now());
      return createEmptyResponse();
    },
  ],
]);

async function respond(request: Request, env: WorkerEnv): Promise<Response> {
  const handle = apiHandlers.get(new URL(request.url).pathname);
  if (!handle) {
    throw new ApiError(404, "not-found");
  }
  if (request.method !== "POST") {
    throw new ApiError(405, "method-not-allowed");
  }

  const accessSubject = await authenticateAccessSubject(request, env);
  assertApiHost(request, env);
  assertSameOrigin(request);
  assertJsonContent(request);
  return handle(request, env, accessSubject);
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
