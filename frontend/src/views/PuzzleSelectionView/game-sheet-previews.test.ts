import type { PlayRecord } from "@pa-zzle/shared/records/play-record";
import { act, renderHook } from "@testing-library/react";
import type { GameCatalogEntry } from "@/app/game-integration/game-catalog-entry";
import { subscribeZukanPieceFramed } from "@/app/shell/zukan-piece-transit";
import { PLAY_SCORE_METRIC_ID } from "@/features/records/play-record-definition";
import { writeZukanLastViewed } from "@/features/zukan/zukan-viewed-history";
import { useGameSheetPreviews } from "@/views/PuzzleSelectionView/game-sheet-previews";

vi.mock("@/app/shell/zukan-piece-transit", () => ({
  subscribeZukanPieceFramed: vi.fn(() => () => {}),
}));

const game = {
  id: "nanpure",
  listPoolProblemIds: (difficulty: string) => (difficulty === "3" ? ["p"] : []),
  recordProblemPlayTarget: () => ({ difficulty: "3", problemId: "p" }),
  attemptProblemPlayTarget: () => null,
  playRecordDisplay: {
    definition: {
      gameId: "nanpure",
      isRecord: () => true,
      getComparisonKey: () => "3",
      personalBestMetrics: [
        {
          id: PLAY_SCORE_METRIC_ID,
          direction: "higher",
          getValue: () => 100,
        },
      ],
      getClearPerformance: () => ({ elapsedMs: 60_000 }),
    },
  },
} as unknown as GameCatalogEntry;

const record: PlayRecord = {
  id: "record",
  gameId: "nanpure",
  startedAt: 0,
  completedAt: 60_000,
  payloadVersion: 1,
  payload: {},
};
const games = [game];
const records = [record];

function frameSolvedPiece(gameId = "nanpure") {
  const listener = vi.mocked(subscribeZukanPieceFramed).mock.calls.at(-1)?.[0];
  return listener?.({ gameId, difficulty: "3", index: 0 }) ?? null;
}

describe("useGameSheetPreviews", () => {
  beforeEach(() => {
    writeZukanLastViewed("nanpure", { "3": { p: "clear" } });
    renderHook(() => useGameSheetPreviews(games, "nanpure", records, []));
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  describe("評価段階が上がった問題のピースが、額にはまる場合", () => {
    test("収まるまでは前回からの変化とし、収まった後は変化としないこと", () => {
      const first = frameSolvedPiece();
      act(() => first?.markFramed());
      const second = frameSolvedPiece();

      expect(first?.showsChange).toBe(true);
      expect(second?.showsChange).toBe(false);
    });
  });

  describe("ほかのゲームのピースの場合", () => {
    test("受け取らないこと", () => {
      const framing = frameSolvedPiece("water-sort");

      expect(framing).toBeNull();
    });
  });
});
