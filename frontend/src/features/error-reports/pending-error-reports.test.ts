import {
  ERROR_REPORTS_MAX,
  type ErrorReport,
} from "@pa-zzle/shared/error-reports/error-report-contract";
import {
  createPendingErrorReports,
  type PendingErrorReports,
} from "@/features/error-reports/pending-error-reports";
import type { BrowserStorage } from "@/lib/browser-storage";
import { createMemoryStorage } from "@/testing/browser-storage";

const now = Date.UTC(2026, 11, 1);
const oneDayMs = 24 * 60 * 60 * 1000;

function createReport(index: number, occurredAt = now + index): ErrorReport {
  return {
    id: `11111111-2222-4333-8444-${String(index).padStart(12, "0")}`,
    occurredAt,
    appRevision: null,
    kind: "error",
    name: "TypeError",
    message: null,
    codeLocations: [],
    screen: "home",
    gameId: null,
    problemId: null,
    os: null,
    osVersion: null,
    browser: null,
    browserVersion: null,
    viewportWidth: null,
    viewportHeight: null,
    devicePixelRatio: null,
    touch: null,
    displayMode: null,
  };
}

describe("createPendingErrorReports", () => {
  let storage: BrowserStorage;
  let pending: PendingErrorReports;

  beforeEach(() => {
    storage = createMemoryStorage();
    pending = createPendingErrorReports(storage);
  });

  test("次に開いたときにも、古い順に残っていること", () => {
    pending.put(createReport(2));
    pending.put(createReport(1));
    const kept = createPendingErrorReports(storage).list(now);

    expect(kept).toEqual([createReport(1), createReport(2)]);
  });

  test("同じ ID の報告は、後のもので書き換えること", () => {
    pending.put(createReport(1));
    pending.put({ ...createReport(1), osVersion: "16" });
    const kept = pending.list(now);

    expect(kept).toEqual([{ ...createReport(1), osVersion: "16" }]);
  });

  test("送り終えた報告を端末から消すこと", () => {
    pending.put(createReport(1));
    pending.put(createReport(2));
    pending.remove([createReport(1)]);
    const kept = pending.list(now);

    expect(kept).toEqual([createReport(2)]);
    expect(storage.length).toBe(1);
  });

  test("1回に送れる件数を超えた分は、古いものから端末ごと捨てること", () => {
    for (let index = 0; index <= ERROR_REPORTS_MAX; index += 1) {
      pending.put(createReport(index));
    }
    const kept = pending.list(now);

    expect(kept).toHaveLength(ERROR_REPORTS_MAX);
    expect(kept[0]).toEqual(createReport(1));
    expect(storage.length).toBe(ERROR_REPORTS_MAX);
  });

  test("7日送れなかった報告を捨てること", () => {
    pending.put(createReport(1, now - 7 * oneDayMs));
    pending.put(createReport(2, now - 7 * oneDayMs + 1));
    const kept = pending.list(now);

    expect(kept.map(({ id }) => id)).toEqual([createReport(2).id]);
    expect(storage.length).toBe(1);
  });

  describe("読めない値が残っている場合", () => {
    beforeEach(() => {
      storage.setItem("pa-zzle.error-report.v1:broken", "not-json");
    });

    test("報告とせずに消すこと", () => {
      const kept = pending.list(now);

      expect(kept).toEqual([]);
      expect(storage.length).toBe(0);
    });
  });

  describe("端末に書けない場合", () => {
    beforeEach(() => {
      vi.spyOn(storage, "setItem").mockImplementation(() => {
        throw new DOMException("quota", "QuotaExceededError");
      });
    });

    test("開いている間は持ち続け、送り終えたら捨てること", () => {
      pending.put(createReport(1));
      const kept = pending.list(now);
      pending.remove(kept);
      const rest = pending.list(now);

      expect(kept).toEqual([createReport(1)]);
      expect(rest).toEqual([]);
    });
  });
});
