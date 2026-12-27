import { createProblemId } from "@pa-zzle/shared/problem-id";
import { act, cleanup, renderHook } from "@testing-library/react";
import { _private, useMake24Play } from "@/games/make-24/play/use-make-24-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import {
  createMake24Session,
  type Make24Session,
  writeMake24SessionFormula,
} from "@/games/make-24/session/session";
import { savePlayState } from "@/games/play-state-persistence";

const { createPlayState } = _private;
type PlayState = ReturnType<typeof createPlayState>;

const problem = { numbers: [1, 11, 11, 13] };
const pooled = {
  problem,
  identity: createMake24ProblemIdentity(problem),
  workload: {
    formStage: 2,
    averageFirstCalculationMisses: 4,
    writtenTokenCount: 11,
  },
} as const;
const problemId = createProblemId(pooled.identity);
const startedAt = 1_000;

/** `|` は入力位置で、無ければ末尾にする。 */
function createFormula(
  text: string,
  awaitsClose?: Make24Formula["awaitsClose"],
): Make24Formula {
  const [beforeCaret = ""] = text.split("|");
  return {
    tokens: parseMake24FormulaText(text.replace("|", " "), problem.numbers),
    caret: parseMake24FormulaText(beforeCaret).length,
    ...(awaitsClose && { awaitsClose }),
  };
}

function createWrittenSession(
  text: string,
  awaitsClose?: Make24Formula["awaitsClose"],
): Make24Session {
  return writeMake24SessionFormula(
    createMake24Session(problem, startedAt),
    createFormula(text, awaitsClose),
    startedAt + 30_000,
  );
}

type HookResult = { current: ReturnType<typeof useMake24Play> };

function renderPlay(): HookResult {
  return renderHook(() => useMake24Play("2", pooled, undefined, problemId))
    .result;
}

function renderRestoredPlay(state: Partial<PlayState>): HookResult {
  savePlayState("make-24", problemId, {
    ...createPlayState(pooled, startedAt),
    ...state,
  } satisfies PlayState);
  return renderPlay();
}

function insert(result: HookResult, text: string) {
  const [token] = parseMake24FormulaText(text, problem.numbers);
  act(() => result.current.write({ type: "insert", token: token! }));
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useMake24Play", () => {
  let result: HookResult;

  describe("何も書いていない場合", () => {
    beforeEach(() => {
      result = renderPlay();
    });

    test("入れた字を式に加え、開き直しても残すこと", () => {
      insert(result, "11");

      const reopened = renderPlay();

      expect(reopened.current.formula).toMatchObject(createFormula("11"));
    });
  });

  describe("最後の1つを入れると24になる式を書いた場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("(1+11)×(13−"),
      });
    });

    test("書いた式の結果でクリアすること", () => {
      act(() =>
        result.current.write({
          type: "insert",
          token: { kind: "number", cardIndex: 2, value: 11 },
        }),
      );

      expect(result.current.progress).toBe("clearing");
      expect(result.current.result).toMatchObject({
        missedTargetCount: 0,
        expression: {
          operator: "multiply",
          left: { operator: "add" },
          right: { operator: "subtract" },
        },
      });
    });
  });

  describe("24の式を書き上げた場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("(1+11)×(13−11", true),
      });
      insert(result, ")");
    });

    test("できた式を見せ終えると、結果へ進むこと", () => {
      act(() => result.current.completeClearAnimation());

      expect(result.current.progress).toBe("result");
    });

    test("開き直すと、同じ結果から始めること", () => {
      const reopened = renderPlay();

      expect(reopened.current.progress).toBe("result");
      expect(reopened.current.result).toEqual(result.current.result);
    });
  });

  describe("24以外の値になる式を書いた場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("|1+11×13−11"),
      });
    });

    test("クリアせずに、式の値を渡すこと", () => {
      const { progress, evaluation } = result.current;

      expect(progress).toBe("playing");
      expect(evaluation).toMatchObject({
        status: "valued",
        value: { numerator: 133, denominator: 1 },
      });
    });

    test("「(」を足しただけでは、閉じる所を選ぶまで答え合わせをしないこと", () => {
      insert(result, "(");

      expect(result.current.evaluation.status).toBe("awaiting-close");
    });

    test("盤面を戻すと、式を全部消して回数を数えること", () => {
      act(() => result.current.restart());
      const { formula, canRestart, session: restarted } = result.current;

      expect(formula).toEqual({ tokens: [], caret: 0 });
      expect(canRestart).toBe(false);
      expect(restarted.restartCount).toBe(1);
    });

    test("もう一度遊ぶと、式も回数も始めの状態に戻すこと", () => {
      act(() => result.current.replay());
      const { formula, session: replayed } = result.current;

      expect(formula.tokens).toEqual([]);
      expect(replayed.missedTargetValues).toEqual([]);
    });
  });

  describe("閉じる所を選んでいる途中の式を残していた場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("(|1+11×13−11", true),
      });
    });

    test("開き直しても、閉じる所を選ぶまで答え合わせをしないこと", () => {
      const { evaluation } = result.current;

      expect(evaluation.status).toBe("awaiting-close");
    });
  });

  describe("つながらない字を断った知らせがある場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({ operation: { id: 0, type: "refused" } });
    });

    test("また断ると、新しい知らせを出すこと", () => {
      insert(result, "+");
      const { operation } = result.current;

      expect(operation?.type).toBe("refused");
      expect(operation?.id).not.toBe(0);
    });
  });

  describe("4つの数を使い切った式の右端に入力位置がある場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("1+11×13−11"),
      });
    });

    test("1つ消すと、途中の式に戻ること", () => {
      act(() => result.current.write({ type: "delete" }));
      const { evaluation } = result.current;

      expect(evaluation).toEqual({ status: "incomplete" });
    });
  });

  describe("記号で終わる式を書いた場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({ session: createWrittenSession("1+") });
    });

    test("隣の記号を替えたことを、入れたことと分けて知らせること", () => {
      insert(result, "×");
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "replaced",
        token: { operator: "multiply" },
      });
    });

    test("消した字を知らせること", () => {
      act(() => result.current.write({ type: "delete" }));
      const { operation } = result.current;

      expect(operation).toMatchObject({
        type: "deleted",
        token: { operator: "add" },
      });
    });

    test("どの数か決まらない数字は、式に入れずに打ちかけとして渡すこと", () => {
      act(() => result.current.write({ type: "type-digit", digit: "1" }));
      const { formula, pendingDigits } = result.current;

      expect(formula.tokens).toHaveLength(2);
      expect(pendingDigits).toBe("1");
    });
  });

  describe("1けたの数に決まる数字を打った場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("1"),
        digitTyping: { digits: "1", before: createFormula("") },
      });
    });

    test("続けて打った数字で、2けたの数に入れ替えること", () => {
      act(() => result.current.write({ type: "type-digit", digit: "3" }));
      const { formula } = result.current;

      expect(formula.tokens).toEqual([
        { kind: "number", cardIndex: 3, value: 13 },
      ]);
    });
  });

  describe("打ちかけの数字がある場合", () => {
    beforeEach(() => {
      result = renderRestoredPlay({
        session: createWrittenSession("1+"),
        digitTyping: { digits: "1", before: createFormula("1+") },
      });
    });

    test("1つ消すと、式を変えずに打ちかけの数字を取り消すこと", () => {
      act(() => result.current.write({ type: "delete" }));
      const { formula, pendingDigits } = result.current;

      expect(formula.tokens).toHaveLength(2);
      expect(pendingDigits).toBeNull();
    });
  });
});
