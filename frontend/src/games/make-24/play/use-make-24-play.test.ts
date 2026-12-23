import { act, cleanup, renderHook } from "@testing-library/react";

import type { Make24Selection } from "@/games/make-24/play/press";
import { _private, useMake24Play } from "@/games/make-24/play/use-make-24-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import { selectMake24ProblemForDifficulty } from "@/games/make-24/problem-selection";
import type { Make24Combination } from "@/games/make-24/puzzle/transitions";
import {
  combineMake24SessionCards,
  createMake24Session,
  type Make24Session,
} from "@/games/make-24/session/session";
import { savePlayState } from "@/games/play-state-persistence";
import { createProblemId } from "@/games/problem-id";
import { createProblemSeed } from "@/games/problem-seed";

vi.mock("@/games/problem-seed", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/games/problem-seed")>()),
  createProblemSeed: vi.fn(),
}));

type HookResult = { current: ReturnType<typeof useMake24Play> };

const { createPlayState } = _private;

const problem = { numbers: [2, 5, 7, 10] };
const pooled = {
  problem,
  identity: createMake24ProblemIdentity(problem),
  workload: { formStage: 1, averageFirstMoveMisses: 3 },
} as const;
const problemId = createProblemId(pooled.identity);
const startedAt = 1_000;
const initialSeed = "use-make-24-play";

function createSessionAfter(
  combinations: readonly Make24Combination[],
): Make24Session {
  return combinations.reduce(
    (session, combination) =>
      combineMake24SessionCards(session, combination, 2_000).session,
    createMake24Session(pooled.problem, startedAt),
  );
}

/** 7−5＝2 と 2＋10＝12 が残り、12×2 で24になる。 */
const lastPairSession = createSessionAfter([
  { firstIndex: 2, operator: "subtract", secondIndex: 1 },
  { firstIndex: 0, operator: "add", secondIndex: 3 },
]);

/** 2＋5＝7 から 7 を引いた 0 と、10 が残る。 */
const zeroSession = createSessionAfter([
  { firstIndex: 0, operator: "add", secondIndex: 1 },
  { firstIndex: 1, operator: "subtract", secondIndex: 2 },
]);

function renderRestoredPlay(
  session: Make24Session,
  selection: Make24Selection | null,
): HookResult {
  savePlayState("make-24", problemId, {
    ...createPlayState(pooled, startedAt),
    session,
    selection,
  } satisfies ReturnType<typeof createPlayState>);
  return renderHook(() => useMake24Play("1", pooled, undefined, problemId))
    .result;
}

function readValues({ cards }: HookResult["current"]) {
  return cards.map((card) => card?.value.numerator ?? null);
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.mocked(createProblemSeed).mockReset();
});

describe("useMake24Play", () => {
  describe("難易度だけを渡した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      vi.mocked(createProblemSeed).mockReturnValueOnce(initialSeed);
      ({ result } = renderHook(() => useMake24Play("3")));
    });

    test("seed で問題集から選んだ問題を、何も選んでいない4枚の札で始めること", () => {
      const { problemIdentity, cards, selection, progress } = result.current;

      expect(problemIdentity).toEqual(
        selectMake24ProblemForDifficulty("3", initialSeed).identity,
      );
      expect(cards.every((card) => card !== null)).toBe(true);
      expect(selection).toBeNull();
      expect(progress).toBe("playing");
    });
  });

  describe("札と記号を選んだ途中のプレイを開き直した場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(
        createMake24Session(pooled.problem, startedAt),
        { cardIndex: 2, operator: "subtract" },
      );
    });

    test("選びを引き継ぐこと", () => {
      const { selection } = result.current;

      expect(selection).toEqual({ cardIndex: 2, operator: "subtract" });
    });

    test("別の札を押すと2枚を合わせ、できた札を選んだまま知らせること", () => {
      act(() => result.current.pressCard(1));

      expect(readValues(result.current)).toEqual([2, 2, null, 10]);
      expect(result.current.selection).toEqual({
        cardIndex: 1,
        operator: null,
        automatic: true,
      });
      expect(result.current.operation).toMatchObject({
        type: "combined",
        firstIndex: 2,
        secondIndex: 1,
      });
    });

    test("計算の後、できた札を押すと選んだままで、もう一度押すと外れること", () => {
      act(() => result.current.pressCard(1));
      act(() => result.current.pressCard(1));
      const kept = result.current.selection;
      act(() => result.current.pressCard(1));

      expect(kept).toEqual({ cardIndex: 1, operator: null });
      expect(result.current.selection).toBeNull();
    });

    test("記号を押すと、選んでいる記号を替えること", () => {
      act(() => result.current.pressOperator("add"));

      expect(result.current.selection).toEqual({
        cardIndex: 2,
        operator: "add",
      });
    });
  });

  describe("何も選んでいない場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastPairSession, null);
    });

    test("記号を押すと、先に札を選ぶことだけを知らせること", () => {
      act(() => result.current.pressOperator("add"));

      expect(result.current.operation).toMatchObject({ type: "card-missing" });
      expect(result.current.selection).toBeNull();
    });
  });

  describe("0の札で割ろうとしている場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(zeroSession, {
        cardIndex: 3,
        operator: "divide",
      });
    });

    test("0の札を押すと、不成立だけを知らせて盤面と選びを変えないこと", () => {
      act(() => result.current.pressCard(2));

      expect(result.current.operation).toMatchObject({
        type: "division-by-zero",
        firstIndex: 3,
        secondIndex: 2,
      });
      expect(result.current.session).toEqual(zeroSession);
      expect(result.current.selection).toEqual({
        cardIndex: 3,
        operator: "divide",
      });
    });
  });

  describe("最後の2枚を合わせる前の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastPairSession, {
        cardIndex: 3,
        operator: "multiply",
      });
    });

    test("24になる札を押すと、クリアして完成演出へ進み、結果を作ること", () => {
      act(() => result.current.pressCard(1));
      const {
        status,
        progress,
        selection,
        result: playResult,
      } = result.current;

      expect(status).toBe("cleared");
      expect(progress).toBe("clearing");
      expect(selection).toBeNull();
      expect(playResult?.combinationCount).toBe(3);
    });

    test("選びを外すと、盤面を変えずに札と記号の両方を外すこと", () => {
      act(() => result.current.clearSelection());

      expect(result.current.selection).toBeNull();
      expect(result.current.session).toEqual(lastPairSession);
    });

    test("待ったで1手前の盤面に戻し、その手の1つ目の札だけを選んでおくこと", () => {
      act(() => result.current.undo());

      expect(readValues(result.current)).toEqual([2, 2, null, 10]);
      expect(result.current.selection).toEqual({
        cardIndex: 0,
        operator: null,
        automatic: true,
      });
    });

    test("待ったの後、選ばれた札から押し直しても、続けて記号と別の札で合わせられること", () => {
      act(() => result.current.undo());
      act(() => result.current.pressCard(0));
      act(() => result.current.pressOperator("add"));
      act(() => result.current.pressCard(1));

      expect(readValues(result.current)).toEqual([null, 4, null, 10]);
    });

    test("盤面を戻すで最初の4枚に戻し、選びを外すこと", () => {
      act(() => result.current.restart());

      expect(readValues(result.current)).toEqual([2, 5, 7, 10]);
      expect(result.current.selection).toBeNull();
      expect(result.current.session.restartCount).toBe(1);
    });

    test("リセットで同じ問題を新しいプレイとして始めること", () => {
      act(() => result.current.replay());

      expect(readValues(result.current)).toEqual([2, 5, 7, 10]);
      expect(result.current.selection).toBeNull();
      expect(result.current.session.combinationCount).toBe(0);
      expect(result.current.startedAt).not.toBe(startedAt);
    });
  });

  describe("完成演出の間の場合", () => {
    let result: HookResult;

    beforeEach(() => {
      result = renderRestoredPlay(lastPairSession, {
        cardIndex: 3,
        operator: "multiply",
      });
      act(() => result.current.pressCard(1));
    });

    test("待ったと盤面を戻すを受け付けないこと", () => {
      act(() => {
        result.current.undo();
        result.current.restart();
      });

      expect(result.current.status).toBe("cleared");
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRestart).toBe(false);
    });

    test("完成演出を終えると結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());

      expect(result.current.progress).toBe("result");
    });
  });
});
