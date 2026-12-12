import { act, cleanup, renderHook } from "@testing-library/react";

import {
  type FukumenzanPlayState,
  type FukumenzanSelection,
  fukumenzanPlayStateCodec,
} from "@/games/fukumenzan/play/fukumenzan-play-state";
import { useFukumenzanPlay } from "@/games/fukumenzan/play/use-fukumenzan-play";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import {
  type FukumenzanPooledProblem,
  listFukumenzanPoolProblemIds,
} from "@/games/fukumenzan/problem/problem-pool";
import type { FukumenzanWorkload } from "@/games/fukumenzan/problem/workload";
import {
  selectFukumenzanProblemById,
  selectFukumenzanProblemForDifficulty,
} from "@/games/fukumenzan/problem-selection";
import type { FukumenzanDigit } from "@/games/fukumenzan/puzzle/state";
import {
  createFukumenzanSession,
  type FukumenzanSession,
  placeFukumenzanSessionDigit,
  toggleFukumenzanSessionCandidate,
  undoFukumenzanSession,
} from "@/games/fukumenzan/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useFukumenzanPlay> };

const problemId = createProblemId(
  createFukumenzanProblemIdentity({ addends: ["MBM", "DFM"], result: "MMLB" }),
);
const pooled: FukumenzanPooledProblem = selectFukumenzanProblemById(
  "1",
  problemId,
)!;
// 文字は M B D F L の順。121 + 981 = 1102 で解ける。
const solution = [1, 2, 9, 8, 0] as const;
const startedAt = 1_000;
const emptyDigits = [null, null, null, null, null];

const initialSession = createFukumenzanSession(pooled.problem, startedAt);

function placeAll(
  session: FukumenzanSession,
  placements: readonly (readonly [letter: number, digit: FukumenzanDigit])[],
): FukumenzanSession {
  return placements.reduce(
    (current, [letter, digit]) =>
      placeFukumenzanSessionDigit(current, letter, digit, startedAt + 1),
    session,
  );
}

const solutionPlacements = solution.map(
  (digit, letter) => [letter, digit] as const,
);

const sessionBeforeLastLetter = placeAll(
  initialSession,
  solutionPlacements.slice(0, -1),
);

const clearedAfterUndoSession = placeAll(
  undoFukumenzanSession(placeAll(initialSession, [[0, 9]])),
  solutionPlacements,
);

const nineInMSession = placeAll(initialSession, [[0, 9]]);

function renderRestoredPlay(
  state: Partial<FukumenzanPlayState> & { session: FukumenzanSession },
): HookResult {
  savePlayState(
    "fukumenzan",
    problemId,
    {
      problemIdentity: pooled.identity,
      workload: pooled.workload,
      progress: "playing",
      operation: null,
      notesMode: false,
      selection: null,
      ...state,
    },
    fukumenzanPlayStateCodec,
  );
  return renderHook(() => useFukumenzanPlay("1", pooled, undefined, problemId))
    .result;
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.mocked(createProblemSeed).mockReset();
  vi.restoreAllMocks();
});

/** レベル1の問題集から、その問題を選ぶ seed を探す。 */
function findSeedSelecting(problemIdToSelect: string): string {
  for (let index = 0; ; index += 1) {
    const seed = `use-fukumenzan-play-${index}`;
    const { identity } = selectFukumenzanProblemForDifficulty("1", seed);
    if (createProblemId(identity) === problemIdToSelect) {
      return seed;
    }
  }
}

describe("useFukumenzanPlay", () => {
  describe("問題を渡して始めた場合", () => {
    let hook: HookResult;

    beforeEach(() => {
      hook = renderHook(() => useFukumenzanPlay("1", pooled)).result;
    });

    test("式の文字と空の盤面で、メモをオフにして始めること", () => {
      const { letters, puzzleState, canUndo, canRestart, notesMode } =
        hook.current;

      expect(letters).toEqual(["M", "B", "D", "F", "L"]);
      expect(puzzleState.placedDigits).toEqual(emptyDigits);
      expect(canUndo).toBe(false);
      expect(canRestart).toBe(false);
      expect(notesMode).toBe(false);
    });

    test("札を入れると、入れたことを知らせること", () => {
      act(() => hook.current.placeDigit(0, 9));

      const { operation } = hook.current;

      expect(operation?.type).toBe("placed");
    });

    test("候補を書くと、書いたことを知らせること", () => {
      act(() => hook.current.toggleCandidate(0, 1));

      const { operation } = hook.current;

      expect(operation?.type).toBe("written");
    });

    test("メモを切り替えるとオンにすること", () => {
      act(() => hook.current.toggleNotesMode());

      const { notesMode } = hook.current;

      expect(notesMode).toBe(true);
    });

    describe("候補を書いた場合", () => {
      let written: ReturnType<typeof useFukumenzanPlay>["operation"];

      beforeEach(() => {
        act(() => hook.current.toggleCandidate(0, 1));
        written = hook.current.operation;
      });

      test("同じ候補をもう一度押すと、書いたときと別の知らせで消したことを知らせること", () => {
        act(() => hook.current.toggleCandidate(0, 1));

        const erased = hook.current.operation;

        expect(erased?.type).toBe("erased");
        expect(erased?.id).not.toBe(written?.id);
      });
    });

    describe("札を入れた場合", () => {
      let placed: ReturnType<typeof useFukumenzanPlay>["operation"];

      beforeEach(() => {
        act(() => hook.current.placeDigit(0, 9));
        placed = hook.current.operation;
      });

      test("元の所へ戻すと、戻したことを知らせること", () => {
        act(() => hook.current.returnDigit(0));

        const { operation } = hook.current;

        expect(operation?.type).toBe("returned");
      });

      const unchangedCases = [
        [
          "同じ札を同じ文字に入れる",
          (hook: HookResult) => hook.current.placeDigit(0, 9),
        ],
        [
          "空の文字の札を戻す",
          (hook: HookResult) => hook.current.returnDigit(1),
        ],
      ] as const;

      test.each(unchangedCases)(
        "%s盤面の変わらない操作では、前の知らせを変えないこと",
        (_, operate) => {
          act(() => operate(hook));

          const { operation } = hook.current;

          expect(operation).toBe(placed);
        },
      );
    });
  });

  describe("答えの先頭に 0 を入れ、一の位を埋めた盤面を読み戻した場合", () => {
    let hook: HookResult;

    beforeEach(() => {
      hook = renderRestoredPlay({
        session: placeAll(initialSession, [
          [0, 0],
          [1, 1],
        ]),
      });
    });

    test("先頭の0の文字と、合わない一の位を返すこと", () => {
      const { leadingZeroLetters, miscalculatedColumns } = hook.current;

      expect(leadingZeroLetters).toEqual([0]);
      expect(miscalculatedColumns).toEqual([0]);
    });
  });

  describe("メモをオンにして文字を選び、候補を書いた盤面を読み戻した場合", () => {
    let hook: HookResult;

    beforeEach(() => {
      hook = renderRestoredPlay({
        session: toggleFukumenzanSessionCandidate(initialSession, 0, 1),
        notesMode: true,
        selection: { kind: "letter", letter: 1 },
      });
    });

    test("待ったをすると、候補を消し、待ったを数え、選びはそのままにすること", () => {
      act(() => hook.current.undo());

      const { puzzleState, undoCount, selection } = hook.current;

      expect(puzzleState.candidateDigits[0]).toEqual([]);
      expect(undoCount).toBe(1);
      expect(selection).toEqual({ kind: "letter", letter: 1 });
    });

    test("メモを切り替えるとオフにすること", () => {
      act(() => hook.current.toggleNotesMode());

      const { notesMode } = hook.current;

      expect(notesMode).toBe(false);
    });
  });

  describe("最後の文字を残して埋め、場合分けの回数を持たない作業の量で保存した盤面を読み戻した場合", () => {
    let hook: HookResult;

    beforeEach(() => {
      vi.spyOn(Date, "now").mockReturnValue(startedAt + 1_000);
      const { splitCount: _, ...workloadWithoutSplit } = pooled.workload;
      hook = renderRestoredPlay({
        session: sessionBeforeLastLetter,
        workload: workloadWithoutSplit as FukumenzanWorkload,
      });
    });

    test("まだ結果を持たないこと", () => {
      const { progress, result } = hook.current;

      expect(progress).toBe("playing");
      expect(result).toBeNull();
    });

    test("最後の文字を入れると、完成演出へ進み、問題とレベルから数え直した作業の量で結果を作ること", () => {
      act(() => hook.current.placeDigit(4, 0));

      const { progress, result } = hook.current;

      expect(progress).toBe("clearing");
      expect(result).toMatchObject({
        placeCount: 5,
        workload: { letterCount: 5, letterCellCount: 10, splitCount: 0 },
        score: { total: 100 },
      });
    });
  });

  describe("待ったを挟んでクリアした盤面を読み戻した場合", () => {
    let hook: HookResult;

    beforeEach(() => {
      hook = renderRestoredPlay({ session: clearedAfterUndoSession });
    });

    test("同じ問題をもう一度始めると、空の盤面から、回数0のプレイ中へ戻ること", () => {
      act(() => hook.current.replay());

      const { problemIdentity, status, progress, puzzleState, session } =
        hook.current;

      expect(createProblemId(problemIdentity)).toBe(problemId);
      expect(status).toBe("playing");
      expect(progress).toBe("playing");
      expect(puzzleState.placedDigits).toEqual(emptyDigits);
      expect(session.placeCount).toBe(0);
      expect(session.undoCount).toBe(0);
    });
  });

  describe("札を入れ、メモをオンにして文字を選んだプレイを読み戻した場合", () => {
    let hook: HookResult;

    beforeEach(() => {
      hook = renderRestoredPlay({
        session: nineInMSession,
        notesMode: true,
        selection: { kind: "letter", letter: 1 },
      });
    });

    test("盤面を戻すと、全部の文字を空にして待ったでは戻せなくし、盤面を戻した回数を数え、メモをオフに戻して選びを外すこと", () => {
      act(() => hook.current.restart());

      const { puzzleState, canUndo, session, notesMode, selection } =
        hook.current;

      expect(puzzleState.placedDigits).toEqual(emptyDigits);
      expect(canUndo).toBe(false);
      expect(session.restartCount).toBe(1);
      expect(notesMode).toBe(false);
      expect(selection).toBeNull();
    });

    describe("時刻が進んだ場合", () => {
      const now = startedAt + 60_000;

      beforeEach(() => {
        vi.spyOn(Date, "now").mockReturnValue(now);
      });

      test("リセットすると、同じ問題を、空の盤面とリセットした時刻から新しいプレイとして始めること", () => {
        act(() => hook.current.replay());

        const {
          problemIdentity,
          startedAt: restartedAt,
          puzzleState,
          session,
          notesMode,
          selection,
        } = hook.current;

        expect(createProblemId(problemIdentity)).toBe(problemId);
        expect(restartedAt).toBe(now);
        expect(puzzleState.placedDigits).toEqual(emptyDigits);
        expect(session.placeCount).toBe(0);
        expect(notesMode).toBe(false);
        expect(selection).toBeNull();
      });
    });

    describe("新しい seed が別の問題を指す場合", () => {
      const otherProblemId = listFukumenzanPoolProblemIds("1").find(
        (id) => id !== problemId,
      )!;
      const seeds = [
        findSeedSelecting(problemId),
        findSeedSelecting(otherProblemId),
      ] as const;

      beforeEach(() => {
        vi.mocked(createProblemSeed)
          .mockReturnValueOnce(seeds[0])
          .mockReturnValueOnce(seeds[1]);
      });

      test("別の問題を始めると、今の問題を避けて選んだ問題を、空の盤面で選びを外して始めること", () => {
        act(() => hook.current.startNewProblem());

        const { problemIdentity, puzzleState, selection } = hook.current;

        expect(createProblemId(problemIdentity)).toBe(otherProblemId);
        expect(puzzleState.placedDigits).toEqual(emptyDigits);
        expect(selection).toBeNull();
      });
    });
  });

  describe.each([
    ["文字", { kind: "letter", letter: 2 }],
    ["列の札", { kind: "card", digit: 3 }],
  ] as [string, FukumenzanSelection][])(
    "%sを選んだまま保存したプレイを読み戻した場合",
    (_, chosen) => {
      let hook: HookResult;

      beforeEach(() => {
        hook = renderRestoredPlay({
          session: nineInMSession,
          selection: chosen,
        });
      });

      test("入れた札と、選んでいたものを戻すこと", () => {
        const { puzzleState, selection } = hook.current;

        expect(puzzleState.placedDigits[0]).toBe(9);
        expect(selection).toEqual(chosen);
      });
    },
  );

  describe("難易度だけを渡した場合", () => {
    const seed = "use-fukumenzan-play-seeded";
    const selected = selectFukumenzanProblemForDifficulty("3", seed);
    let hook: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValue(seed);
      hook = renderHook(() => useFukumenzanPlay("3")).result;
    });

    test("seed で選んだ問題を、空の盤面で始めること", () => {
      const { problemIdentity, problem, puzzleState } = hook.current;

      expect(problemIdentity).toEqual(selected.identity);
      expect(problem).toEqual(selected.problem);
      expect(puzzleState.placedDigits.every((digit) => digit === null)).toBe(
        true,
      );
    });
  });
});
