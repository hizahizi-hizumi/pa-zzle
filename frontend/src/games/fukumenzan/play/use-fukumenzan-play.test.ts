import { act, cleanup, renderHook } from "@testing-library/react";

import type { FukumenzanSelection } from "@/games/fukumenzan/play/fukumenzan-play-state";
import { useFukumenzanPlay } from "@/games/fukumenzan/play/use-fukumenzan-play";
import { createFukumenzanProblemIdentity } from "@/games/fukumenzan/problem/problem";
import {
  type FukumenzanPooledProblem,
  listFukumenzanPoolProblemIds,
} from "@/games/fukumenzan/problem/problem-pool";
import {
  selectFukumenzanProblemById,
  selectFukumenzanProblemForDifficulty,
} from "@/games/fukumenzan/problem-selection";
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

function placeSolution(result: HookResult, skipLast = false): void {
  const placements = solution.map((digit, letter) => [letter, digit] as const);
  for (const [letter, digit] of skipLast
    ? placements.slice(0, -1)
    : placements) {
    act(() => {
      result.current.placeDigit(letter, digit);
    });
  }
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.mocked(createProblemSeed).mockReset();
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
  let hook: HookResult;

  beforeEach(() => {
    hook = renderHook(() => useFukumenzanPlay("1", pooled)).result;
  });

  test("式の文字と空の盤面で始めること", () => {
    const { letters, puzzleState, canUndo, canRestart } = hook.current;

    expect({
      letters,
      placedDigits: puzzleState.placedDigits,
      canUndo,
      canRestart,
    }).toEqual({
      letters: ["M", "B", "D", "F", "L"],
      placedDigits: [null, null, null, null, null],
      canUndo: false,
      canRestart: false,
    });
  });

  describe("答えの先頭に 0 を入れ、一の位を埋めた場合", () => {
    beforeEach(() => {
      act(() => {
        hook.current.placeDigit(0, 0);
        hook.current.placeDigit(1, 1);
      });
    });

    test("先頭の0の文字と、合わない一の位を返すこと", () => {
      const { leadingZeroLetters, miscalculatedColumns } = hook.current;

      expect({ leadingZeroLetters, miscalculatedColumns }).toEqual({
        leadingZeroLetters: [0],
        miscalculatedColumns: [0],
      });
    });
  });

  describe("メモをオンにして文字を選び、候補を書いて待ったをした場合", () => {
    beforeEach(() => {
      act(() => {
        hook.current.toggleNotesMode();
        hook.current.setSelection({ kind: "letter", letter: 1 });
        hook.current.toggleCandidate(0, 1);
      });
      act(() => {
        hook.current.undo();
      });
    });

    test("候補を消し、待ったを数え、選びはそのままにすること", () => {
      const { puzzleState, undoCount, selection } = hook.current;

      expect({
        candidates: puzzleState.candidateDigits[0],
        undoCount,
        selection,
      }).toEqual({
        candidates: [],
        undoCount: 1,
        selection: { kind: "letter", letter: 1 },
      });
    });
  });

  describe("候補を書いて消した場合", () => {
    test("書いたときと消したときで、別の知らせを返すこと", () => {
      act(() => {
        hook.current.toggleCandidate(0, 1);
      });
      const written = hook.current.operation;
      act(() => {
        hook.current.toggleCandidate(0, 1);
      });
      const erased = hook.current.operation;

      expect([written?.type, erased?.type]).toEqual(["written", "erased"]);
      expect(erased?.id).not.toBe(written?.id);
    });
  });

  describe("札を入れて元の所へ戻した場合", () => {
    test("入れたときと戻したときで、それぞれの知らせを返すこと", () => {
      act(() => {
        hook.current.placeDigit(0, 9);
      });
      const placed = hook.current.operation;
      act(() => {
        hook.current.returnDigit(0);
      });

      expect([placed?.type, hook.current.operation?.type]).toEqual([
        "placed",
        "returned",
      ]);
    });
  });

  describe("盤面の変わらない操作をした場合", () => {
    test("前の知らせを変えないこと", () => {
      act(() => {
        hook.current.placeDigit(0, 9);
      });
      const placed = hook.current.operation;
      act(() => {
        hook.current.placeDigit(0, 9);
        hook.current.returnDigit(1);
      });

      expect(hook.current.operation).toBe(placed);
    });
  });

  describe("最後の文字を残して埋めた場合", () => {
    beforeEach(() => {
      placeSolution(hook, true);
    });

    test("まだ結果を持たないこと", () => {
      const { progress, result } = hook.current;

      expect({ progress, result }).toEqual({
        progress: "playing",
        result: null,
      });
    });

    describe("最後の文字を入れた場合", () => {
      beforeEach(() => {
        act(() => {
          hook.current.placeDigit(4, 0);
        });
      });

      test("完成演出へ進み、事実と作業の量から結果を作ること", () => {
        const { progress, result } = hook.current;

        expect(progress).toBe("clearing");
        expect(result).toMatchObject({
          placeCount: 5,
          workload: { letterCount: 5, letterCellCount: 10, splitCount: 0 },
          score: { total: 100 },
        });
      });

      describe("リセットした場合", () => {
        beforeEach(() => {
          act(() => {
            hook.current.replay();
          });
        });

        test("同じ問題を空の盤面から、回数0で始め直すこと", () => {
          const { problemIdentity, status, puzzleState, session } =
            hook.current;

          expect({
            problemId: createProblemId(problemIdentity),
            status,
            placedDigits: puzzleState.placedDigits,
            placeCount: session.placeCount,
            undoCount: session.undoCount,
          }).toEqual({
            problemId,
            status: "playing",
            placedDigits: [null, null, null, null, null],
            placeCount: 0,
            undoCount: 0,
          });
        });
      });

      describe("完成演出を終えた場合", () => {
        beforeEach(() => {
          act(() => {
            hook.current.completeClearAnimation();
          });
        });

        test("結果へ進むこと", () => {
          const { progress } = hook.current;

          expect(progress).toBe("result");
        });
      });
    });
  });

  describe("メモの切り替え", () => {
    test("オフで始め、切り替えるたびにオンとオフを入れ替えること", () => {
      const before = hook.current.notesMode;
      act(() => {
        hook.current.toggleNotesMode();
      });
      const on = hook.current.notesMode;
      act(() => {
        hook.current.toggleNotesMode();
      });

      expect([before, on, hook.current.notesMode]).toEqual([
        false,
        true,
        false,
      ]);
    });

    test("盤面を戻すと、オフに戻し、選びを外すこと", () => {
      act(() => {
        hook.current.toggleNotesMode();
        hook.current.placeDigit(0, 9);
        hook.current.setSelection({ kind: "letter", letter: 1 });
      });
      act(() => {
        hook.current.restart();
      });
      const { notesMode, selection } = hook.current;

      expect({ notesMode, selection }).toEqual({
        notesMode: false,
        selection: null,
      });
    });
  });

  describe("札を入れ、メモをオンにして文字を選んだままリセットした場合", () => {
    beforeEach(() => {
      const startedAt = hook.current.startedAt;
      vi.spyOn(Date, "now").mockReturnValue(startedAt + 60_000);
      act(() => {
        hook.current.placeDigit(0, 9);
        hook.current.toggleNotesMode();
        hook.current.setSelection({ kind: "letter", letter: 1 });
      });
      act(() => {
        hook.current.replay();
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("同じ問題を、空の盤面とリセットした時刻から新しいプレイとして始めること", () => {
      const {
        problemIdentity,
        startedAt,
        puzzleState,
        session,
        notesMode,
        selection,
      } = hook.current;

      expect({
        problemId: createProblemId(problemIdentity),
        startedAt,
        placedDigits: puzzleState.placedDigits,
        placeCount: session.placeCount,
        notesMode,
        selection,
      }).toEqual({
        problemId,
        startedAt: Date.now(),
        placedDigits: [null, null, null, null, null],
        placeCount: 0,
        notesMode: false,
        selection: null,
      });
    });
  });

  describe("札を入れて盤面を戻した場合", () => {
    beforeEach(() => {
      act(() => {
        hook.current.placeDigit(0, 9);
      });
      act(() => {
        hook.current.restart();
      });
    });

    test("全部の文字を空にし、待ったでは戻せないこと", () => {
      const { puzzleState, canUndo, session } = hook.current;

      expect({
        placedDigits: puzzleState.placedDigits,
        canUndo,
        restartCount: session.restartCount,
      }).toEqual({
        placedDigits: [null, null, null, null, null],
        canUndo: false,
        restartCount: 1,
      });
    });
  });

  describe("別の問題を始めた場合", () => {
    const otherProblemId = listFukumenzanPoolProblemIds("1").find(
      (id) => id !== problemId,
    )!;

    beforeEach(() => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(findSeedSelecting(problemId))
        .mockReturnValueOnce(findSeedSelecting(otherProblemId));
      act(() => {
        hook.current.placeDigit(0, 9);
        hook.current.setSelection({ kind: "letter", letter: 1 });
      });
      act(() => {
        hook.current.startNewProblem();
      });
    });

    test("今の問題を避けて選んだ問題を、空の盤面で始めること", () => {
      const { problemIdentity, puzzleState } = hook.current;

      expect({
        problemId: createProblemId(problemIdentity),
        empty: puzzleState.placedDigits.every((digit) => digit === null),
      }).toEqual({ problemId: otherProblemId, empty: true });
    });

    test("前の問題での選びを外すこと", () => {
      expect(hook.current.selection).toBeNull();
    });
  });
});

describe("seed で問題を選んで始めた場合", () => {
  const seed = "use-fukumenzan-play-seeded";
  const selected = selectFukumenzanProblemForDifficulty("3", seed);
  let hook: HookResult;

  beforeEach(() => {
    vi.mocked(createProblemSeed).mockReturnValue(seed);
    hook = renderHook(() => useFukumenzanPlay("3")).result;
  });

  test("seed で選んだ問題を、空の盤面で始めること", () => {
    const { problemIdentity, problem, puzzleState } = hook.current;

    expect({
      problemIdentity,
      problem,
      empty: puzzleState.placedDigits.every((digit) => digit === null),
    }).toEqual({
      problemIdentity: selected.identity,
      problem: selected.problem,
      empty: true,
    });
  });
});

describe("選んだまま、進行中のプレイを開き直した場合", () => {
  const cases: [string, FukumenzanSelection][] = [
    ["文字", { kind: "letter", letter: 2 }],
    ["列の札", { kind: "card", digit: 3 }],
  ];

  describe.each(cases)("選んでいたのが%sなら", (_, chosen) => {
    let hook: HookResult;

    beforeEach(() => {
      const saved = renderHook(() =>
        useFukumenzanPlay("1", pooled, undefined, problemId),
      );
      act(() => {
        saved.result.current.placeDigit(0, 9);
        saved.result.current.setSelection(chosen);
      });
      saved.unmount();
      hook = renderHook(() =>
        useFukumenzanPlay("1", pooled, undefined, problemId),
      ).result;
    });

    test("入れた札と、選んでいたものを戻すこと", () => {
      const { puzzleState, selection } = hook.current;

      expect({ placed: puzzleState.placedDigits[0], selection }).toEqual({
        placed: 9,
        selection: chosen,
      });
    });
  });
});

describe("保存した選びが今の問題の文字と札に当てはまらない場合", () => {
  const cases: [string, unknown][] = [
    ["選びを持たない", undefined],
    ["式に無い文字", { kind: "letter", letter: 5 }],
    ["札に無い数字", { kind: "card", digit: 10 }],
  ];

  describe.each(cases)("%sなら", (_, stored) => {
    let hook: HookResult;

    beforeEach(() => {
      const saved = renderHook(() =>
        useFukumenzanPlay("1", pooled, undefined, problemId),
      );
      act(() => {
        saved.result.current.placeDigit(0, 9);
      });
      saved.unmount();
      const key = "pa-zzle.active-play.v1.fukumenzan";
      const storedPlay = JSON.parse(window.sessionStorage.getItem(key)!);
      storedPlay.state.selection = stored;
      window.sessionStorage.setItem(key, JSON.stringify(storedPlay));
      hook = renderHook(() =>
        useFukumenzanPlay("1", pooled, undefined, problemId),
      ).result;
    });

    test("入れた札を戻し、何も選ばずに開き直すこと", () => {
      const { puzzleState, selection } = hook.current;

      expect({ placed: puzzleState.placedDigits[0], selection }).toEqual({
        placed: 9,
        selection: null,
      });
    });
  });
});

describe("盤面の欠けた進行中のプレイを開き直した場合", () => {
  let hook: HookResult;

  beforeEach(() => {
    const saved = renderHook(() =>
      useFukumenzanPlay("1", pooled, undefined, problemId),
    );
    act(() => {
      saved.result.current.placeDigit(0, 9);
    });
    saved.unmount();
    const key = "pa-zzle.active-play.v1.fukumenzan";
    const storedPlay = JSON.parse(window.sessionStorage.getItem(key)!);
    delete storedPlay.state.session.puzzleState;
    window.sessionStorage.setItem(key, JSON.stringify(storedPlay));
    hook = renderHook(() =>
      useFukumenzanPlay("1", pooled, undefined, problemId),
    ).result;
  });

  test("保存した値を使わず、空の盤面で始めること", () => {
    expect(hook.current.puzzleState.placedDigits).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe("メモが × を付ける形で保存した進行中のプレイを開き直した場合", () => {
  let hook: HookResult;

  beforeEach(() => {
    const saved = renderHook(() =>
      useFukumenzanPlay("1", pooled, undefined, problemId),
    );
    act(() => {
      saved.result.current.placeDigit(0, 9);
    });
    act(() => {
      saved.result.current.toggleCandidate(1, 3);
    });
    saved.unmount();
    const key = "pa-zzle.active-play.v1.fukumenzan";
    const storedPlay = JSON.parse(window.sessionStorage.getItem(key)!);
    const { session } = storedPlay.state;
    const toCrosses = ({
      placedDigits,
      candidateDigits,
    }: {
      placedDigits: unknown[];
      candidateDigits: unknown[];
    }) => ({ placedDigits, crossedDigits: candidateDigits });
    session.puzzleState = toCrosses(session.puzzleState);
    session.history = session.history.map(toCrosses);
    session.crossToggleCount = session.noteToggleCount;
    delete session.noteToggleCount;
    window.sessionStorage.setItem(key, JSON.stringify(storedPlay));
    hook = renderHook(() =>
      useFukumenzanPlay("1", pooled, undefined, problemId),
    ).result;
  });

  test("入れた札と操作の回数を戻し、× は候補に読み替えずに消すこと", () => {
    const { puzzleState, session } = hook.current;

    expect({
      placed: puzzleState.placedDigits[0],
      candidates: puzzleState.candidateDigits,
      noteToggleCount: session.noteToggleCount,
    }).toEqual({
      placed: 9,
      candidates: [[], [], [], [], []],
      noteToggleCount: 1,
    });
  });

  test("待ったで、メモを空にした前の盤面へ戻れること", () => {
    act(() => {
      hook.current.undo();
    });
    act(() => {
      hook.current.undo();
    });

    expect(hook.current.puzzleState).toEqual({
      placedDigits: [null, null, null, null, null],
      candidateDigits: [[], [], [], [], []],
    });
  });
});

describe("作業の量に場合分けの回数を持たずに保存した進行中のプレイを開き直した場合", () => {
  let hook: HookResult;

  beforeEach(() => {
    const saved = renderHook(() =>
      useFukumenzanPlay("1", pooled, undefined, problemId),
    );
    act(() => {
      saved.result.current.placeDigit(0, solution[0]);
    });
    saved.unmount();
    const key = "pa-zzle.active-play.v1.fukumenzan";
    const stored = JSON.parse(window.sessionStorage.getItem(key)!);
    delete stored.state.workload.splitCount;
    window.sessionStorage.setItem(key, JSON.stringify(stored));
    hook = renderHook(() =>
      useFukumenzanPlay("1", pooled, undefined, problemId),
    ).result;
  });

  test("問題とレベルから作業の量を数え直し、解いた結果の点を出すこと", () => {
    solution.slice(1).forEach((digit, index) => {
      act(() => {
        hook.current.placeDigit(index + 1, digit);
      });
    });

    expect(hook.current.result).toMatchObject({
      workload: { letterCount: 5, letterCellCount: 10, splitCount: 0 },
      score: { total: 100 },
    });
  });
});
