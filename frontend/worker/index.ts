import { ApiError, createErrorResponse } from "./api-response";
import type { WorkerEnv } from "./worker-env";

export default {
  async fetch(_request: Request, _env: WorkerEnv): Promise<Response> {
    return createErrorResponse(new ApiError(404, "not-found"));
  },
} satisfies ExportedHandler<WorkerEnv>;
