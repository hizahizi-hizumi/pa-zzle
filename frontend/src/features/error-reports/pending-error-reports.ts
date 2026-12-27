import {
  ERROR_REPORTS_MAX,
  type ErrorReport,
  readErrorReport,
} from "@pa-zzle/shared/error-reports/error-report-contract";
import {
  type BrowserStorage,
  listStoredItems,
  parseStoredJson,
} from "@/lib/browser-storage";

// ほかのタブの分を消さないよう、1件ごとに別のキーへ書く。
const KEY_PREFIX = "pa-zzle.error-report.v1:";
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export type PendingErrorReports = {
  put: (report: ErrorReport) => void;
  /** 古い順。端末に残す件数と期間を超えた分は捨てる。 */
  list: (now: number) => ErrorReport[];
  remove: (reports: readonly ErrorReport[]) => void;
};

export function createPendingErrorReports(
  storage: BrowserStorage | null,
): PendingErrorReports {
  // 端末に書けなくても、開いている間は送れるようにする。
  const unsaved = new Map<string, ErrorReport>();

  function removeById(id: string) {
    unsaved.delete(id);
    storage?.removeItem(`${KEY_PREFIX}${id}`);
  }

  function readSaved(): ErrorReport[] {
    if (!storage) {
      return [];
    }
    return listStoredItems(storage, KEY_PREFIX).flatMap(({ key, value }) => {
      const report = readErrorReport(parseStoredJson(value));
      if (report === null) {
        storage.removeItem(key);
        return [];
      }
      return [report];
    });
  }

  return {
    put(report) {
      try {
        if (!storage) {
          throw new Error("No storage");
        }
        storage.setItem(`${KEY_PREFIX}${report.id}`, JSON.stringify(report));
        unsaved.delete(report.id);
      } catch {
        unsaved.set(report.id, report);
      }
    },
    list(now) {
      const reportsById = new Map(
        [...readSaved(), ...unsaved.values()].map((report) => [
          report.id,
          report,
        ]),
      );
      const reports = [...reportsById.values()].sort(
        (left, right) => left.occurredAt - right.occurredAt,
      );
      const kept = reports
        .filter(({ occurredAt }) => now - occurredAt < KEEP_MS)
        .slice(-ERROR_REPORTS_MAX);
      for (const report of reports) {
        if (!kept.includes(report)) {
          removeById(report.id);
        }
      }
      return kept;
    },
    remove(reports) {
      for (const { id } of reports) {
        removeById(id);
      }
    },
  };
}
