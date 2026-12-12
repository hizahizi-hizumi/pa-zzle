import { act, cleanup, renderHook } from "@testing-library/react";

import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";
import {
  _private,
  type ReflectionOperation,
  useReflectionPlay,
} from "@/games/reflection/play/use-reflection-play";
import { selectReflectionProblemForDifficulty } from "@/games/reflection/problem-selection";
import type { ReflectionPiece } from "@/games/reflection/puzzle/board";
import {
  calculateReflectionPlayScore,
  calculateReflectionSpeedScoreRule,
} from "@/games/reflection/score";
import {
  clearReflectionSessionSelection,
  createReflectionSession,
  type ReflectionSession,
  tapReflectionSessionCell,
  tapReflectionSessionStock,
} from "@/games/reflection/session/session";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useReflectionPlay> };

const { createPlayState } = _private;

const difficulty = "3";
const seed = "use-reflection-play-a";
const pooled = selectReflectionProblemForDifficulty(difficulty, seed);
const problemId = createProblemId(pooled.identity);
const solutionCells = pooled.problem.solution.cells;
const placedCellIndex = solutionCells.findIndex((cell) => cell !== null);
const placedPiece = solutionCells[placedCellIndex]!;
const emptyCellIndex = solutionCells.indexOf(null);
const placedOperation: ReflectionOperation = { id: 0, type: "piece-placed" };

/** ストックで `piece` を選んだ session にする。既に選んでいれば、押し直して選択を解かない。 */
function selectStock(
  session: ReflectionSession,
  piece: ReflectionPiece,
  startedAt: number,
): ReflectionSession {
  return session.selection?.type === "stock" &&
    session.selection.piece === piece
    ? session
    : tapReflectionSessionStock(session, piece, startedAt);
}

function placePieces(
  placements: readonly (readonly [number, ReflectionPiece])[],
  startedAt: number,
): ReflectionSession {
  return placements.reduce(
    (session, [cellIndex, piece]) =>
      tapReflectionSessionCell(
        selectStock(session, piece, startedAt),
        cellIndex,
        startedAt,
      ),
    createReflectionSession(pooled.problem, startedAt),
  );
}
function renderRestoredPlay(
  session: ReflectionSession,
  operation: ReflectionOperation | null = null,
): HookResult {
  savePlayState("reflection", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useReflectionPlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useReflectionPlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValueOnce(seed);
      ({ result } = renderHook(() => useReflectionPlay(difficulty)));
    });

    test("問題集から選んだ問題と問題集の中の位置を返すこと", () => {
      const {
        problemIdentity,
        poolReference,
        result: playResult,
      } = result.current;

      expect(problemIdentity).toEqual(pooled.identity);
      expect(poolReference).toEqual(pooled.poolReference);
      expect(playResult).toBeNull();
    });
  });

  describe("ストックのピースを選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        tapReflectionSessionStock(
          createReflectionSession(pooled.problem, Date.now()),
          placedPiece,
          Date.now(),
        ),
      );
    });

    test("マスを押してピースを置くと、置いたことを操作の知らせとして返すこと", () => {
      act(() => result.current.selectCell(placedCellIndex));
      const { operation } = result.current;

      expect(operation?.type).toBe("piece-placed");
    });

    describe("マスを押してピースを置いた場合", () => {
      let firstId: number | undefined;

      beforeEach(() => {
        act(() => result.current.selectCell(placedCellIndex));
        firstId = result.current.operation?.id;
      });

      test("続けて別のマスへ置くと、前の知らせと別の id で知らせること", () => {
        act(() => result.current.selectCell(emptyCellIndex));
        const { operation } = result.current;

        expect(operation).toMatchObject({ type: "piece-placed" });
        expect(operation?.id).not.toBe(firstId);
      });
    });
  });

  describe("ピースを置いて、ストックの選択が残る盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        placePieces([[placedCellIndex, placedPiece]], Date.now()),
        placedOperation,
      );
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      act(() => result.current.selectCell(emptyCellIndex));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "piece-placed" });
      expect(operation?.id).not.toBe(placedOperation.id);
    });

    test("選択を解くと操作の知らせを消すこと", () => {
      act(() => result.current.clearSelection());
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("手持ちへ戻すと操作の知らせを消すこと", () => {
      act(() => result.current.removePiece(placedCellIndex));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("外周ヒントを押して光路を表示すると操作の知らせを消すこと", () => {
      act(() => result.current.selectClue({ side: "top", index: 0 }));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });

    test("盤面を戻すと操作の知らせを消すこと", () => {
      act(() => result.current.restart());
      const { operation } = result.current;

      expect(operation).toBeNull();
    });
  });

  describe("ピースを置いて選択を解いた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        clearReflectionSessionSelection(
          placePieces([[placedCellIndex, placedPiece]], Date.now()),
        ),
        placedOperation,
      );
    });

    test("盤面のピースを選ぶと操作の知らせを消すこと", () => {
      act(() => result.current.selectCell(placedCellIndex));
      const { operation } = result.current;

      expect(operation).toBeNull();
    });
  });

  describe("盤面のピースを選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const placed = clearReflectionSessionSelection(
        placePieces([[placedCellIndex, placedPiece]], Date.now()),
      );
      result = renderRestoredPlay(
        tapReflectionSessionCell(placed, placedCellIndex, placed.startedAt),
      );
    });

    test("別のマスへ移すと置いたことを知らせること", () => {
      act(() => result.current.selectCell(emptyCellIndex));
      const { operation } = result.current;

      expect(operation?.type).toBe("piece-placed");
    });
  });

  describe("最後の1つを残して解のピースを置いた盤面の場合", () => {
    const placements = solutionCells.flatMap((piece, cellIndex) =>
      piece === null ? [] : [[cellIndex, piece] as const],
    );
    const [lastCellIndex, lastPiece] = placements.at(-1)!;
    let result: HookResult;

    beforeEach(() => {
      const startedAt = Date.now();
      const placed = placePieces(placements.slice(0, -1), startedAt);
      result = renderRestoredPlay(selectStock(placed, lastPiece, startedAt));
    });

    test("最後のピースを置くと、プレイの事実と作業の量から評価を返すこと", () => {
      act(() => result.current.selectCell(lastCellIndex));
      const playResult = result.current.result;

      expect(playResult).toMatchObject({
        relocationCount: 0,
        restartCount: 0,
        workload: pooled.workload,
        speedRule: calculateReflectionSpeedScoreRule(pooled.workload),
        score:
          playResult &&
          calculateReflectionPlayScore({
            elapsedMs: playResult.elapsedMs,
            workload: pooled.workload,
          }),
      });
    });

    test("最後のピースを置くと、記録に使う開始と完了の時刻を返すこと", () => {
      act(() => result.current.selectCell(lastCellIndex));
      const { startedAt, completedAt, result: playResult } = result.current;

      expect(completedAt).not.toBeNull();
      expect((completedAt ?? 0) - startedAt).toBe(playResult?.elapsedMs);
    });
  });
});
