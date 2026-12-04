import { act, cleanup, renderHook } from "@testing-library/react";

import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";
import { useSolitairePlay } from "@/games/solitaire/play/use-solitaire-play";
import {
  listSolitairePoolEntries,
  restoreSolitairePoolEntry,
} from "@/games/solitaire/problem/problem-pool";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import {
  applySolitaireMove,
  listSolitaireMoves,
  type SolitaireMove,
} from "@/games/solitaire/puzzle/rules";
import {
  createSolitaireInitialState,
  findSolitaireRunStart,
  isSolitaireCleared,
  type SolitaireState,
} from "@/games/solitaire/puzzle/state";
import { calculateSolitaireSpeedFullScoreMs } from "@/games/solitaire/score";

/** 状態の知らせの判定の答えを、テストごとに決められるようにする。`null` なら本当の判定を使う。 */
const progressOverride = vi.hoisted(() => ({
  value: null as "unreachable" | null,
}));

vi.mock(
  "@/games/solitaire/puzzle/foundation-progress",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("@/games/solitaire/puzzle/foundation-progress")
      >();
    return {
      ...actual,
      findSolitaireFoundationProgress(
        ...args: Parameters<typeof actual.findSolitaireFoundationProgress>
      ) {
        return (
          progressOverride.value ??
          actual.findSolitaireFoundationProgress(...args)
        );
      },
    };
  },
);

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

/** seed で選ぶ場合は、`otherSeed` ならレベル2 の先頭、それ以外はレベル1 の先頭の問題を選ぶ。選び方そのものは `problem-selection` のテストが確かめる。 */
const { initialSeed, otherSeed } = vi.hoisted(() => ({
  initialSeed: "use-solitaire-play-a",
  otherSeed: "use-solitaire-play-b",
}));

vi.mock("@/games/solitaire/problem-selection", async () => {
  const { listSolitairePoolEntries, restoreSolitairePoolEntry } = await import(
    "@/games/solitaire/problem/problem-pool"
  );
  return {
    selectSolitaireProblemForDifficulty(_difficulty: string, seed: string) {
      return restoreSolitairePoolEntry(
        listSolitairePoolEntries(seed === otherSeed ? "2" : "1")[0]!,
      );
    },
  };
});

afterEach(() => {
  cleanup();
  progressOverride.value = null;
  vi.mocked(createProblemSeed).mockReset();
  window.sessionStorage.clear();
});

type HookResult = ReturnType<typeof useSolitairePlay>;

const column = (columnIndex: number): SolitairePile => ({
  pile: "column",
  columnIndex,
});

/** 組札へ置く手は、どのマークの組札を押しても札のマークの組札へ置くので、♠ の組札を押す。 */
const anyFoundation: SolitairePile = { pile: "foundation", suit: "spades" };

function toPresses(move: SolitaireMove): SolitairePile[] {
  if (move.kind !== "transfer") {
    return [{ pile: "stock" }];
  }
  return [
    move.source,
    move.destination.pile === "foundation" ? anyFoundation : move.destination,
  ];
}

/**
 * 組札へ送る手、札をめくり出す列の移動、捨て札から列へ、山札を押す手、列を空ける移動、並びの途中からの移動、組札から戻す手の順に試し、
 * 同じ局面へは戻らずに解く。素朴な手で解けるレベル1 の配り方は、戻らずに1本道で解ける。手ごとに押す山を返す。
 */
function findSolution(start: SolitaireState): SolitairePile[][] {
  const seen = new Set<string>();
  const presses: SolitairePile[][] = [];
  function priority(state: SolitaireState, move: SolitaireMove): number {
    if (move.kind !== "transfer") return 3;
    if (move.source.pile === "foundation") return 6;
    if (move.destination.pile === "foundation") return 0;
    if (move.source.pile === "waste") return 2;
    const column = state.columns[move.source.columnIndex] ?? [];
    if (move.cardCount < column.length - findSolitaireRunStart(column)) {
      return 5;
    }
    return column.length > move.cardCount ? 1 : 4;
  }
  function search(state: SolitaireState): boolean {
    if (isSolitaireCleared(state)) return true;
    const key = JSON.stringify(state);
    if (seen.has(key)) return false;
    seen.add(key);
    const moves = listSolitaireMoves(state).sort(
      (left, right) => priority(state, left) - priority(state, right),
    );
    return moves.some((move) => {
      presses.push(toPresses(move));
      if (search(applySolitaireMove(state, move)!)) return true;
      presses.pop();
      return false;
    });
  }
  search(start);
  return presses;
}

const pooled = restoreSolitairePoolEntry(listSolitairePoolEntries("1")[0]!);
const solution = findSolution(
  createSolitaireInitialState(pooled.problem.columns, pooled.problem.stock),
);

/** 判定は列と組札の配列ごとに覚えるので、判定の答えを変えるテストは、配列を作り直した問題で始める。 */
function renderPlay(problem = pooled) {
  return renderHook(() => useSolitairePlay("1", problem));
}

function selectPiles(
  result: { current: HookResult },
  piles: readonly SolitairePile[],
) {
  for (const pile of piles) {
    act(() => result.current.selectPile(pile));
  }
}

/** 押すたびに描き直して状態の知らせを判定しないよう、まとめて押す。 */
function selectPilesAtOnce(
  result: { current: HookResult },
  piles: readonly SolitairePile[],
) {
  act(() => {
    for (const pile of piles) {
      result.current.selectPile(pile);
    }
  });
}

describe("useSolitairePlay", () => {
  // レベル1 の先頭の配り方の列3 は K♣ 6♣ K♦、列4 は 4♥ 5♠ 2♥ 5♦ で、山札の最初の札は A♣。
  describe("始めた盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderPlay());
    });

    test("知らせを出さず、待ったも盤面を戻すもできないこと", () => {
      const { isStuck, canUndo, canRestart, selectedSource } = result.current;

      expect({ isStuck, canUndo, canRestart, selectedSource }).toEqual({
        isStuck: false,
        canUndo: false,
        canRestart: false,
        selectedSource: null,
      });
    });

    test("札のある列を押すと置き元に選ぶこと", () => {
      selectPiles(result, [column(2)]);

      expect(result.current.selectedSource).toEqual(column(2));
      expect(result.current.operation).toMatchObject({
        type: "source-selected",
      });
    });

    test("選んだ列をもう一度押すと選ぶのをやめること", () => {
      selectPiles(result, [column(2), column(2)]);

      expect(result.current.selectedSource).toBeNull();
      expect(result.current.operation).toMatchObject({
        type: "source-deselected",
      });
    });

    test("置けない所を押すと盤面を変えずに、置けないことを知らせること", () => {
      const before = result.current.state;

      selectPiles(result, [column(2), column(3)]);

      expect(result.current.state).toBe(before);
      expect(result.current.selectedSource).toEqual(column(2));
      expect(result.current.operation).toMatchObject({
        type: "invalid",
        pile: column(3),
      });
    });

    test("置き元から組札を押すと札を組札へ置き、選んだ置き元を消すこと", () => {
      selectPiles(result, [
        { pile: "stock" },
        { pile: "waste" },
        anyFoundation,
      ]);

      expect(result.current.state.foundations.clubs).toBe(1);
      expect(result.current.selectedSource).toBeNull();
      expect(result.current.moveCount).toBe(2);
      expect(result.current.operation).toMatchObject({
        type: "moved",
        isClearingMove: false,
      });
    });

    test("山札を押すと1枚めくって捨て札に置くこと", () => {
      selectPiles(result, [{ pile: "stock" }]);

      expect(result.current.state.waste).toHaveLength(1);
      expect(result.current.state.stock).toHaveLength(23);
    });
  });

  describe("手を打った後の場合", () => {
    let result: { current: HookResult };
    let initialState: SolitaireState;

    beforeEach(() => {
      ({ result } = renderPlay());
      initialState = result.current.state;
      selectPiles(result, [
        { pile: "stock" },
        { pile: "waste" },
        anyFoundation,
        { pile: "stock" },
      ]);
    });

    test("待ったで直前の手を1つ戻し、山札を押した手は取り消した手に数えないこと", () => {
      act(() => result.current.undo());

      expect(result.current.state.waste).toHaveLength(0);
      expect(result.current.state.foundations.clubs).toBe(1);
      expect(result.current.session.undoCount).toBe(1);
      expect(result.current.retractedMoveCount).toBe(0);
    });

    test("盤面を戻すと配った直後の盤面に戻り、なくなった組札へ運ぶ手を取り消した手に数えること", () => {
      act(() => result.current.restart());

      expect(result.current.state).toEqual(initialState);
      expect(result.current.canRestart).toBe(false);
      expect(result.current.retractedMoveCount).toBe(1);
    });
  });

  describe("解き切った場合", () => {
    // 1手ずつ押すと、押すたびに描き直して状態の知らせを判定するので、1問を解き切るまで押すと時間がかかる。
    // 解き終える前の数手だけを1手ずつ押し、それまではまとめて押す。
    const pressedMoveCount = 3;
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderPlay());
      selectPilesAtOnce(result, solution.slice(0, -pressedMoveCount).flat());
      selectPiles(result, solution.slice(-pressedMoveCount).flat());
    });

    test("クリアして完成演出の段へ進み、取り消した手の無い結果を作ること", () => {
      const { status, progress, isStuck, result: playResult } = result.current;

      expect({ status, progress, isStuck }).toEqual({
        status: "cleared",
        progress: "clearing",
        isStuck: false,
      });
      expect(playResult).toMatchObject({
        retractedMoveCount: 0,
        score: { breakdown: { stability: 60 } },
      });
    });

    test("問題集の作業の量から、その配り方の基準時間で結果を作ること", () => {
      const { result: playResult } = result.current;

      expect(playResult).toMatchObject({
        workload: pooled.workload,
        speedRule: {
          fullScoreMs: calculateSolitaireSpeedFullScoreMs(pooled.workload),
        },
      });
    });

    test("クリア演出の完了で結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());

      expect(result.current.progress).toBe("result");
    });

    test("リセットで同じ問題を配った直後の盤面から始め直すこと", () => {
      act(() => result.current.replay());
      const { problemIdentity, status, state, moveCount } = result.current;

      expect({
        problemId: createProblemId(problemIdentity),
        status,
        state,
        moveCount,
      }).toEqual({
        problemId: createProblemId(pooled.identity),
        status: "playing",
        state: createSolitaireInitialState(
          pooled.problem.columns,
          pooled.problem.stock,
        ),
        moveCount: 0,
      });
    });
  });

  describe("seed で問題を選んで始めた場合", () => {
    const other = restoreSolitairePoolEntry(listSolitairePoolEntries("2")[0]!);
    let result: { current: HookResult };

    beforeEach(() => {
      vi.mocked(createProblemSeed)
        .mockReturnValueOnce(initialSeed)
        .mockReturnValue(otherSeed);
      ({ result } = renderHook(() => useSolitairePlay("1")));
    });

    test("seed で選んだ問題を、配った直後の盤面で始めること", () => {
      const { problemIdentity, state, progress } = result.current;

      expect({ problemIdentity, state, progress }).toEqual({
        problemIdentity: pooled.identity,
        state: createSolitaireInitialState(
          pooled.problem.columns,
          pooled.problem.stock,
        ),
        progress: "playing",
      });
    });

    describe("別の問題を始めた場合", () => {
      beforeEach(() => {
        selectPiles(result, [{ pile: "stock" }]);
        act(() => result.current.startNewProblem());
      });

      test("今の問題を避けて選んだ問題を、配った直後の盤面で始めること", () => {
        const { problemIdentity, state, moveCount } = result.current;

        expect({ problemIdentity, state, moveCount }).toEqual({
          problemIdentity: other.identity,
          state: createSolitaireInitialState(
            other.problem.columns,
            other.problem.stock,
          ),
          moveCount: 0,
        });
      });
    });
  });

  describe("置けない所を押した後に、再読み込みで同じ問題へ戻った場合", () => {
    const problemId = createProblemId(pooled.identity);
    let before: HookResult;
    let result: { current: HookResult };

    beforeEach(() => {
      const first = renderHook(() =>
        useSolitairePlay("1", pooled, undefined, problemId),
      );
      selectPiles(first.result, [
        { pile: "stock" },
        { pile: "waste" },
        anyFoundation,
        column(2),
        column(3),
      ]);
      before = first.result.current;
      first.unmount();
      ({ result } = renderHook(() =>
        useSolitairePlay("1", pooled, undefined, problemId),
      ));
    });

    test("盤面と選んだ置き元を引き継ぎ、直前の操作の知らせは引き継がないこと", () => {
      const { state, moveCount, selectedSource, operation } = result.current;

      expect({ state, moveCount, selectedSource, operation }).toEqual({
        state: before.state,
        moveCount: before.moveCount,
        selectedSource: column(2),
        operation: null,
      });
    });
  });

  describe("どの手順でも組札を増やせない盤面の場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      progressOverride.value = "unreachable";
      ({ result } = renderPlay(
        restoreSolitairePoolEntry(listSolitairePoolEntries("1")[0]!),
      ));
    });

    test("プレイ中に知らせを出すこと", () => {
      const { isStuck } = result.current;

      expect(isStuck).toBe(true);
    });
  });

  describe("組札を増やせなくなる手を打った場合", () => {
    let result: { current: HookResult };

    beforeEach(() => {
      ({ result } = renderPlay(
        restoreSolitairePoolEntry(listSolitairePoolEntries("1")[0]!),
      ));
      selectPiles(result, [{ pile: "stock" }]);
      progressOverride.value = "unreachable";
      selectPiles(result, [{ pile: "waste" }, anyFoundation]);
    });

    test("知らせを出し、直前の手で知らせ始めたと返すこと", () => {
      const { isStuck, becameStuckByLastMove } = result.current;

      expect({ isStuck, becameStuckByLastMove }).toEqual({
        isStuck: true,
        becameStuckByLastMove: true,
      });
    });

    describe("続けて手を打った場合", () => {
      beforeEach(() => {
        selectPiles(result, [{ pile: "stock" }]);
      });

      test("知らせを出したまま、直前の手で知らせ始めたとは返さないこと", () => {
        const { isStuck, becameStuckByLastMove } = result.current;

        expect({ isStuck, becameStuckByLastMove }).toEqual({
          isStuck: true,
          becameStuckByLastMove: false,
        });
      });
    });
  });
});
