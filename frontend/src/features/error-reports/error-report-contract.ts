import {
  redactErrorMessage,
  selectCodeLocations,
} from "@/features/error-reports/error-redaction";
import { isGameId } from "@/features/records/sync/sync-contract";
import { isProblemId } from "@/games/problem-id";
import {
  isFiniteNumber,
  isNonNegativeInteger,
  isRecordObject,
} from "@/lib/type-guards";

export const ERROR_REPORTS_PATH = "/api/v1/errors";

export const ERROR_REPORTS_BODY_MAX_BYTES = 64 * 1024;
export const ERROR_REPORTS_MAX = 10;

const errorKinds = ["render", "error", "rejection", "load", "storage"] as const;
const screens = [
  "home",
  "game-home",
  "play",
  "how-to",
  "tutorial",
  "result",
  "performance",
  "records",
  "settings",
  "about",
  "licenses",
  "other",
] as const;
const operatingSystems = [
  "iOS",
  "iPadOS",
  "Android",
  "Windows",
  "macOS",
  "ChromeOS",
  "Linux",
] as const;
const browsers = [
  "Safari",
  "Chrome",
  "Edge",
  "Firefox",
  "Samsung Internet",
  "Opera",
  "LINE",
] as const;
const displayModes = ["browser", "standalone"] as const;

export type ErrorKind = (typeof errorKinds)[number];

export type ScreenLocation = {
  screen: (typeof screens)[number] | null;
  gameId: string | null;
  problemId: string | null;
};

export type ErrorDescription = {
  name: string | null;
  /** 中身を含まないと分かっている文でなければ null。 */
  message: string | null;
  /** `配信したスクリプトのパス:行:桁`。投げた場所が先頭。 */
  codeLocations: string[];
};

export type ClientDevice = {
  os: (typeof operatingSystems)[number] | null;
  osVersion: string | null;
  browser: (typeof browsers)[number] | null;
  browserVersion: string | null;
  viewportWidth: number | null;
  viewportHeight: number | null;
  devicePixelRatio: number | null;
  touch: boolean | null;
  displayMode: (typeof displayModes)[number] | null;
};

export type ErrorReport = ErrorDescription &
  ScreenLocation &
  ClientDevice & {
    id: string;
    occurredAt: number;
    /** 送る時ではなく、起きた時の版。 */
    appRevision: string | null;
    kind: ErrorKind;
  };

export type ReportingClient = {
  /** ID を保存できない端末は null。 */
  id: string | null;
  appRevision: string | null;
  device: ClientDevice;
};

export type ErrorReportsRequest = {
  client: ReportingClient;
  /** 空なら、端末の種類だけを知らせる。 */
  reports: readonly unknown[];
};

function readMatching(value: unknown, pattern: RegExp): string | null {
  return typeof value === "string" && pattern.test(value) ? value : null;
}

function readOneOf<Option extends string>(
  value: unknown,
  options: readonly Option[],
): Option | null {
  return options.find((option) => option === value) ?? null;
}

function readSize(value: unknown): number | null {
  return isNonNegativeInteger(value) && value <= 100_000 ? value : null;
}

function readUuid(value: unknown): string | null {
  return readMatching(value, /^[0-9a-f-]{36}$/);
}

function readRevision(value: unknown): string | null {
  return readMatching(value, /^[0-9a-f]{7,40}$/);
}

function readMajorVersion(value: unknown): string | null {
  return readMatching(value, /^\d{1,4}$/);
}

function readClientDevice(value: Record<string, unknown>): ClientDevice {
  const { devicePixelRatio, touch } = value;
  return {
    os: readOneOf(value.os, operatingSystems),
    osVersion: readMajorVersion(value.osVersion),
    browser: readOneOf(value.browser, browsers),
    browserVersion: readMajorVersion(value.browserVersion),
    viewportWidth: readSize(value.viewportWidth),
    viewportHeight: readSize(value.viewportHeight),
    devicePixelRatio:
      isFiniteNumber(devicePixelRatio) &&
      devicePixelRatio > 0 &&
      devicePixelRatio <= 100
        ? devicePixelRatio
        : null,
    touch: typeof touch === "boolean" ? touch : null,
    displayMode: readOneOf(value.displayMode, displayModes),
  };
}

export function readErrorReport(value: unknown): ErrorReport | null {
  if (!isRecordObject(value)) {
    return null;
  }
  const id = readUuid(value.id);
  const kind = readOneOf(value.kind, errorKinds);
  const { occurredAt } = value;
  if (
    id === null ||
    kind === null ||
    !isNonNegativeInteger(occurredAt) ||
    !Number.isSafeInteger(occurredAt)
  ) {
    return null;
  }
  return {
    id,
    occurredAt,
    appRevision: readRevision(value.appRevision),
    kind,
    name: readMatching(value.name, /^[A-Z][A-Za-z]{0,39}$/),
    message:
      typeof value.message === "string"
        ? redactErrorMessage(value.message)
        : null,
    codeLocations: Array.isArray(value.codeLocations)
      ? selectCodeLocations(value.codeLocations)
      : [],
    screen: readOneOf(value.screen, screens),
    gameId:
      typeof value.gameId === "string" && isGameId(value.gameId)
        ? value.gameId
        : null,
    problemId:
      typeof value.problemId === "string" && isProblemId(value.problemId)
        ? value.problemId
        : null,
    ...readClientDevice(value),
  };
}

export function readReportingClient(value: unknown): ReportingClient {
  const client = isRecordObject(value) ? value : {};
  return {
    id: readUuid(client.id),
    appRevision: readRevision(client.appRevision),
    device: readClientDevice(
      isRecordObject(client.device) ? client.device : {},
    ),
  };
}

export function isErrorReportsRequest(
  value: unknown,
): value is Record<"client", unknown> & { reports: unknown[] } {
  return (
    isRecordObject(value) &&
    isRecordObject(value.client) &&
    Array.isArray(value.reports)
  );
}
