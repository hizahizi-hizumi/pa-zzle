import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import {
  _private,
  type SlidePuzzleOperation,
  useSlidePuzzlePlay,
} from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import type { SlidePuzzlePooledProblem } from "@/games/slide-puzzle/problem/problem-pool";
import {
  createSlidePuzzleSession,
  type SlidePuzzleSession,
  slideSlidePuzzleSessionTile,
} from "@/games/slide-puzzle/session/session";

// 最下段だけが 1 マスずつずれた盤面。右下のタイルをタップすると 3 枚まとめて滑って完成する。
vi.mock("@/games/slide-puzzle/problem-selection", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/games/slide-puzzle/problem-selection")
  >()),
  selectSlidePuzzleProblemForDifficulty: (
    _difficulty: string,
    seed: string,
  ) => ({
    problem: {
      initialBoard: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14, 15],
    },
    identity: {
      generatorVersion: "1",
      seed,
      conditions: { size: 4, scrambleLength: 3 },
    },
    optimalMoveCount: 3,
  }),
}));

const initialBoard = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 14, 15];
const solvedBoard = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
const initialProblem: SlidePuzzlePooledProblem = {
  problem: { initialBoard },
  identity: {
    generatorVersion: "1",
    seed: "use-slide-puzzle-play",
    conditions: { size: 4, scrambleLength: 3 },
  },
  optimalMoveCount: 3,
};
const problemId = createProblemId(initialProblem.identity);
const startedAt = 1_000;
const initialSession = createSlidePuzzleSession(
  initialProblem.problem,
  startedAt,
);

type HookResult = { current: ReturnType<typeof useSlidePuzzlePlay> };

const { createPlayState } = _private;

function renderRestoredPlay(
  session: SlidePuzzleSession,
  operation: SlidePuzzleOperation | null = null,
): HookResult {
  savePlayState("slide-puzzle", problemId, {
    ...createPlayState(initialProblem, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useSlidePuzzlePlay("1", initialProblem, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
});

describe("useSlidePuzzlePlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;
    let initialSeed: string;

    beforeEach(() => {
      ({ result } = renderHook(() => useSlidePuzzlePlay("1")));
      initialSeed = result.current.problemIdentity.seed;
    });

    test("空白と同じ行のタイルをタップすると間のタイルごと滑らせること", () => {
      act(() => result.current.slideTile(14));
      const { board, moveCount, operation } = result.current;

      expect(board).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15,
      ]);
      expect(moveCount).toBe(2);
      expect(operation).toMatchObject({
        type: "slid",
        slide: { direction: "left", movedTileIndices: [13, 14] },
        boardBefore: initialBoard,
        isClearingMove: false,
      });
    });

    test("成立しないタップでは盤面と手数を変えず不成立を通知すること", () => {
      act(() => result.current.slideTile(1));
      const { board, moveCount, operation } = result.current;

      expect(board).toEqual(initialBoard);
      expect(moveCount).toBe(0);
      expect(operation).toMatchObject({
        type: "invalid",
        tileIndex: 1,
      });
    });

    test("矢印キーの方向へ空白の隣のタイルを 1 枚滑らせること", () => {
      act(() => result.current.slideInDirection("left"));
      const { board, moveCount } = result.current;

      expect(board).toEqual([
        1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0, 14, 15,
      ]);
      expect(moveCount).toBe(1);
    });

    test("タイルが無い方向の矢印キーでは何もしないこと", () => {
      act(() => result.current.slideInDirection("right"));
      const { board, operation } = result.current;

      expect(board).toEqual(initialBoard);
      expect(operation).toBeNull();
    });

    test("完成する手で完成演出へ進み、問題の盤面の大きさと最短手数で結果を作ること", () => {
      act(() => result.current.slideTile(15));
      const {
        board,
        status,
        progress: currentProgress,
        operation,
        result: playResult,
      } = result.current;

      expect(board).toEqual(solvedBoard);
      expect(status).toBe("cleared");
      expect(currentProgress).toBe("clearing");
      expect(operation).toMatchObject({ isClearingMove: true });
      expect(playResult).toMatchObject({
        moveCount: 3,
        boardSize: 4,
        optimalMoveCount: 3,
        moveDelta: 0,
      });
    });

    test("別の問題では新しい seed の問題を始めること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity, moveCount } = result.current;

      expect(problemIdentity.seed).not.toBe(initialSeed);
      expect(moveCount).toBe(0);
    });
  });

  describe("問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useSlidePuzzlePlay("4", initialProblem)));
    });

    test("渡した問題の初期盤面と最短手数で始めること", () => {
      const { board, problemIdentity, optimalMoveCount } = result.current;

      expect(board).toEqual(initialBoard);
      expect(problemIdentity).toEqual(initialProblem.identity);
      expect(optimalMoveCount).toBe(initialProblem.optimalMoveCount);
    });

    describe("完成する手で完成演出へ進んだ場合", () => {
      beforeEach(() => {
        act(() => result.current.slideTile(15));
      });

      test("完成演出を終えると、操作の知らせを消すこと", () => {
        act(() => result.current.completeClearAnimation());
        const { operation } = result.current;

        expect(operation).toBeNull();
      });
    });
  });

  describe("タイルを動かした盤面の場合", () => {
    const movedSession = slideSlidePuzzleSessionTile(initialSession, 13, 2_000);
    // 空白と同じ行にも同じ列にも無いタイル。
    const unmovableTileIndex = 0;
    const invalidTap: SlidePuzzleOperation = {
      id: 0,
      type: "invalid",
      tileIndex: unmovableTileIndex,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(movedSession, invalidTap);
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.slideTile(unmovableTileIndex));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "invalid" });
      expect(operation?.id).not.toBe(invalidTap.id);
    });

    test("盤面を戻すと初期盤面へ戻り総手数を残すこと", () => {
      act(() => result.current.restart());
      const { board, moveCount, restartCount } = result.current;

      expect(board).toEqual(initialBoard);
      expect(moveCount).toBe(1);
      expect(restartCount).toBe(1);
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    const clearedSession = slideSlidePuzzleSessionTile(
      initialSession,
      15,
      2_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
    });

    test("盤面へのタップを受け付けないこと", () => {
      act(() => result.current.slideTile(14));
      const { board, moveCount } = result.current;

      expect(board).toEqual(solvedBoard);
      expect(moveCount).toBe(3);
    });

    test("同じ問題を新しいプレイとして始め直せること", () => {
      act(() => result.current.replay());
      const {
        board,
        status,
        progress: currentProgress,
        moveCount,
      } = result.current;

      expect(board).toEqual(initialBoard);
      expect(status).toBe("playing");
      expect(currentProgress).toBe("playing");
      expect(moveCount).toBe(0);
    });
  });
});
