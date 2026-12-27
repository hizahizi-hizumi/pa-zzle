import {
  ERROR_REPORTS_PATH,
  type ErrorDescription,
  type ErrorKind,
  type ErrorReport,
  type ErrorReportsRequest,
  type ReportingClient,
  readErrorReport,
  readReportingClient,
} from "@pa-zzle/shared/error-reports/error-report-contract";
import { createClientDeviceReader } from "@/features/error-reports/client-device";
import {
  describeErrorEvent,
  describeFailedResource,
  describeThrown,
} from "@/features/error-reports/describe-error";
import { createPendingErrorReports } from "@/features/error-reports/pending-error-reports";
import { describeScreen } from "@/features/error-reports/screen-location";
import { getClientId } from "@/features/records/client-id";
import { subscribePlayRecordSaveFailed } from "@/features/records/play-record-save-failed";
import { postToApi } from "@/lib/api-request";
import { type BrowserStorage, getDefaultStorage } from "@/lib/browser-storage";
import { scheduleIdleTask } from "@/lib/idle-task";
import { buildRevision } from "@/lib/internal-diagnostics";

const REPORTS_PER_LAUNCH_MAX = 5;
const SENDS_PER_LAUNCH_MAX = 10;
// 続けて起きた不具合を1回で送る。
const SEND_WAIT_MS = 2_000;

export type ErrorReporter = {
  report: (kind: ErrorKind, thrown: unknown) => void;
  stop: () => void;
};

async function postReports(
  client: ReportingClient,
  reports: readonly ErrorReport[],
): Promise<"settled" | "unreachable"> {
  const request: ErrorReportsRequest = { client, reports };
  const { status } = await postToApi(ERROR_REPORTS_PATH, request);
  // 400 と 413 は、送り直しても受け付けられない。
  return [204, 400, 413].includes(status) ? "settled" : "unreachable";
}

export function startErrorReporter(
  storage: BrowserStorage | null = getDefaultStorage(),
): ErrorReporter {
  const pending = createPendingErrorReports(storage);
  const device = createClientDeviceReader();
  const reportsWithoutVersion: ErrorReport[] = [];
  let isVersionRead = false;
  const reportedKeys = new Set<string>();
  let isDeviceReported = false;
  let isSending = false;
  let sendCount = 0;
  let timer: number | undefined;

  // 版を待つ送信より先に書き足せるよう、送り始める前に登録する。
  device.versionRead
    .then(() => {
      isVersionRead = true;
      const { osVersion } = device.describe();
      for (const report of reportsWithoutVersion.splice(0)) {
        pending.put({ ...report, osVersion });
      }
    })
    .catch(() => {});

  function requestSendSoon() {
    window.clearTimeout(timer);
    timer = window.setTimeout(send, SEND_WAIT_MS);
  }

  async function send() {
    if (sendCount >= SENDS_PER_LAUNCH_MAX) {
      return;
    }
    if (isSending) {
      requestSendSoon();
      return;
    }
    isSending = true;
    // ここから例外が漏れると、それが次の不具合として届き、送り続ける。
    try {
      await device.versionRead;
      const reports = pending.list(Date.now());
      if (reports.length > 0 || !isDeviceReported) {
        sendCount += 1;
        const client = readReportingClient({
          id: getClientId(storage),
          appRevision: buildRevision,
          device: device.describe(),
        });
        if ((await postReports(client, reports)) === "settled") {
          isDeviceReported = true;
          pending.remove(reports);
        }
      }
    } catch {
      // 届かなかった分は端末に残り、次に送る時に一緒に送る。
    } finally {
      isSending = false;
    }
  }

  function capture(kind: ErrorKind, describe: () => ErrorDescription | null) {
    // ここから例外が漏れると、それが次の不具合として届く。
    try {
      if (reportedKeys.size >= REPORTS_PER_LAUNCH_MAX) {
        return;
      }
      const description = describe();
      if (!description) {
        return;
      }
      const { name, message, codeLocations } = description;
      const key = JSON.stringify([name, message, codeLocations[0]]);
      if (reportedKeys.has(key)) {
        return;
      }
      reportedKeys.add(key);
      const report = readErrorReport({
        ...description,
        ...describeScreen(window.location.pathname),
        id: crypto.randomUUID(),
        occurredAt: Date.now(),
        appRevision: buildRevision,
        kind,
        ...device.describe(),
      });
      if (!report) {
        return;
      }
      if (!isVersionRead) {
        reportsWithoutVersion.push(report);
      }
      // 版が分かる前にアプリが閉じても残るよう、版を待たずに残す。
      pending.put(report);
      requestSendSoon();
    } catch {}
  }

  function report(kind: ErrorKind, thrown: unknown) {
    capture(kind, () => describeThrown(thrown));
  }

  function handleError(event: Event) {
    if (event instanceof ErrorEvent) {
      capture("error", () => describeErrorEvent(event));
    } else if (event.target instanceof Element) {
      const { target } = event;
      capture("load", () => describeFailedResource(target));
    }
  }

  function handleRejection({ reason }: PromiseRejectionEvent) {
    report("rejection", reason);
  }

  function handlePreloadError({ payload }: VitePreloadErrorEvent) {
    report("load", payload);
  }

  // 要素の読み込みの失敗は window まで上がってこないので、降りる途中で受ける。
  window.addEventListener("error", handleError, true);
  window.addEventListener("unhandledrejection", handleRejection);
  window.addEventListener("vite:preloadError", handlePreloadError);
  window.addEventListener("online", send);
  const unsubscribeSaveFailed = subscribePlayRecordSaveFailed((error) =>
    report("storage", error),
  );
  const cancelFirstSend = scheduleIdleTask(send);

  return {
    report,
    stop() {
      window.removeEventListener("error", handleError, true);
      window.removeEventListener("unhandledrejection", handleRejection);
      window.removeEventListener("vite:preloadError", handlePreloadError);
      window.removeEventListener("online", send);
      unsubscribeSaveFailed();
      cancelFirstSend();
      window.clearTimeout(timer);
    },
  };
}
