import { act, cleanup, renderHook } from "@testing-library/react";

import {
  inputMagicSquareValue,
  type MagicSquareOperation,
  useMagicSquarePlay,
} from "@/games/magic-square/play/use-magic-square-play";
import {
  type MagicSquarePooledProblem,
  restoreMagicSquarePoolEntry,
} from "@/games/magic-square/problem/problem-pool";
import { selectMagicSquareProblemForDifficulty } from "@/games/magic-square/problem-selection";
import { calculateMagicSquareSpeedScoreRule } from "@/games/magic-square/score";
import {
  createMagicSquareSession,
  enterMagicSquareSessionValue,
  type MagicSquareInputMode,
  type MagicSquareSession,
  selectMagicSquareSessionCell,
  toggleMagicSquareSessionMemo,
} from "@/games/magic-square/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useMagicSquarePlay> };

const difficulty = "1";
/**
 * 答えの分かっている 4×4 の問題。答えはチュートリアルと遊び方の例の魔方陣（14 4 5 11 / 9 2 7 16 / 8 13 12 1 / 3 15 10 6）で、
 * 問題集には入らない。
 */
const initial = restoreMagicSquarePoolEntry([
  "0.4.5.0.0.2.0.0.0.0.12.1.3.0.10.6",
  0,
  0,
  0,
]);
/** `initial` の答えのうち、最後の1マスの前までに埋める空きマスと、そこに入る数。 */
const leadingEntries = [
  [0, 14],
  [3, 11],
  [4, 9],
  [6, 7],
  [7, 16],
  [8, 8],
  [9, 13],
] as const;
const [lastCell, lastValue] = [13, 15] as const;
/** `initial` の答え。空きマスと、そこに入る数。 */
const solvingEntries = [...leadingEntries, [lastCell, lastValue]] as const;
const startedAt = 1_000;

const startedSession = createMagicSquareSession(initial.problem, startedAt);

function placeAll(
  session: MagicSquareSession,
  entries: readonly (readonly [cellIndex: number, value: number])[],
): MagicSquareSession {
  return entries.reduce(
    (current, [cellIndex, value]) =>
      enterMagicSquareSessionValue(
        selectMagicSquareSessionCell(current, cellIndex),
        value,
        startedAt,
      ),
    session,
  );
}

function writeMemos(
  session: MagicSquareSession,
  cellIndex: number,
  values: readonly number[],
): MagicSquareSession {
  return values.reduce(
    (current, value) => toggleMagicSquareSessionMemo(current, value, startedAt),
    selectMagicSquareSessionCell(session, cellIndex),
  );
}

function renderRestoredPlay(
  pooled: MagicSquarePooledProblem,
  session: MagicSquareSession,
  {
    inputMode = "value",
    operation = null,
  }: {
    inputMode?: MagicSquareInputMode;
    operation?: MagicSquareOperation | null;
  } = {},
): HookResult {
  const problemId = createProblemId(pooled.identity);
  savePlayState("magic-square", problemId, {
    session,
    problemIdentity: pooled.identity,
    workload: pooled.workload,
    progress: "playing",
    inputMode,
    operation,
  });
  return renderHook(() =>
    useMagicSquarePlay(difficulty, pooled, undefined, problemId),
  ).result;
}

afterEach(() => {
  cleanup();
  vi.mocked(createProblemSeed).mockReset();
  window.sessionStorage.clear();
});

describe("useMagicSquarePlay", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;
    const selected = selectMagicSquareProblemForDifficulty(
      difficulty,
      "use-magic-square-play",
    );

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValue("use-magic-square-play");
      ({ result } = renderHook(() => useMagicSquarePlay(difficulty)));
    });

    test("問題集から選んだ問題の盤面で、どのマスも選ばずにプレイを始めること", () => {
      const { board, selectedCellIndex, progress, problemIdentity } =
        result.current;

      expect({
        cells: board.cells,
        selectedCellIndex,
        progress,
        problemIdentity,
      }).toEqual({
        cells: selected.problem.givens.cells,
        selectedCellIndex: null,
        progress: "playing",
        problemIdentity: selected.identity,
      });
    });
  });

  describe("問題を渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useMagicSquarePlay(difficulty, initial)));
    });

    test("マスを選ばずに数を押すと、選んだマスの無い不成立の知らせを返すこと", () => {
      act(() => result.current.enterValue(14));

      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "rejected",
        cellIndex: null,
        value: 14,
      });
    });

    describe("マスを選ばずに数を1回押した場合", () => {
      let firstId: number | undefined;

      beforeEach(() => {
        act(() => result.current.enterValue(14));
        firstId = result.current.operation?.id;
      });

      test("もう一度押すと、前の知らせと別の番号を付けること", () => {
        act(() => result.current.enterValue(14));

        const id = result.current.operation?.id;

        expect(id).not.toBe(firstId);
      });
    });
  });

  describe("左上の空きマスを選んだ場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        selectMagicSquareSessionCell(startedSession, 0),
      );
    });

    test("14を押すと、置いた数と、列の今の合計と、数の欄の状態と、置いた知らせを返すこと", () => {
      act(() => result.current.enterValue(14));

      const { board, lineEvaluations, valueStates, operation } = result.current;

      expect({
        cell: board.cells[0],
        firstRowSum: lineEvaluations[0]?.sum,
        state: valueStates[13],
        operation,
      }).toEqual({
        cell: 14,
        firstRowSum: 23,
        state: "selected",
        operation: expect.objectContaining({
          type: "placed",
          cellIndex: 0,
          value: 14,
        }),
      });
    });
  });

  describe("左上のマスに14を置いた場合", () => {
    const placed: MagicSquareOperation = {
      id: 3,
      type: "placed",
      cellIndex: 0,
      value: 14,
    };
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        placeAll(startedSession, [[0, 14]]),
        {
          operation: placed,
        },
      );
    });

    test("待ったで置いた数を取り消すこと", () => {
      act(() => result.current.undo());

      const { board, canUndo } = result.current;

      expect([board.cells[0], canUndo]).toEqual([null, false]);
    });

    test("盤面を戻すと最初の盤面にすること", () => {
      act(() => result.current.restart());

      const { board, canRestart } = result.current;

      expect([board.cells, canRestart]).toEqual([
        initial.problem.givens.cells,
        false,
      ]);
    });

    test("同じ数をもう一度押すと、開き直す前の知らせと別の番号で、外した知らせを返すこと", () => {
      act(() => result.current.enterValue(14));

      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "removed",
        cellIndex: 0,
        value: 14,
      });
      expect(operation?.id).not.toBe(placed.id);
    });
  });

  describe("左上のマスに違う数を置き、ほかのマスを選んでから左上のマスへ戻った場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const returned = selectMagicSquareSessionCell(
        selectMagicSquareSessionCell(placeAll(startedSession, [[0, 13]]), 3),
        0,
      );
      result = renderRestoredPlay(initial, returned);
    });

    test("置き換えると置き直しを数えること", () => {
      act(() => result.current.enterValue(14));

      const { correctionCount } = result.current;

      expect(correctionCount).toBe(1);
    });
  });

  describe("メモを書く入れ方で左上の空きマスを選んだ場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        selectMagicSquareSessionCell(startedSession, 0),
        { inputMode: "memo" },
      );
    });

    test("数を押すと、選んだマスのメモに書き、数の欄でメモの数を selected にすること", () => {
      act(() => result.current.enterValue(9));

      const { inputMode, board, valueStates, operation } = result.current;

      expect({
        inputMode,
        cell: board.cells[0],
        memo: board.memos[0],
        state: valueStates[8],
        operation: operation?.type,
      }).toEqual({
        inputMode: "memo",
        cell: null,
        memo: [9],
        state: "selected",
        operation: "memo-written",
      });
    });

    test("切り替えると、数を置く入れ方にすること", () => {
      act(() => result.current.toggleMemoInput());

      const { inputMode } = result.current;

      expect(inputMode).toBe("value");
    });
  });

  describe("メモを書く入れ方で、メモに9を書いたマスを選んだ場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(initial, writeMemos(startedSession, 0, [9]), {
        inputMode: "memo",
      });
    });

    test("同じ数をもう一度押すとメモから消すこと", () => {
      act(() => result.current.enterValue(9));

      const { board, operation } = result.current;

      expect([board.memos[0], operation?.type]).toEqual([[], "memo-erased"]);
    });
  });

  describe("最後の空きマスを残して選んだ場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        selectMagicSquareSessionCell(
          placeAll(startedSession, leadingEntries),
          lastCell,
        ),
      );
    });

    test("答えの数を置くと、完成演出へ進み、プレイの事実と評価を返すこと", () => {
      act(() => result.current.enterValue(lastValue));

      const { progress, status, result: playResult } = result.current;

      expect({
        progress,
        status,
        correctionCount: playResult?.correctionCount,
        speedRule: playResult?.speedRule,
        workload: playResult?.workload,
      }).toEqual({
        progress: "clearing",
        status: "cleared",
        correctionCount: 0,
        speedRule: calculateMagicSquareSpeedScoreRule(initial.workload),
        workload: initial.workload,
      });
    });
  });

  describe("解き終えた挑戦を開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        initial,
        placeAll(startedSession, solvingEntries),
      );
    });

    test("同じ問題をもう一度始めると、最初の盤面のプレイ中へ、数を置く入れ方で戻ること", () => {
      act(() => result.current.replay());

      const { progress, board, inputMode, operation } = result.current;

      expect([progress, board.cells, inputMode, operation]).toEqual([
        "playing",
        initial.problem.givens.cells,
        "value",
        null,
      ]);
    });
  });

  describe("別の問題がある難易度の場合", () => {
    let result: HookResult;
    const otherDifficulty = "2";
    const seeds = ["other-a", "other-b", "other-c", "other-d"];
    const problemIds = seeds.map((seed) =>
      createProblemId(
        selectMagicSquareProblemForDifficulty(otherDifficulty, seed).identity,
      ),
    );

    beforeEach(() => {
      for (const seed of seeds) {
        vi.mocked(createProblemSeed).mockReturnValueOnce(seed);
      }
      vi.mocked(createProblemSeed).mockReturnValue("other-e");
      ({ result } = renderHook(() => useMagicSquarePlay(otherDifficulty)));
    });

    test("別の問題を選ぶと今と違う問題を始めること", () => {
      act(() => result.current.startNewProblem());

      const problemId = createProblemId(result.current.problemIdentity);

      expect(problemId).not.toBe(problemIds[0]);
    });
  });

  describe("記録から復元した問題を渡した場合", () => {
    let result: HookResult;
    const restored = selectMagicSquareProblemForDifficulty("5", "restored");

    beforeEach(() => {
      ({ result } = renderHook(() => useMagicSquarePlay("5", restored)));
    });

    test("seed を引かずにその問題でプレイを始めること", () => {
      const { problemIdentity } = result.current;

      expect([
        problemIdentity,
        vi.mocked(createProblemSeed).mock.calls,
      ]).toEqual([restored.identity, []]);
    });
  });
});

describe("inputMagicSquareValue", () => {
  const session = createMagicSquareSession(initial.problem, 0);
  const rejectedCases = [
    ["どのマスも選んでいない", session, null],
    [
      "最初から置いてある数のマスを選んだ",
      selectMagicSquareSessionCell(session, 1),
      1,
    ],
  ] as const;

  test.each(rejectedCases)(
    "%s session では、session を変えずに受け付けない知らせを返すこと",
    (_, selected, cellIndex) => {
      const input = inputMagicSquareValue(selected, "value", 14, 0, 7);

      expect(input).toEqual({
        session: selected,
        operation: { id: 7, type: "rejected", cellIndex, value: 14 },
      });
    },
  );

  describe("空きマスを選んだ場合", () => {
    const selected = selectMagicSquareSessionCell(session, 0);

    test("数を置いた session と置いた知らせを返すこと", () => {
      const input = inputMagicSquareValue(selected, "value", 14, 0, 7);

      expect({
        cell: input.session.puzzleState.cells[0],
        operation: input.operation,
      }).toEqual({
        cell: 14,
        operation: { id: 7, type: "placed", cellIndex: 0, value: 14 },
      });
    });
  });
});
