import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { act, cleanup, renderHook } from "@testing-library/react";
import { usePlayRecords } from "@/features/records/hooks/use-play-records";
import { importPlayRecord } from "@/features/records/storage";
import {
  type PublishedPlayHistory,
  publishImportedPlayHistory,
} from "@/features/records/sync/play-history-import";

const record: PlayRecord = {
  id: "record-1",
  gameId: "test-game",
  startedAt: 1_000,
  completedAt: 2_000,
  payloadVersion: 1,
  payload: {},
};

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("usePlayRecords", () => {
  let hook: { result: { current: PublishedPlayHistory } };

  beforeEach(() => {
    hook = renderHook(() => usePlayRecords());
  });

  describe("ほかの端末の記録を保存した場合", () => {
    beforeEach(() => {
      importPlayRecord(record, window.localStorage);
    });

    test("取り込みを知らされるまでは変えず、知らされたら読み直して返すこと", async () => {
      const before = hook.result.current.records;
      await act(() => publishImportedPlayHistory(window.localStorage));
      const after = hook.result.current.records;

      expect(before).toEqual([]);
      expect(after).toEqual([record]);
    });
  });
});
