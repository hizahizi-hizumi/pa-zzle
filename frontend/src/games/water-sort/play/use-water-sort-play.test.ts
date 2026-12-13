import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import * as problemSeed from "@/games/problem-seed";
import {
  _private,
  useWaterSortPlay,
  type WaterSortOperation,
} from "@/games/water-sort/play/use-water-sort-play";
import type { WaterSortPooledProblem } from "@/games/water-sort/problem/problem-pool";
import type { WaterSortMove } from "@/games/water-sort/puzzle/state";
import {
  applyWaterSortSessionMove,
  createWaterSortSession,
  undoWaterSortSession,
  type WaterSortSession,
} from "@/games/water-sort/session/session";

vi.mock("@/games/water-sort/problem-selection", () => ({
  selectWaterSortProblemForDifficulty: (_difficulty: string, seed: string) => ({
    problem: {
      initialState: [[0, 0, 0, 1], [1, 1, 1, 0], [], []],
    },
    identity: {
      generatorVersion: "1",
      seed,
      conditions: { colorCount: 2, capacity: 4, emptyBottleCount: 2 },
      generationAttempt: 1,
    },
    optimalMoveCount: 3,
  }),
}));

const initialState = [[0, 0, 0, 1], [1, 1, 1, 0], [], []];
const initialProblem: WaterSortPooledProblem = {
  problem: { initialState },
  identity: {
    generatorVersion: "1",
    seed: "use-water-sort-play",
    conditions: { colorCount: 2, capacity: 4, emptyBottleCount: 2 },
    generationAttempt: 1,
  },
  optimalMoveCount: 3,
};
const problemId = createProblemId(initialProblem.identity);
const [firstMove, secondMove, lastMove] = [
  { sourceBottleIndex: 0, destinationBottleIndex: 2 },
  { sourceBottleIndex: 1, destinationBottleIndex: 0 },
  { sourceBottleIndex: 2, destinationBottleIndex: 1 },
] as const satisfies readonly WaterSortMove[];
const startedAt = 1_000;
const initialSession = createWaterSortSession(
  initialProblem.problem,
  startedAt,
);
const firstMovedSession = applyWaterSortSessionMove(
  initialSession,
  firstMove,
  2_000,
);

type HookResult = { current: ReturnType<typeof useWaterSortPlay> };

const { createPlayState } = _private;

function renderRestoredPlay(
  session: WaterSortSession,
  {
    sourceBottleIndex = null,
    operation = null,
  }: {
    sourceBottleIndex?: number | null;
    operation?: WaterSortOperation | null;
  } = {},
): HookResult {
  savePlayState("water-sort", problemId, {
    ...createPlayState(initialProblem, session.startedAt),
    session,
    sourceBottleIndex,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useWaterSortPlay("1", initialProblem, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useWaterSortPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useWaterSortPlay("1")));
    });

    test("選んだ問題の盤面と最短手数でプレイを始めること", () => {
      const { state, optimalMoveCount, moveCount } = result.current;

      expect(state).toEqual(initialState);
      expect(optimalMoveCount).toBe(3);
      expect(moveCount).toBe(0);
    });

    test("注ぎ元の瓶を押すと注ぎ元に選ぶこと", () => {
      act(() => result.current.selectBottle(firstMove.sourceBottleIndex));
      const { sourceBottleIndex, operation } = result.current;

      expect(sourceBottleIndex).toBe(firstMove.sourceBottleIndex);
      expect(operation?.type).toBe("source-selected");
    });

    test("元に戻せる履歴がない操作は回数へ含めないこと", () => {
      act(() => result.current.undo());
      const { undoCount, canUndo } = result.current;

      expect(undoCount).toBe(0);
      expect(canUndo).toBe(false);
    });
  });

  describe("別の問題で最初に引いた seed が今と同じ問題を指す場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.spyOn(problemSeed, "createProblemSeed")
        .mockReturnValueOnce("water-sort-current")
        .mockReturnValueOnce("water-sort-current")
        .mockReturnValueOnce("water-sort-other");
      ({ result } = renderHook(() => useWaterSortPlay("1")));
    });

    test("seed を引き直して今と別の問題を始めること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity } = result.current;

      expect(problemIdentity.seed).toBe("water-sort-other");
    });
  });

  describe("注ぎ元を選んだ盤面の場合", () => {
    const sourceSelected: WaterSortOperation = {
      id: 0,
      type: "source-selected",
      bottleIndex: firstMove.sourceBottleIndex,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initialSession, {
        sourceBottleIndex: firstMove.sourceBottleIndex,
        operation: sourceSelected,
      });
    });

    test("合法な注ぎ先を押すとパズルの状態遷移を適用すること", () => {
      act(() => result.current.selectBottle(firstMove.destinationBottleIndex));
      const {
        state: currentState,
        moveCount,
        sourceBottleIndex,
        operation,
      } = result.current;

      expect(currentState).toEqual(firstMovedSession.puzzleState);
      expect(moveCount).toBe(1);
      expect(sourceBottleIndex).toBeNull();
      expect(operation).toMatchObject({
        type: "poured",
        isClearingMove: false,
      });
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.selectBottle(firstMove.destinationBottleIndex));
      const { operation } = result.current;

      expect(operation?.id).not.toBe(sourceSelected.id);
    });

    test("パズルのルールが拒否する注ぎ先では盤面と手数を変更しないこと", () => {
      act(() => result.current.selectBottle(1));
      const {
        state: currentState,
        moveCount,
        sourceBottleIndex,
        operation,
      } = result.current;

      expect(currentState).toEqual(initialState);
      expect(moveCount).toBe(0);
      expect(sourceBottleIndex).toBe(firstMove.sourceBottleIndex);
      expect(operation?.type).toBe("invalid");
    });
  });

  describe("1手注いだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(firstMovedSession);
    });

    test("元に戻して盤面を復元しても成立済みの注水手数を減らさないこと", () => {
      act(() => result.current.undo());
      const {
        state: currentState,
        moveCount,
        undoCount,
        canUndo,
      } = result.current;

      expect(currentState).toEqual(initialState);
      expect(moveCount).toBe(1);
      expect(undoCount).toBe(1);
      expect(canUndo).toBe(false);
    });

    test("盤面を戻すと同じ問題の初期状態へ戻し、手数と開始時刻を引き継ぐこと", () => {
      act(() => result.current.restart());
      const {
        state: currentState,
        problemIdentity,
        moveCount,
        restartCount,
        startedAt: currentStartedAt,
        canUndo,
      } = result.current;

      expect(currentState).toEqual(initialState);
      expect(problemIdentity).toEqual(initialProblem.identity);
      expect(moveCount).toBe(1);
      expect(restartCount).toBe(1);
      expect(currentStartedAt).toBe(startedAt);
      expect(canUndo).toBe(false);
    });
  });

  describe("待ったと盤面を戻すを数えた盤面の場合", () => {
    const countedSession = {
      ...undoWaterSortSession(firstMovedSession),
      restartCount: 1,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(countedSession);
    });

    test("新しい問題では別シードへ切り替えてプレイ成績を初期化すること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity, moveCount, undoCount, restartCount } =
        result.current;

      expect(problemIdentity.seed).not.toBe(initialProblem.identity.seed);
      expect(moveCount).toBe(0);
      expect(undoCount).toBe(0);
      expect(restartCount).toBe(0);
    });
  });

  describe("最後の手の注ぎ元を選んだ盤面の場合", () => {
    const lastMoveSession = applyWaterSortSessionMove(
      firstMovedSession,
      secondMove,
      3_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastMoveSession, {
        sourceBottleIndex: lastMove.sourceBottleIndex,
      });
    });

    test("盤面を完成させると完成演出へ進み、最短手数と色数で結果を作ること", () => {
      act(() => result.current.selectBottle(lastMove.destinationBottleIndex));
      const {
        status,
        progress: currentProgress,
        operation,
        result: playResult,
      } = result.current;

      expect(status).toBe("cleared");
      expect(currentProgress).toBe("clearing");
      expect(operation).toMatchObject({ isClearingMove: true });
      expect(playResult).toMatchObject({
        moveCount: 3,
        optimalMoveCount: 3,
        moveDelta: 0,
        colorCount: 2,
      });
    });

    describe("盤面を完成させて完成演出へ進んだ場合", () => {
      beforeEach(() => {
        act(() => result.current.selectBottle(lastMove.destinationBottleIndex));
      });

      test("完成演出を終えると、操作の知らせを消すこと", () => {
        act(() => result.current.completeClearAnimation());
        const { operation } = result.current;

        expect(operation).toBeNull();
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    const clearedSession = applyWaterSortSessionMove(
      applyWaterSortSessionMove(firstMovedSession, secondMove, 3_000),
      lastMove,
      4_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("同じ問題へ再挑戦すると同じシードで別プレイとして計測すること", () => {
      act(() => result.current.replay());
      const {
        status,
        progress: currentProgress,
        state: currentState,
        problemIdentity,
        moveCount,
        result: playResult,
      } = result.current;

      expect(status).toBe("playing");
      expect(currentProgress).toBe("playing");
      expect(currentState).toEqual(initialState);
      expect(problemIdentity).toEqual(initialProblem.identity);
      expect(moveCount).toBe(0);
      expect(playResult).toBeNull();
    });
  });
});
