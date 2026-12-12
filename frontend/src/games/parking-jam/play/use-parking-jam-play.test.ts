import { act, cleanup, renderHook } from "@testing-library/react";

import type { ParkingJamDifficulty } from "@/games/parking-jam/difficulty";
import {
  _private,
  type ParkingJamOperation,
  useParkingJamPlay,
} from "@/games/parking-jam/play/use-parking-jam-play";
import { restoreParkingJamProblem } from "@/games/parking-jam/problem/generator";
import type { ParkingJamIdentifiedProblem } from "@/games/parking-jam/problem/problem";
import { selectParkingJamProblemForDifficulty } from "@/games/parking-jam/problem-selection";
import type { ParkingJamMove } from "@/games/parking-jam/puzzle/board";
import {
  attemptParkingJamSessionMove,
  createParkingJamSession,
  type ParkingJamSession,
  undoParkingJamSession,
} from "@/games/parking-jam/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import * as problemSeed from "@/games/problem-seed";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type HookResult = ReturnType<typeof useParkingJamPlay>;

const { getSpeedReference } = _private;

const pooledDifficulty: ParkingJamDifficulty = "3";
const pooled = selectParkingJamProblemForDifficulty(
  pooledDifficulty,
  "parking-jam-level-3-selection",
);
const { solvabilityAnalysis, difficultyAnalysis } = restoreParkingJamProblem(
  pooled.identity,
);

describe("useParkingJamPlay", () => {
  const difficultyCases = [
    ["1", "parking-jam-level-1-selection"],
    ["2", "parking-jam-level-2-selection"],
    ["3", "parking-jam-level-3-selection"],
    ["4", "parking-jam-level-4-selection"],
    ["5", "parking-jam-level-5-selection"],
  ] as const;

  describe.each(difficultyCases)("%s の場合", (difficulty, seed) => {
    const expected = selectParkingJamProblemForDifficulty(difficulty, seed);
    let result: { current: HookResult };

    beforeEach(() => {
      vi.spyOn(problemSeed, "createProblemSeed").mockReturnValue(seed);
      ({ result } = renderHook(() => useParkingJamPlay(difficulty)));
    });

    test("対応するレベルの問題集から選んだ問題でプレイを開始すること", () => {
      const { problemIdentity, board } = result.current;

      expect(problemIdentity).toEqual(expected.identity);
      expect(board).toEqual(expected.problem.board);
    });
  });

  describe("開始時に問題を渡す場合", () => {
    const given = selectParkingJamProblemForDifficulty("5", "given-problem");
    let result: { current: HookResult };

    beforeEach(() => {
      vi.spyOn(problemSeed, "createProblemSeed").mockReturnValue(
        "parking-jam-level-1-selection",
      );
      ({ result } = renderHook(() => useParkingJamPlay("1", given)));
    });

    test("渡した問題でプレイを開始すること", () => {
      const { problemIdentity, board } = result.current;

      expect(problemIdentity).toEqual(given.identity);
      expect(board).toEqual(given.problem.board);
    });

    test("新しい問題は開始時のレベルの問題集から選ぶこと", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity } = result.current;

      expect(problemIdentity).toEqual(
        selectParkingJamProblemForDifficulty(
          "1",
          "parking-jam-level-1-selection",
        ).identity,
      );
    });
  });

  describe("問題集から選んだ問題の場合", () => {
    const problemId = createProblemId(pooled.identity);
    const { solution } = solvabilityAnalysis;
    const firstMove = solution[0]!;
    const lastMove = solution.at(-1)!;

    function moveInOrder(
      moves: readonly ParkingJamMove[],
      startedAt: number,
    ): ParkingJamSession {
      return moves.reduce(
        (session, move) =>
          attemptParkingJamSessionMove(session, move, startedAt).session,
        createParkingJamSession(pooled.problem, startedAt),
      );
    }
    function renderRestoredPlay(
      session: ParkingJamSession,
      operation: ParkingJamOperation | null = null,
    ): {
      current: HookResult;
    } {
      savePlayState("parking-jam", problemId, {
        session,
        problemIdentity: pooled.identity,
        speedReference: getSpeedReference(pooled.problem.board),
        selectedVehicleId: null,
        operation,
        progress: "playing",
      });
      return renderHook(() =>
        useParkingJamPlay(pooledDifficulty, pooled, undefined, problemId),
      ).result;
    }

    describe("初期盤面の場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        ({ result } = renderHook(() =>
          useParkingJamPlay(pooledDifficulty, pooled),
        ));
      });

      test("盤面を戻せないこと", () => {
        const { canRestart } = result.current;

        expect(canRestart).toBe(false);
      });

      test("車を出庫すると盤面を戻せるようになること", () => {
        act(() =>
          result.current.attemptMove(firstMove.vehicleId, firstMove.direction),
        );
        const { canRestart } = result.current;

        expect(canRestart).toBe(true);
      });
    });

    describe("車を1台出庫した盤面の場合", () => {
      const firstExited: ParkingJamOperation = {
        id: 0,
        type: "exited",
        ...firstMove,
      };
      const secondMove = solution[1]!;
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(
          moveInOrder([firstMove], Date.now()),
          firstExited,
        );
      });

      test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
        act(() =>
          result.current.attemptMove(
            secondMove.vehicleId,
            secondMove.direction,
          ),
        );
        const { operation } = result.current;

        expect(operation).toMatchObject({ type: "exited" });
        expect(operation?.id).not.toBe(firstExited.id);
      });

      test("待ったで初期盤面へ戻ると盤面を戻せなくなること", () => {
        act(() => result.current.undo());
        const { canRestart } = result.current;

        expect(canRestart).toBe(false);
      });
    });

    describe("出庫して待ったで戻した盤面の場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(
          undoParkingJamSession(moveInOrder([firstMove], Date.now())),
        );
      });

      test("クリア前のリセットで同じ問題を計数なしの新しいプレイとして始めること", () => {
        act(() => result.current.replay());
        const { problemIdentity, undoCount, moveAttemptCount } = result.current;

        expect(problemIdentity).toEqual(pooled.identity);
        expect(undoCount).toBe(0);
        expect(moveAttemptCount).toBe(0);
      });
    });

    describe("最後の1台だけが残った盤面の場合", () => {
      let result: { current: HookResult };

      beforeEach(() => {
        result = renderRestoredPlay(
          moveInOrder(solution.slice(0, -1), Date.now()),
        );
      });

      test("車と方向を直接指定する操作で最後の1台を出庫するとクリアして、評価を返すこと", () => {
        act(() =>
          result.current.attemptMove(lastMove.vehicleId, lastMove.direction),
        );
        const {
          status,
          progress,
          state,
          successfulMoveCount,
          failedMoveCount,
          result: playResult,
        } = result.current;

        expect(status).toBe("cleared");
        expect(progress).toBe("clearing");
        expect(state.remainingVehicleIds).toEqual([]);
        expect(successfulMoveCount).toBe(solution.length);
        expect(failedMoveCount).toBe(0);
        expect(playResult).not.toBeNull();
      });
    });
  });

  describe("1手で出庫できる問題を渡して始めた場合", () => {
    // 横向きの車 a が1台だけあり、右の出口へ1手で出庫できる。
    const oneMoveProblem: ParkingJamIdentifiedProblem = {
      identity: pooled.identity,
      problem: {
        ...pooled.problem,
        board: {
          width: 5,
          height: 5,
          vehicles: [
            {
              id: "a",
              row: 1,
              column: 0,
              orientation: "horizontal",
              length: 2,
            },
          ],
          fixedAreas: [],
          roadOpenings: [{ side: "right", startOffset: 1, length: 1 }],
        },
      },
    };
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useParkingJamPlay(pooledDifficulty, oneMoveProblem),
      ));
    });

    test("出庫してクリアすると、始めたときの盤面から求めた速さの基準で評価を返すこと", () => {
      act(() => result.current.attemptMove("a", "right"));
      const { status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(playResult?.speedReference).toEqual(
        getSpeedReference(oneMoveProblem.problem.board),
      );
    });
  });
});

describe("getSpeedReference", () => {
  const { features } = difficultyAnalysis;

  test("採点の基準時間に使う、車の数と初期に塞がれた車の数を求めること", () => {
    const speedReference = getSpeedReference(pooled.problem.board);

    expect(speedReference).toEqual({
      vehicleCount: features.vehicleCount,
      initialBlockedVehicleCount:
        features.vehicleCount - features.initialLegalVehicleCount,
    });
  });
});
