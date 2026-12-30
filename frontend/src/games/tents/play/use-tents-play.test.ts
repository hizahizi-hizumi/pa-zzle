import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import {
  _private,
  type TentsOperation,
  useTentsPlay,
} from "@/games/tents/play/use-tents-play";
import { TENTS_GENERATOR_VERSION } from "@/games/tents/problem/problem";
import type { TentsPooledProblem } from "@/games/tents/problem/problem-pool";
import { selectTentsProblemForDifficulty } from "@/games/tents/problem-selection";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";
import { calculateTentsSpeedScoreRule } from "@/games/tents/score";
import {
  createTentsSession,
  placeTentsSessionCell,
  pressTentsSessionCell,
  type TentsSession,
} from "@/games/tents/session/session";

type HookResult = { current: ReturnType<typeof useTentsPlay> };

const { createPlayState } = _private;

const difficulty = "1";
const startedAt = 1_000;

const layout = parseTentsSolvedLayout([
  "ATAT...",
  "T....AT",
  "A..T...",
  "...A..T",
  "AT....A",
  ".......",
  ".AT..TA",
]);
const initial: TentsPooledProblem = {
  problem: { board: layout.board },
  identity: {
    generatorVersion: TENTS_GENERATOR_VERSION,
    seed: "10000000",
    conditions: { size: 7, treeCount: 9, treePlacement: "random" },
  },
  workload: {
    treeCount: 9,
    basicRoundCount: 5,
    stallCount: 1,
    combiningStallCount: 0,
  },
};
const solvingCells = layout.solution.flatMap((placement, cellIndex) =>
  placement === "tent" ? [cellIndex] : [],
);
const lastSolvingCell = solvingCells.at(-1) ?? 0;
const treeCell = 1;
const groundCell = 4;
const otherGroundCell = 6;

/** 答えのテントを最後の1つだけ残して張った盤面。 */
const lastTentSession = solvingCells
  .slice(0, -1)
  .reduce(
    (session, cellIndex, order) =>
      placeTentsSessionCell(session, cellIndex, "tent", 2_000 + order),
    createTentsSession(initial.problem, startedAt),
  );

function renderRestoredPlay(
  pooled: TentsPooledProblem,
  session: TentsSession,
  operation: TentsOperation | null = null,
): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("tents", problemId, {
    ...createPlayState(pooled, session.startedAt),
    session,
    operation,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useTentsPlay(difficulty, pooled, problemId)).result;
}

function isEmpty({ board }: ReturnType<typeof useTentsPlay>): boolean {
  return board.cells.every(({ placement }) => placement === null);
}

afterEach(() => {
  cleanup();
});

describe("useTentsPlay", () => {
  describe("問題集の問題を渡した場合", () => {
    const selected = selectTentsProblemForDifficulty(
      difficulty,
      "use-tents-play",
    );
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() =>
        useTentsPlay(difficulty, selected, createProblemId(selected.identity)),
      ));
    });

    test("渡した問題の、何も置いていない盤面でプレイを始めること", () => {
      const play = result.current;

      expect(isEmpty(play)).toBe(true);
      expect(play.progress).toBe("playing");
      expect(play.problemIdentity).toEqual(selected.identity);
      expect(play.operation).toBeNull();
    });
  });

  describe("何も置いていない盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        createTentsSession(initial.problem, startedAt),
      );
    });

    test("空き地を押すと、テントを張ったことを知らせること", () => {
      act(() => result.current.pressCell(groundCell, "primary"));
      const { operation, board } = result.current;

      expect(operation).toMatchObject({
        type: "tent-pitched",
        cellIndices: [groundCell],
      });
      expect(board.cells[groundCell]?.placement).toBe("tent");
    });

    test("空き地へ直接張らない印を付けられること", () => {
      act(() => result.current.placeCell(groundCell, "grass"));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "grass-grown",
        cellIndices: [groundCell],
      });
    });

    test("木を押しても盤面を変えず、知らせもしないこと", () => {
      act(() => result.current.pressCell(treeCell, "primary"));
      const { operation, canUndo } = result.current;

      expect(operation).toBeNull();
      expect(canUndo).toBe(false);
    });
  });

  describe("1行目を右へなぞっている場合", () => {
    /** 1行目は ATAT... で、木は 1 と 3。 */
    const grownRow = ["grass", null, "grass", null, "grass", null, null];
    const emptyRow = Array(7).fill(null);
    let result: HookResult;

    function listTopRow() {
      return result.current.board.cells
        .slice(0, 7)
        .map(({ placement }) => placement);
    }

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        createTentsSession(initial.problem, startedAt),
      );
      act(() => result.current.sweepGrass([0, 1, 2]));
    });

    test("さらに先へなぞると、木を通り抜けて空き地だけを張らない印にし、新しく付いたマスを知らせること", () => {
      act(() => result.current.sweepGrass([0, 1, 2, 3, 4]));
      const { operation } = result.current;

      expect(listTopRow()).toEqual(grownRow);
      expect(operation).toMatchObject({
        type: "grass-grown",
        cellIndices: [4],
      });
    });

    test("指を戻すと、戻った分の張らない印を消して知らせること", () => {
      act(() => result.current.sweepGrass([0, 1]));
      const { operation } = result.current;

      expect(listTopRow()).toEqual(["grass", ...emptyRow.slice(1)]);
      expect(operation).toMatchObject({
        type: "emptied",
        cellIndices: [2],
      });
    });

    test("離した後、待った1回で全部戻ること", () => {
      act(() => result.current.endSweep());
      act(() => result.current.undo());
      const { canUndo } = result.current;

      expect(listTopRow()).toEqual(emptyRow);
      expect(canUndo).toBe(false);
    });

    test("離した後の次のなぞりで、前の張らない印を残すこと", () => {
      act(() => result.current.endSweep());
      act(() => result.current.sweepGrass([6]));

      expect(listTopRow()).toEqual([
        "grass",
        null,
        "grass",
        null,
        null,
        null,
        "grass",
      ]);
    });

    test("取り消すと、なぞる前の盤面へ待ったを数えずに戻すこと", () => {
      act(() => result.current.cancelSweep());
      const { session, canUndo } = result.current;

      expect(listTopRow()).toEqual(emptyRow);
      expect(session.undoCount).toBe(0);
      expect(canUndo).toBe(false);
    });
  });

  describe("なぞりの途中で開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const problemId = createProblemId(initial.identity);
      const beforeReopening = renderRestoredPlay(
        initial,
        createTentsSession(initial.problem, startedAt),
      );
      act(() => beforeReopening.current.sweepGrass([0]));
      cleanup();
      result = renderHook(() =>
        useTentsPlay(difficulty, initial, problemId),
      ).result;
    });

    test("次のなぞりで、開き直す前に付いた張らない印を残すこと", () => {
      act(() => result.current.sweepGrass([6]));
      const { cells } = result.current.board;

      expect([cells[0]?.placement, cells[6]?.placement]).toEqual([
        "grass",
        "grass",
      ]);
    });
  });

  describe("テントを1つ張った盤面を開き直した場合", () => {
    const pitchedSession = pressTentsSessionCell(
      createTentsSession(initial.problem, startedAt),
      groundCell,
      "primary",
      2_000,
    );
    const pitched: TentsOperation = {
      id: 0,
      type: "tent-pitched",
      cellIndices: [groundCell],
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, pitchedSession, pitched);
    });

    test("同じマスを押すと、空き地に戻ったことを、開き直す前の知らせと別の id で知らせること", () => {
      act(() => result.current.pressCell(groundCell, "primary"));
      const { operation } = result.current;

      expect(operation).toMatchObject({ type: "emptied" });
      expect(operation?.id).not.toBe(pitched.id);
    });

    test("待ったで張ったテントを取り消し、知らせを消すこと", () => {
      act(() => result.current.undo());
      const { board, session, operation } = result.current;

      expect(board.cells[groundCell]?.placement).toBeNull();
      expect(session.undoCount).toBe(1);
      expect(operation).toBeNull();
    });
  });

  describe("張らない印を付ける切り替えをオンにした場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        pressTentsSessionCell(
          createTentsSession(initial.problem, startedAt),
          groundCell,
          "primary",
          2_000,
        ),
      );
      act(() => result.current.toggleGrassInput());
    });

    test("空き地を押すと、張らない印を付けたことを知らせること", () => {
      act(() => result.current.pressCell(otherGroundCell, "primary"));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "grass-grown",
        cellIndices: [otherGroundCell],
      });
    });

    test("もう一度切り替えると、オフに戻すこと", () => {
      act(() => result.current.toggleGrassInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("tent");
    });

    test("待ったではオンのままにすること", () => {
      act(() => result.current.undo());
      const { inputMode } = result.current;

      expect(inputMode).toBe("grass");
    });

    test.each(["restart", "replay"] as const)(
      "%s でオフに戻すこと",
      (operation) => {
        act(() => result.current[operation]());
        const { inputMode } = result.current;

        expect(inputMode).toBe("tent");
      },
    );

    test("開き直しても、オンのまま続けること", () => {
      const { result: reopened } = renderHook(() =>
        useTentsPlay(difficulty, initial, createProblemId(initial.identity)),
      );
      const { inputMode } = reopened.current;

      expect(inputMode).toBe("grass");
    });
  });

  describe("なぞりの途中で張らない印を付ける切り替えを押した場合", () => {
    let result: HookResult;

    function listMarkedCells() {
      return result.current.board.cells.flatMap(({ placement }, cellIndex) =>
        placement === "grass" ? [cellIndex] : [],
      );
    }

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        createTentsSession(initial.problem, startedAt),
      );
      act(() => result.current.sweepGrass([0, 1, 2]));
    });

    test("なぞりで付けた印を残すこと", () => {
      const before = listMarkedCells();
      act(() => result.current.toggleGrassInput());
      const after = listMarkedCells();

      expect(before).not.toEqual([]);
      expect(after).toEqual(before);
    });
  });

  describe("張らない印を付ける切り替えを持たない保存を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const problemId = createProblemId(initial.identity);
      const { inputMode: _inputMode, ...saved } = createPlayState(
        initial,
        startedAt,
      );
      savePlayState("tents", problemId, { ...saved, session: lastTentSession });
      ({ result } = renderHook(() =>
        useTentsPlay(difficulty, initial, problemId),
      ));
    });

    test("盤面を捨てずに、オフから続けること", () => {
      const { session, inputMode } = result.current;

      expect(session.puzzleState).toEqual(lastTentSession.puzzleState);
      expect(inputMode).toBe("tent");
    });
  });

  describe("ほかのマスへ移ってから戻ってテントを外した盤面を開き直した場合", () => {
    const removingSession = [groundCell, otherGroundCell, groundCell].reduce(
      (session, cellIndex) =>
        pressTentsSessionCell(session, cellIndex, "primary", 2_000),
      createTentsSession(initial.problem, startedAt),
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, removingSession);
    });

    test("また別のマスへ移ると、外したテントを数えること", () => {
      act(() => result.current.pressCell(otherGroundCell, "primary"));
      const { removedTentCount } = result.current;

      expect(removedTentCount).toBe(1);
    });

    test("盤面を戻すと何も置いていない盤面にすること", () => {
      act(() => result.current.restart());
      const play = result.current;

      expect(isEmpty(play)).toBe(true);
      expect(play.canRestart).toBe(false);
    });
  });

  describe("答えのテントが残り1つの盤面を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, lastTentSession);
    });

    test("最後のテントを張ると完成演出へ進み、遊んだ問題の作業の量で結果を作ること", () => {
      act(() => result.current.pressCell(lastSolvingCell, "primary"));
      const { progress, status, result: playResult } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(playResult?.workload).toEqual(initial.workload);
      expect(playResult?.speedRule).toEqual(
        calculateTentsSpeedScoreRule(initial.workload),
      );
    });
  });

  describe("完成演出の間の盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, lastTentSession);
      act(() => result.current.pressCell(lastSolvingCell, "primary"));
    });

    test("盤面の操作を受け付けないこと", () => {
      act(() => result.current.pressCell(groundCell, "primary"));
      const { board } = result.current;

      expect(board.cells[groundCell]?.placement).toBeNull();
    });

    test("張らない印を付ける切り替えを受け付けないこと", () => {
      act(() => result.current.toggleGrassInput());
      const { inputMode } = result.current;

      expect(inputMode).toBe("tent");
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());
      const { progress } = result.current;

      expect(progress).toBe("result");
    });

    test("リセットで同じ問題を何も置いていない盤面から始めること", () => {
      act(() => result.current.replay());
      const play = result.current;

      expect(play.progress).toBe("playing");
      expect(play.problemIdentity).toEqual(initial.identity);
      expect(isEmpty(play)).toBe(true);
    });
  });
});
