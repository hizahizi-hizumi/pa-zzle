import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useArrivingPlayRecords } from "@/features/records/hooks/use-arriving-play-records";
import { importPlayRecord } from "@/features/records/storage";
import {
  announcePlayHistoryImport,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";
import {
  _private as recordSyncStatus,
  stopWaitingForPlayHistory,
  waitForPlayHistory,
} from "@/features/records/sync/record-sync-status";

const record: PlayRecord = {
  id: "record-1",
  gameId: "test-game",
  startedAt: 1_000,
  completedAt: 2_000,
  payloadVersion: 1,
  payload: {},
};

function renderArrivingPlayRecords() {
  return renderHook(() => useArrivingPlayRecords()).result;
}

describe("useArrivingPlayRecords", () => {
  let result: ReturnType<typeof renderArrivingPlayRecords>;

  beforeEach(() => {
    waitForPlayHistory();
    result = renderArrivingPlayRecords();
  });
  afterEach(() => {
    cleanup();
    recordSyncStatus.reset();
    window.localStorage.clear();
  });

  test("返事を待つ間は、まだ届くかもしれないとすること", () => {
    const { isArriving } = result.current;

    expect(isArriving).toBe(true);
  });

  test("返事が無いまま待ち終えたら、もう届かないとすること", () => {
    act(() => stopWaitingForPlayHistory());

    expect(result.current).toEqual({ records: [], isArriving: false });
  });

  describe("記録を取り込んで待ち終えた場合", () => {
    beforeEach(() => {
      act(() => {
        importPlayRecord(record, window.localStorage);
        announcePlayHistoryImport();
        stopWaitingForPlayHistory();
      });
    });

    test("取り込んだ記録を返すまでは、まだ届くかもしれないとすること", async () => {
      const { isArriving } = result.current;
      await act(() => publishImportedPlayHistory(window.localStorage));

      expect(isArriving).toBe(true);
      expect(result.current).toEqual({ records: [record], isArriving: false });
    });
  });
});
