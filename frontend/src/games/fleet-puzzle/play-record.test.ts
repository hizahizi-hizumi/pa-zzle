import { getPlayRecordMetricValue } from "@/features/records/play-record-definition";
import {
  createFleetPuzzlePlayRecord,
  fleetPuzzlePlayRecordDefinition,
  isFleetPuzzlePlayRecord,
  restoreFleetPuzzleRecordedResult,
} from "@/games/fleet-puzzle/play-record";
import {
  FLEET_PUZZLE_GENERATOR_VERSION,
  type FleetPuzzleProblemIdentity,
} from "@/games/fleet-puzzle/problem/problem";

const problemIdentity: FleetPuzzleProblemIdentity = {
  generatorVersion: FLEET_PUZZLE_GENERATOR_VERSION,
  seed: "1000023",
  conditions: {
    size: 7,
    fleet: "432211",
    revealPolicy: "any",
    hardestTier: "placement",
  } as const,
};

// 基準時間は 10 + 45×1.5 + 2×5 = 87.5秒。
const workload = {
  hiddenCellCount: 45,
  stallCount: 2,
  fleetReadingCount: 1,
  lookaheadCount: 0,
  deepLookaheadCount: 0,
};

const performance = {
  elapsedMs: 105_000,
  retractedShipCount: 1,
  restartCount: 0,
  undoCount: 1,
  inputCount: 14,
};

const record = createFleetPuzzlePlayRecord({
  difficulty: "1",
  problemIdentity,
  workload,
  startedAt: 1_000,
  completedAt: 106_000,
  result: performance,
});

function withPayload(overrides: Record<string, unknown>) {
  return { ...record, payload: { ...record.payload, ...overrides } };
}

describe("createFleetPuzzlePlayRecord", () => {
  test("完了プレイと遊んだ問題の事実だけを保存用記録へ写すこと", () => {
    const { payload } = record;

    expect(payload).toEqual({
      difficulty: "1",
      problemIdentity,
      workload,
      performance,
    });
  });
});

describe("isFleetPuzzlePlayRecord", () => {
  const cases = [
    ["作った記録", record, true],
    ["未定義の難易度", withPayload({ difficulty: "9" }), false],
    [
      "操作より多い待った",
      withPayload({ performance: { ...performance, undoCount: 15 } }),
      false,
    ],
    [
      "1本のなぞりで2隻を置いて消した、操作より多い船の置き直し",
      withPayload({ performance: { ...performance, retractedShipCount: 15 } }),
      true,
    ],
    [
      "隠れたマスの無い作業量",
      withPayload({ workload: { ...workload, hiddenCellCount: 0 } }),
      false,
    ],
    ["別のゲーム", { ...record, gameId: "takuzu" }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isFleetPuzzlePlayRecord(value);

    expect(result).toBe(expected);
  });
});

describe("restoreFleetPuzzleRecordedResult", () => {
  test("今の版の記録から結果画面の値を作り直すこと", () => {
    const restored = restoreFleetPuzzleRecordedResult(record);

    expect(restored?.result.score.total).toBe(89);
    expect(restored?.result.timeDeltaMs).toBe(17_500);
  });

  describe("生成器の版が今と違う記録の場合", () => {
    const olderRecord = withPayload({
      problemIdentity: { ...problemIdentity, generatorVersion: "0" },
    });

    test("記録としては読み、結果画面は作り直さないこと", () => {
      const readable = isFleetPuzzlePlayRecord(olderRecord);
      const restored = restoreFleetPuzzleRecordedResult(olderRecord);

      expect(readable).toBe(true);
      expect(restored).toBeNull();
    });
  });
});

describe("fleetPuzzlePlayRecordDefinition", () => {
  const cases = [
    ["play-score", 89],
    ["time-delta-ms", 17_500],
    ["retracted-ship-count", 1],
  ] as const;

  test.each(cases)("%s の自己ベストの値を返すこと", (metricId, expected) => {
    const value = getPlayRecordMetricValue(
      record,
      fleetPuzzlePlayRecordDefinition,
      metricId,
    );

    expect(value).toBe(expected);
  });
});
