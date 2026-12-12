import { _private } from "@/app/game-integration/bridges/PlayableBridges";
import { createBridgesResult } from "@/games/bridges/play/use-bridges-play";
import { createBridgesProblemIdentity } from "@/games/bridges/problem/problem";

describe("createPlayRecord", () => {
  const { createPlayRecord } = _private;
  const workload = {
    islandCount: 24,
    edgeCount: 32,
    bridgeCount: 26,
    countRoundCount: 3,
    connectivityRoundCount: 3,
    countReasoningUndecidedEdgeCount: 26,
  };
  const completed = {
    difficulty: "5",
    problemIdentity: createBridgesProblemIdentity(
      {
        size: 10,
        islandDensity: 0.26,
        doubleBridgeRate: 0.65,
        extraBridgeRate: 0.25,
        splitRate: 0.45,
        refinementSteps: 500,
        refinementGoal: "lookahead",
        layoutSymmetry: "none",
      },
      16,
    ),
    startedAt: 1_000,
    completedAt: 288_000,
    result: createBridgesResult(
      {
        elapsedMs: 287_000,
        undoCount: 2,
        restartCount: 0,
        inputCount: 40,
        blockedCount: 1,
      },
      workload,
    ),
  } as const;

  test("結果の作業の量を記録に残すこと", () => {
    const record = createPlayRecord(completed);

    expect(record.payload.workload).toEqual(workload);
  });
});
