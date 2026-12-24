import { act, cleanup, renderHook } from "@testing-library/react";

import { useMake24Play } from "@/games/make-24/play/use-make-24-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text.test-support";
import { createProblemId } from "@/games/problem-id";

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

type HookResult = { current: ReturnType<typeof useMake24Play> };

function renderPlay(): HookResult {
  return renderHook(() => useMake24Play("2", pooled, undefined, problemId))
    .result;
}

/** 数は、まだ使っていない左のボタンから選ぶ。 */
function write(result: HookResult, text: string) {
  const written = result.current.formula.tokens.flatMap((token) =>
    token.kind === "number" ? [token.cardIndex] : [],
  );
  const unusedNumbers = problem.numbers.map((value, index) =>
    written.includes(index) ? null : value,
  );
  for (const token of parseMake24FormulaText(text, unusedNumbers)) {
    act(() => result.current.write({ type: "insert", token }));
  }
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useMake24Play", () => {
  let result: HookResult;

  beforeEach(() => {
    result = renderPlay();
  });

  test("4つ目の数を入れて24になると、書いた式の結果でクリアすること", () => {
    write(result, "(1+11)×(13−11");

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

  test("クリアした後に開き直すと、結果から始めること", () => {
    write(result, "(1+11)×(13−11");
    const { result: finished } = result.current;

    const reopened = renderPlay();

    expect(reopened.current.progress).toBe("result");
    expect(reopened.current.result).toEqual(finished);
  });

  test("できた式を見せ終えると、結果へ進むこと", () => {
    write(result, "(1+11)×(13−11");

    act(() => result.current.completeClearAnimation());

    expect(result.current.progress).toBe("result");
  });

  describe("24以外の値になる式を書いた場合", () => {
    beforeEach(() => {
      write(result, "1+11×13−11");
    });

    test("クリアせずに、式の値を渡すこと", () => {
      expect(result.current.progress).toBe("playing");
      expect(result.current.evaluation).toMatchObject({
        status: "valued",
        value: { numerator: 133, denominator: 1 },
      });
    });

    test("後からかっこを足して24にすると、クリアすること", () => {
      for (const [caret, symbol] of [
        [0, "("],
        [4, ")"],
        [6, "("],
        [10, ")"],
      ] as const) {
        act(() => result.current.write({ type: "move-caret", caret }));
        write(result, symbol);
      }

      expect(result.current.progress).toBe("clearing");
    });

    test("「(」を足しただけでは、閉じる所を選ぶまで答え合わせをしないこと", () => {
      act(() => result.current.write({ type: "move-caret", caret: 0 }));
      write(result, "(");

      expect(result.current.evaluation).toEqual({ status: "incomplete" });
      expect(renderPlay().current.evaluation).toEqual({ status: "incomplete" });
    });

    test("1つ消すと、途中の式に戻ること", () => {
      act(() => result.current.write({ type: "delete" }));

      expect(result.current.evaluation).toEqual({ status: "incomplete" });
    });

    test("盤面を戻すと、式を全部消して回数を数えること", () => {
      act(() => result.current.restart());

      expect(result.current.formula).toEqual({ tokens: [], caret: 0 });
      expect(result.current.canRestart).toBe(false);
      expect(result.current.session.restartCount).toBe(1);
    });

    test("開き直すと、書いた式の続きから始めること", () => {
      const { formula } = result.current;

      expect(renderPlay().current.formula).toEqual(formula);
    });

    test("開き直しても、出た24以外の答えを引き継ぐこと", () => {
      expect(renderPlay().current.session.missedTargetValues).toHaveLength(1);
    });
  });

  test("つながらない字を断るたびに、新しい知らせを出すこと", () => {
    write(result, "+");
    const first = result.current.operation;

    write(result, "+");

    expect(first?.type).toBe("refused");
    expect(result.current.operation?.type).toBe("refused");
    expect(result.current.operation?.id).not.toBe(first?.id);
  });

  test("隣の記号を替えたことを、入れたことと分けて知らせること", () => {
    write(result, "1+");

    write(result, "×");

    expect(result.current.operation).toMatchObject({
      type: "replaced",
      token: { operator: "multiply" },
    });
  });

  test("消した字を知らせること", () => {
    write(result, "1+");

    act(() => result.current.write({ type: "delete" }));

    expect(result.current.operation).toMatchObject({
      type: "deleted",
      token: { operator: "add" },
    });
  });

  test("もう一度遊ぶと、式も回数も始めの状態に戻すこと", () => {
    write(result, "1+11×13−11");

    act(() => result.current.replay());

    expect(result.current.formula.tokens).toEqual([]);
    expect(result.current.session.missedTargetValues).toEqual([]);
  });

  test("続けて打った数字で2けたの数を入れること", () => {
    for (const digit of "13") {
      act(() => result.current.write({ type: "type-digit", digit }));
    }

    expect(result.current.formula.tokens).toEqual([
      { kind: "number", cardIndex: 3, value: 13 },
    ]);
  });

  describe("記号の後で、どの数か決まらない数字を打った場合", () => {
    beforeEach(() => {
      write(result, "1+");
      act(() => result.current.write({ type: "type-digit", digit: "1" }));
    });

    test("式に入れずに、打ちかけの数字として渡すこと", () => {
      expect(result.current.formula.tokens).toHaveLength(2);
      expect(result.current.pendingDigits).toBe("1");
    });

    test("1つ消すと、式を変えずに打ちかけの数字を取り消すこと", () => {
      act(() => result.current.write({ type: "delete" }));

      expect(result.current.formula.tokens).toHaveLength(2);
      expect(result.current.pendingDigits).toBeNull();
    });
  });
});
