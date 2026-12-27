import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import {
  _private,
  createHitofudePuzzleResult,
  type HitofudePuzzleBlockedMove,
  type HitofudePuzzlePathNotice,
  useHitofudePuzzlePlay,
} from "@/games/hitofude-puzzle/play/use-hitofude-puzzle-play";
import { generateHitofudePuzzleProblem } from "@/games/hitofude-puzzle/problem/generator";
import { selectHitofudePuzzleProblemForDifficulty } from "@/games/hitofude-puzzle/problem-selection";
import {
  findHitofudePuzzleDirection,
  getHitofudePuzzleNeighborCell,
  hitofudePuzzleDirections,
} from "@/games/hitofude-puzzle/puzzle/board";
import {
  createHitofudePuzzleSession,
  extendHitofudePuzzleSessionPath,
  type HitofudePuzzleSession,
} from "@/games/hitofude-puzzle/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useHitofudePuzzlePlay> };

const { createPlayState } = _private;

const difficulty = "1";
const initialSeed = "use-hitofude-puzzle-play-a";
const otherSeed = "use-hitofude-puzzle-play-b";
const initial = selectHitofudePuzzleProblemForDifficulty(
  difficulty,
  initialSeed,
);
const other = selectHitofudePuzzleProblemForDifficulty(difficulty, otherSeed);
const { solution } = generateHitofudePuzzleProblem(initial.identity);
const problemId = createProblemId(initial.identity);

function extendPath(
  cells: readonly number[],
  startedAt: number,
): HitofudePuzzleSession {
  return cells.reduce(
    (session, cell) =>
      extendHitofudePuzzleSessionPath(session, cell, startedAt).session,
    createHitofudePuzzleSession(initial.problem, startedAt),
  );
}
function renderRestoredPlay(
  session: HitofudePuzzleSession,
  blockedMove: HitofudePuzzleBlockedMove | null = null,
  pathNotice: HitofudePuzzlePathNotice | null = null,
): HookResult {
  savePlayState("hitofude-puzzle", problemId, {
    ...createPlayState(initial, session.startedAt),
    session,
    blockedMove,
    pathNotice,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() =>
    useHitofudePuzzlePlay(difficulty, initial, undefined, problemId),
  ).result;
}

function tap(result: HookResult, cell: number): void {
  act(() => {
    result.current.beginStroke(cell);
    result.current.endStroke();
  });
}

function drag(
  result: HookResult,
  [pressed, ...cells]: readonly number[],
): void {
  act(() => {
    result.current.beginStroke(pressed!);
    let from = pressed!;
    for (const to of cells) {
      result.current.traceStroke({ from, to, horizontalFirst: true });
      from = to;
    }
    result.current.endStroke();
  });
}

function findCellAwayFromStart(): number {
  const { size, start, holes } = initial.problem;
  const startRow = Math.floor(start / size);
  const startColumn = start % size;
  return Array.from({ length: size * size }, (_, cell) => cell).find(
    (cell) =>
      !holes.includes(cell) &&
      Math.abs(Math.floor(cell / size) - startRow) +
        Math.abs((cell % size) - startColumn) >=
        2,
  )!;
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useHitofudePuzzlePlay", () => {
  describe("seed で問題を選んで始めた場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(initialSeed)
        .mockReturnValueOnce(otherSeed);
      ({ result } = renderHook(() => useHitofudePuzzlePlay(difficulty)));
    });

    test("seed で選んだ問題の、道が始点だけの盤面でプレイを始めること", () => {
      const { board, path, progress, problemIdentity } = result.current;

      expect(board).toEqual(initial.problem);
      expect(path).toEqual([initial.problem.start]);
      expect(progress).toBe("playing");
      expect(problemIdentity).toEqual(initial.identity);
    });

    test("評価を返さないこと", () => {
      const playResult = result.current.result;

      expect(playResult).toBeNull();
    });

    test("別の問題を始めると、今の問題を避けて選んだ問題で始めること", () => {
      act(() => result.current.startNewProblem());
      const { problemIdentity, board } = result.current;

      expect(createProblemId(problemIdentity)).not.toBe(problemId);
      expect(board).toEqual(other.problem);
    });
  });

  describe("道が始点だけの盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useHitofudePuzzlePlay(difficulty, initial),
      ));
    });

    test("先端に隣り合うマスを押すと道を延ばすこと", () => {
      tap(result, solution[1]!);
      const { path, canUndo, canRestart, isDeadEnd } = result.current;

      expect(path).toEqual(solution.slice(0, 2));
      expect(canUndo).toBe(true);
      expect(canRestart).toBe(true);
      expect(isDeadEnd).toBe(false);
    });

    test("1回のなぞりで通ったマスへ順に道を延ばすこと", () => {
      drag(result, solution.slice(0, 5));
      const { path } = result.current;

      expect(path).toEqual(solution.slice(0, 5));
    });

    describe("先端から離れたマスの場合", () => {
      const cell = findCellAwayFromStart();

      test("押すと道を変えず、阻まれた操作として押したマスを向き無しで残すこと", () => {
        tap(result, cell);
        const { path, blockedMove } = result.current;

        expect(path).toEqual([initial.problem.start]);
        expect(blockedMove).toMatchObject({ direction: null, cell });
      });
    });

    describe("始点から通れない向きの場合", () => {
      const { size, start } = initial.problem;
      const direction = hitofudePuzzleDirections.find((candidate) => {
        const neighbor = getHitofudePuzzleNeighborCell(size, start, candidate);
        return neighbor === null || initial.problem.holes.includes(neighbor);
      })!;
      const neighbor = getHitofudePuzzleNeighborCell(size, start, direction);

      test("矢印キーで進もうとすると、阻まれた操作として、進もうとした向きと隣のマスを残すこと", () => {
        act(() => result.current.moveHeadToward(direction));
        const { blockedMove } = result.current;

        expect(blockedMove).toMatchObject({ direction, cell: neighbor });
      });

      test("矢印キーで進もうとすると、読み上げで知らせる変化として、阻まれたマスと理由を残すこと", () => {
        act(() => result.current.moveHeadToward(direction));
        const { pathNotice } = result.current;

        expect(pathNotice).toMatchObject({
          change: "blocked",
          cell: neighbor,
          reason: neighbor === null ? "outside-board" : "hole",
        });
      });
    });
  });

  describe("阻まれた操作を残している場合", () => {
    const cell = findCellAwayFromStart();
    const blockedMove: HitofudePuzzleBlockedMove = {
      id: 0,
      direction: null,
      cell,
    };
    const cases = [
      ["待った", "undo"],
      ["盤面を戻す", "restart"],
      ["リセット", "replay"],
    ] as const;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        extendPath(solution.slice(1, 2), Date.now()),
        blockedMove,
      );
    });

    test.each(cases)("%sで阻まれた操作を消すこと", (_, operation) => {
      act(() => result.current[operation]());
      const { blockedMove } = result.current;

      expect(blockedMove).toBeNull();
    });
  });

  describe("始点から2マス延ばした盤面の場合", () => {
    const extendedNotice: HitofudePuzzlePathNotice = {
      id: 0,
      change: "extended",
      head: solution[2]!,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        extendPath(solution.slice(1, 3), Date.now()),
        null,
        extendedNotice,
      );
    });

    test("開き直して最初の操作の知らせに、開き直す前の知らせと別の番号を付けること", () => {
      tap(result, solution[3]!);
      const { pathNotice } = result.current;

      expect(pathNotice).toMatchObject({ change: "extended" });
      expect(pathNotice?.id).not.toBe(extendedNotice.id);
    });

    test("道を延ばすと、延びたことを残すこと", () => {
      tap(result, solution[3]!);
      const { pathNotice } = result.current;

      expect(pathNotice).toMatchObject({
        change: "extended",
        head: solution[3],
      });
    });
  });

  describe("始点から3マス延ばした盤面の場合", () => {
    const direction = findHitofudePuzzleDirection(
      initial.problem.size,
      solution[3]!,
      solution[2]!,
    )!;
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(extendPath(solution.slice(1, 4), Date.now()));
    });

    test("来た向きへ先端を動かすと道を1マス縮め、縮んだことを残すこと", () => {
      act(() => result.current.moveHeadToward(direction));
      const { path, pathNotice } = result.current;

      expect(path).toEqual(solution.slice(0, 3));
      expect(pathNotice).toMatchObject({
        change: "shortened",
        head: solution[2],
      });
    });

    test("道の途中のマスを押すとそこまで巻き戻すこと", () => {
      tap(result, solution[1]!);
      const { path } = result.current;

      expect(path).toEqual(solution.slice(0, 2));
    });

    test("待ったで直前の1操作を取り消して待ったを数え、戻した後の先端と道のマス数の増減を残すこと", () => {
      act(() => result.current.undo());
      const { path, undoCount, pathNotice } = result.current;

      expect(path).toEqual(solution.slice(0, 3));
      expect(undoCount).toBe(1);
      expect(pathNotice).toMatchObject({
        change: "undone",
        head: solution[2],
        lengthChange: -1,
      });
    });

    test("盤面を戻すと道を始点だけにして待ったできなくなること", () => {
      act(() => result.current.restart());
      const { path, canUndo, canRestart } = result.current;

      expect(path).toEqual([initial.problem.start]);
      expect(canUndo).toBe(false);
      expect(canRestart).toBe(false);
    });
  });

  describe("最後の1マスを残して道を引いた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        extendPath(solution.slice(1, -1), Date.now()),
      );
    });

    test("最後のマスを押すとクリアして完成演出へ進むこと", () => {
      tap(result, solution.at(-1)!);
      const { status, progress, completedAt } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(completedAt).not.toBeNull();
    });

    test("最後のマスを押すと、プレイの事実と問題の作業の量から評価を返すこと", () => {
      tap(result, solution.at(-1)!);
      const { startedAt, completedAt, result: playResult } = result.current;

      expect(playResult).toEqual(
        createHitofudePuzzleResult(
          {
            elapsedMs: completedAt! - startedAt,
            backtrackCount: 0,
            retractedCellCount: 0,
            undoCount: 0,
            restartCount: 0,
            inputCount: solution.length - 1,
          },
          initial.workload,
        ),
      );
    });
  });

  describe("全有効マスを通った盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(extendPath(solution.slice(1), Date.now()));
    });

    test("リセットで同じ問題を新しいプレイとして始めること", () => {
      act(() => result.current.replay());
      const { progress, path, problemIdentity } = result.current;

      expect(progress).toBe("playing");
      expect(path).toEqual([initial.problem.start]);
      expect(problemIdentity).toEqual(initial.identity);
    });
  });

  describe("最初の問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useHitofudePuzzlePlay(difficulty, other)));
    });

    test("渡した問題で始めること", () => {
      const { board, problemIdentity } = result.current;

      expect(board).toEqual(other.problem);
      expect(problemIdentity).toEqual(other.identity);
    });
  });
});
