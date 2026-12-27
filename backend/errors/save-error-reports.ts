import {
  ERROR_REPORTS_BODY_MAX_BYTES,
  ERROR_REPORTS_MAX,
  isErrorReportsRequest,
  readErrorReport,
  readReportingClient,
} from "@pa-zzle/shared/error-reports/error-report-contract";
import { ApiError } from "../api-response";
import { resolveUserId } from "../auth/user-store";
import { readJsonBody } from "../request-guards";
import type { WorkerEnv } from "../worker-env";
import {
  deleteErrorReportsReceivedBefore,
  insertErrorReport,
  putClient,
} from "./error-report-store";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const RETENTION_MS = 90 * ONE_DAY_MS;
const REPORTS_PER_DAY_MAX = 50;

export async function saveErrorReports(
  request: Request,
  { DB }: Pick<WorkerEnv, "DB">,
  accessSubject: string,
  now: number,
): Promise<void> {
  const body = await readJsonBody(request, ERROR_REPORTS_BODY_MAX_BYTES);
  if (!isErrorReportsRequest(body)) {
    throw new ApiError(400, "invalid-request");
  }
  if (body.reports.length > ERROR_REPORTS_MAX) {
    throw new ApiError(413, "payload-too-large");
  }
  const { id: clientId, ...client } = readReportingClient(body.client);
  const reports = body.reports
    .map(readErrorReport)
    .filter((report) => report !== null);
  const userId = await resolveUserId(DB, accessSubject, now);

  await DB.batch([
    deleteErrorReportsReceivedBefore(DB, now - RETENTION_MS),
    ...(clientId === null
      ? []
      : [putClient(DB, userId, { ...client, id: clientId }, now)]),
    ...reports.map((report) =>
      insertErrorReport(DB, userId, clientId, report, now, {
        since: now - ONE_DAY_MS,
        count: REPORTS_PER_DAY_MAX,
      }),
    ),
  ]);
}

export const _private = { REPORTS_PER_DAY_MAX };
