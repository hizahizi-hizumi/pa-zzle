import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemSeed } from "@/games/problem-seed";
import {
  _private,
  type SolitaireOperation,
  useSolitairePlay,
} from "@/games/solitaire/play/use-solitaire-play";
import {
  listSolitairePoolEntries,
  restoreSolitairePoolEntry,
} from "@/games/solitaire/problem/problem-pool";
import type { SolitairePile } from "@/games/solitaire/puzzle/pile-selection";
import type {
  SolitaireMove,
  SolitaireSource,
  SolitaireTransfer,
} from "@/games/solitaire/puzzle/rules";
import { createSolitaireInitialState } from "@/games/solitaire/puzzle/state";
import {
  applySolitaireSessionMove,
  createSolitaireSession,
  type SolitaireSession,
} from "@/games/solitaire/session/session";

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

const { initialSeed, otherSeed } = vi.hoisted(() => ({
  initialSeed: "use-solitaire-play-a",
  otherSeed: "use-solitaire-play-b",
}));

// 問題選択自体はproblem-selectionのテストに任せ、ここでは選択結果を固定する。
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
});

const { createPlayState, solitairePlayStateCodec } = _private;

type HookResult = { current: ReturnType<typeof useSolitairePlay> };

function column(columnIndex: number): SolitairePile & SolitaireSource {
  return { pile: "column", columnIndex };
}

const anyFoundation: SolitairePile = { pile: "foundation", suit: "spades" };

// レベル1 の先頭の配り方の列3 は K♣ 6♣ K♦、列4 は 4♥ 5♠ 2♥ 5♦ で、山札の最初の札は A♣。
const pooled = restoreSolitairePoolEntry(listSolitairePoolEntries("1")[0]!);
const problemId = createProblemId(pooled.identity);
const dealtState = createSolitaireInitialState(
  pooled.problem.columns,
  pooled.problem.stock,
);
const draw: SolitaireMove = { kind: "draw" };
const wasteToFoundation: SolitaireMove = {
  kind: "transfer",
  source: { pile: "waste" },
  destination: { pile: "foundation" },
  cardCount: 1,
};
const dealtSession = createSolitaireSession(pooled.problem, 1_000);
const drawnSession = applySolitaireSessionMove(dealtSession, draw, 2_000);
const clubAceSentSession = applySolitaireSessionMove(
  drawnSession,
  wasteToFoundation,
  3_000,
);

const lastCardSession: SolitaireSession = {
  ...dealtSession,
  puzzleState: {
    columns: [[], [], [], [], [], [], [51]],
    stock: [],
    waste: [],
    foundations: { spades: 13, hearts: 13, diamonds: 13, clubs: 12 },
  },
};
const lastCardColumn: SolitaireSource = { pile: "column", columnIndex: 6 };

// 判定キャッシュが配列の参照をキーにするため、判定を差し替えたテストでも復元時に配列を作り直す。
function renderRestoredPlay(
  session: SolitaireSession,
  {
    selectedSource = null,
    operation = null,
  }: {
    selectedSource?: SolitaireSource | null;
    operation?: SolitaireOperation | null;
  } = {},
): HookResult {
  savePlayState(
    "solitaire",
    problemId,
    {
      ...createPlayState(pooled, session.startedAt),
      session,
      selectedSource,
      operation,
    } satisfies ReturnType<typeof createPlayState>,
    solitairePlayStateCodec,
  );
  return renderHook(() => useSolitairePlay("1", pooled, undefined, problemId))
    .result;
}

describe("useSolitairePlay", () => {
  describe("始めた盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      ({ result } = renderHook(() => useSolitairePlay("1", pooled)));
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
      act(() => result.current.selectPile(column(2)));
      const { selectedSource, operation } = result.current;

      expect(selectedSource).toEqual(column(2));
      expect(operation).toMatchObject({
        type: "source-selected",
      });
    });

    test("山札を押すと1枚めくって捨て札に置くこと", () => {
      act(() => result.current.selectPile({ pile: "stock" }));
      const { state: currentState } = result.current;

      expect(currentState.waste).toHaveLength(1);
      expect(currentState.stock).toHaveLength(23);
    });
  });

  describe("列を置き元に選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(dealtSession, { selectedSource: column(2) });
    });

    test("選んだ列をもう一度押すと選ぶのをやめること", () => {
      act(() => result.current.selectPile(column(2)));
      const { selectedSource, operation } = result.current;

      expect(selectedSource).toBeNull();
      expect(operation).toMatchObject({
        type: "source-deselected",
      });
    });

    test("置けない所を押すと盤面を変えずに、置けないことを知らせること", () => {
      const before = result.current.state;

      act(() => result.current.selectPile(column(3)));
      const { state: currentState, selectedSource, operation } = result.current;

      expect(currentState).toBe(before);
      expect(selectedSource).toEqual(column(2));
      expect(operation).toMatchObject({
        type: "invalid",
        pile: column(3),
      });
    });
  });

  describe("捨て札を置き元に選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(drawnSession, {
        selectedSource: { pile: "waste" },
      });
    });

    test("組札を押すと札を組札へ置き、選んだ置き元を消すこと", () => {
      act(() => result.current.selectPile(anyFoundation));
      const {
        state: currentState,
        selectedSource,
        moveCount,
        operation,
      } = result.current;

      expect(currentState.foundations.clubs).toBe(1);
      expect(selectedSource).toBeNull();
      expect(moveCount).toBe(2);
      expect(operation).toMatchObject({
        type: "moved",
        isClearingMove: false,
      });
    });
  });

  describe("組札へ運んでから山札をめくった盤面の場合", () => {
    const drawnAgainSession = applySolitaireSessionMove(
      clubAceSentSession,
      draw,
      4_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(drawnAgainSession);
    });

    test("待ったで直前の手を1つ戻し、山札を押した手は取り消した手に数えないこと", () => {
      act(() => result.current.undo());
      const {
        state: currentState,
        session: currentSession,
        retractedMoveCount,
      } = result.current;

      expect(currentState.waste).toHaveLength(0);
      expect(currentState.foundations.clubs).toBe(1);
      expect(currentSession.undoCount).toBe(1);
      expect(retractedMoveCount).toBe(0);
    });

    test("盤面を戻すと配った直後の盤面に戻り、なくなった組札へ運ぶ手を取り消した手に数えること", () => {
      act(() => result.current.restart());
      const {
        state: currentState,
        canRestart,
        retractedMoveCount,
      } = result.current;

      expect(currentState).toEqual(dealtState);
      expect(canRestart).toBe(false);
      expect(retractedMoveCount).toBe(1);
    });
  });

  describe("最後の1枚を置き元に選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastCardSession, {
        selectedSource: lastCardColumn,
      });
    });

    test("組札へ置くとクリアして完成演出の段へ進み、問題集の作業の量で取り消した手の無い結果を作ること", () => {
      act(() => result.current.selectPile(anyFoundation));
      const {
        status,
        progress,
        isStuck,
        operation,
        result: playResult,
      } = result.current;

      expect({ status, progress, isStuck }).toEqual({
        status: "cleared",
        progress: "clearing",
        isStuck: false,
      });
      expect(operation).toMatchObject({ isClearingMove: true });
      expect(playResult).toMatchObject({
        retractedMoveCount: 0,
        workload: pooled.workload,
      });
    });
  });

  describe("クリアした盤面を読み戻した場合", () => {
    const clearedSession = applySolitaireSessionMove(
      lastCardSession,
      {
        kind: "transfer",
        source: lastCardColumn,
        destination: { pile: "foundation" },
        cardCount: 1,
      },
      9_000,
    );
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clearedSession);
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
        problemId,
        status: "playing",
        state: dealtState,
        moveCount: 0,
      });
    });
  });

  describe("seed で問題を選んで始めた場合", () => {
    const other = restoreSolitairePoolEntry(listSolitairePoolEntries("2")[0]!);
    let result: HookResult;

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
        state: dealtState,
        progress: "playing",
      });
    });

    test("別の問題では、今の問題を避けて選んだ問題を配った直後の盤面で始めること", () => {
      act(() => result.current.startNewProblem());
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

  describe("置けない所を押した知らせを残して、再読み込みで同じ問題へ戻った場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(clubAceSentSession, {
        selectedSource: column(2),
        operation: { id: 4, type: "invalid", pile: column(3) },
      });
    });

    test("盤面と選んだ置き元を引き継ぎ、直前の操作の知らせは引き継がないこと", () => {
      const { state, moveCount, selectedSource, operation } = result.current;

      expect({ state, moveCount, selectedSource, operation }).toEqual({
        state: clubAceSentSession.puzzleState,
        moveCount: 2,
        selectedSource: column(2),
        operation: null,
      });
    });
  });

  describe("札を移した手の項目が足りない内容を保存していた場合", () => {
    let result: HookResult;

    beforeEach(() => {
      const { cardCount: _cardCount, ...moveWithoutCardCount } =
        wasteToFoundation as SolitaireTransfer;
      result = renderRestoredPlay({
        ...clubAceSentSession,
        history: clubAceSentSession.history.map((step) =>
          step.move.kind === "transfer"
            ? { ...step, move: moveWithoutCardCount as SolitaireTransfer }
            : step,
        ),
      });
    });

    test("保存した内容を使わず、始めた盤面から始めること", () => {
      const { state, moveCount } = result.current;

      expect({ state, moveCount }).toEqual({ state: dealtState, moveCount: 0 });
    });
  });

  describe("どの手順でも組札を増やせない盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      progressOverride.value = "unreachable";
      result = renderRestoredPlay(dealtSession);
    });

    test("プレイ中に知らせを出すこと", () => {
      const { isStuck } = result.current;

      expect(isStuck).toBe(true);
    });

    test("続けて手を打つと、知らせを出したまま、直前の手で知らせ始めたとは返さないこと", () => {
      act(() => result.current.selectPile({ pile: "stock" }));
      const { isStuck, becameStuckByLastMove } = result.current;

      expect({ isStuck, becameStuckByLastMove }).toEqual({
        isStuck: true,
        becameStuckByLastMove: false,
      });
    });
  });

  describe("組札を増やせなくなる手の置き元を選んだ盤面の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(drawnSession, {
        selectedSource: { pile: "waste" },
      });
      progressOverride.value = "unreachable";
    });

    test("手を打つと知らせを出し、直前の手で知らせ始めたと返すこと", () => {
      act(() => result.current.selectPile(anyFoundation));
      const { isStuck, becameStuckByLastMove } = result.current;

      expect({ isStuck, becameStuckByLastMove }).toEqual({
        isStuck: true,
        becameStuckByLastMove: true,
      });
    });
  });
});
