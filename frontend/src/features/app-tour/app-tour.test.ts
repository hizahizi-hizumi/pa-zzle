import { _private, appTour } from "@/features/app-tour/app-tour";
import { readPlayRecords } from "@/features/records/read-play-history";
import { isPlayHistoryIncomplete } from "@/features/records/read-record-sync-status";

vi.mock("@/features/records/read-play-history", () => ({
  readPlayAttempts: () => [],
  readPlayRecords: vi.fn(),
  subscribePlayAttempts: () => () => {},
}));
vi.mock("@/features/records/read-record-sync-status", () => ({
  isPlayHistoryIncomplete: vi.fn(),
  subscribeRecordSyncStatus: () => () => {},
}));

beforeEach(() => {
  vi.mocked(readPlayRecords).mockReturnValue([]);
  vi.mocked(isPlayHistoryIncomplete).mockReturnValue(false);
});

afterEach(() => {
  window.localStorage.clear();
  _private.reset();
});

describe("getStage", () => {
  test("履歴が無く、案内を見たことも無い人には、遊び方の場所から示すこと", () => {
    const stage = appTour.getStage();

    expect(stage).toBe("how-to-play");
  });

  describe("プレイの履歴がある場合", () => {
    beforeEach(() => {
      vi.mocked(readPlayRecords).mockReturnValue([
        {
          id: "first",
          gameId: "test-game",
          startedAt: 1_000,
          completedAt: 2_000,
          payloadVersion: 1,
          payload: { value: 1 },
        },
      ]);
    });

    test("案内を出さないこと", () => {
      const stage = appTour.getStage();

      expect(stage).toBe("closed");
    });
  });

  describe("ほかの端末の履歴を待っている場合", () => {
    beforeEach(() => {
      vi.mocked(isPlayHistoryIncomplete).mockReturnValue(true);
    });

    test("まだ始めないこと", () => {
      const stage = appTour.getStage();

      expect(stage).toBe("closed");
    });
  });

  describe("案内の途中で、履歴の送受信が始まった場合", () => {
    beforeEach(() => {
      appTour.getStage();
      vi.mocked(isPlayHistoryIncomplete).mockReturnValue(true);
    });

    test("途中の案内を消さないこと", () => {
      const stage = appTour.getStage();

      expect(stage).toBe("how-to-play");
    });
  });

  describe("遊び方の場所を示し終えた後にアプリを開き直した場合", () => {
    beforeEach(() => {
      appTour.finishHowToPlay();
      _private.reset();
    });

    test("続きから示すこと", () => {
      const stage = appTour.getStage();

      expect(stage).toBe("piece");
    });
  });

  describe("案内を終えてからアプリを開き直した場合", () => {
    beforeEach(() => {
      appTour.close();
      _private.reset();
    });

    test("また始めないこと", () => {
      const stage = appTour.getStage();

      expect(stage).toBe("closed");
    });
  });
});

describe("finishHowToPlay", () => {
  describe("案内を終えた人の場合", () => {
    beforeEach(() => {
      appTour.close();
    });

    test("案内を再開しないこと", () => {
      appTour.finishHowToPlay();
      const stage = appTour.getStage();

      expect(stage).toBe("closed");
    });
  });
});
