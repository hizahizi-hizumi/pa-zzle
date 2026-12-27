import {
  type RecordSyncState,
  saveRecordSyncState,
} from "@/features/records/sync/record-sync-state";
import {
  _private,
  isPlayHistoryIncomplete,
  isWaitingForPlayHistory,
  notifyRecordSyncStatusChanged,
  waitForPlayHistory,
} from "@/features/records/sync/record-sync-status";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});

afterEach(() => {
  _private.reset();
  window.localStorage.clear();
  vi.useRealTimers();
});

function readHistoryStatus() {
  return {
    isIncomplete: isPlayHistoryIncomplete(),
    isWaiting: isWaitingForPlayHistory(),
  };
}

function saveState({ isCaughtUp }: Pick<RecordSyncState, "isCaughtUp">) {
  saveRecordSyncState(
    {
      ownerUserId: "user-1",
      epoch: "1",
      cursor: { records: 0, attempts: 0 },
      isCaughtUp,
      fullySentAt: 0,
      fullSendProgress: null,
    },
    window.localStorage,
  );
}

describe("waitForPlayHistory", () => {
  describe("サーバーに一度も届いていない端末の場合", () => {
    test("短い間だけ、履歴が揃っていないものとして待つこと", () => {
      waitForPlayHistory();
      vi.advanceTimersByTime(_private.HISTORY_WAIT_MS - 1);
      const beforeLimit = readHistoryStatus();
      vi.advanceTimersByTime(1);
      const afterLimit = readHistoryStatus();

      expect(beforeLimit).toEqual({ isIncomplete: true, isWaiting: true });
      expect(afterLimit).toEqual({ isIncomplete: false, isWaiting: false });
    });
  });

  describe.each([
    ["まだ残りがある", false, { isIncomplete: true, isWaiting: false }],
    ["揃っている", true, { isIncomplete: false, isWaiting: false }],
  ])("%s端末の場合", (_, isCaughtUp, expected) => {
    beforeEach(() => {
      saveState({ isCaughtUp });
    });

    test("待ち終えた後も、残りがあるかどうかを保つこと", () => {
      waitForPlayHistory();
      vi.advanceTimersByTime(_private.HISTORY_WAIT_MS);
      const status = readHistoryStatus();

      expect(status).toEqual(expected);
    });
  });
});

describe("isPlayHistoryIncomplete", () => {
  describe("ほかのタブが残りを取り込んでいる場合", () => {
    beforeEach(() => {
      saveState({ isCaughtUp: false });
      notifyRecordSyncStatusChanged();
    });

    test("揃ったと書き留められても、知らされるまでは揃っていないものとすること", () => {
      saveState({ isCaughtUp: true });
      const beforeNotice = isPlayHistoryIncomplete();
      notifyRecordSyncStatusChanged();
      const afterNotice = isPlayHistoryIncomplete();

      expect(beforeNotice).toBe(true);
      expect(afterNotice).toBe(false);
    });
  });
});
