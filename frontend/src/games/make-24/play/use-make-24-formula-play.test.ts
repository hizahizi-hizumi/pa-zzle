import { act, cleanup, renderHook } from "@testing-library/react";

import { useMake24FormulaPlay } from "@/games/make-24/play/use-make-24-formula-play";
import { createMake24ProblemIdentity } from "@/games/make-24/problem/problem";
import type { Make24FormulaToken } from "@/games/make-24/puzzle/formula";
import { createProblemId } from "@/games/problem-id";

const problem = { numbers: [1, 11, 11, 13] };
const pooled = {
  problem,
  identity: createMake24ProblemIdentity(problem),
  workload: { formStage: 2, averageFirstMoveMisses: 4 },
} as const;
const problemId = createProblemId(pooled.identity);

const symbolTokens: Record<string, Make24FormulaToken> = {
  "+": { kind: "operator", operator: "add" },
  "−": { kind: "operator", operator: "subtract" },
  "×": { kind: "operator", operator: "multiply" },
  "(": { kind: "open" },
  ")": { kind: "close" },
};

type HookResult = { current: ReturnType<typeof useMake24FormulaPlay> };

function renderPlay(): HookResult {
  return renderHook(() => useMake24FormulaPlay("2", pooled, problemId)).result;
}

/** 数は、まだ使っていない左のボタンから選ぶ。 */
function write(result: HookResult, text: string) {
  for (const part of text.match(/\d+|\D/g) ?? []) {
    act(() => {
      const used = result.current.formula.tokens.flatMap((token) =>
        token.kind === "number" ? [token.cardIndex] : [],
      );
      const cardIndex = problem.numbers.findIndex(
        (value, index) => String(value) === part && !used.includes(index),
      );
      result.current.insertToken(
        symbolTokens[part] ?? {
          kind: "number",
          cardIndex,
          value: Number(part),
        },
      );
    });
  }
}

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("useMake24FormulaPlay", () => {
  let result: HookResult;

  beforeEach(() => {
    result = renderPlay();
  });

  test("4つ目の数を入れて24になると、書いた式の結果でクリアすること", () => {
    write(result, "(1+11)×(13−11");

    expect(result.current.progress).toBe("clearing");
    expect(result.current.result).toMatchObject({
      combinationCount: 3,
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
      ] as const) {
        act(() => result.current.moveCaret(caret));
        write(result, symbol);
      }

      expect(result.current.progress).toBe("clearing");
    });

    test("1つ消すと、途中の式に戻ること", () => {
      act(() => result.current.deleteToken());

      expect(result.current.evaluation).toEqual({ status: "incomplete" });
    });

    test("盤面を戻すと、式を全部消すこと", () => {
      act(() => result.current.restart());

      expect(result.current.formula).toEqual({ tokens: [], caret: 0 });
      expect(result.current.canRestart).toBe(false);
    });

    test("開き直すと、書いた式の続きから始めること", () => {
      const { formula } = result.current;

      expect(renderPlay().current.formula).toEqual(formula);
    });
  });

  test("つながらない字を断るたびに、新しい知らせを出すこと", () => {
    write(result, "+");
    const firstRefusal = result.current.refusal;

    write(result, "+");

    expect(firstRefusal).not.toBeNull();
    expect(result.current.refusal?.id).not.toBe(firstRefusal?.id);
  });

  test("続けて打った数字で2けたの数を入れること", () => {
    for (const digit of "13") {
      act(() => result.current.typeDigit(digit));
    }

    expect(result.current.formula.tokens).toEqual([
      { kind: "number", cardIndex: 3, value: 13 },
    ]);
  });

  describe("記号の後で、どの数か決まらない数字を打った場合", () => {
    beforeEach(() => {
      write(result, "1+");
      act(() => result.current.typeDigit("1"));
    });

    test("式に入れずに、打ちかけの数字として渡すこと", () => {
      expect(result.current.formula.tokens).toHaveLength(2);
      expect(result.current.pendingDigits).toBe("1");
    });

    test("1つ消すと、式を変えずに打ちかけの数字を取り消すこと", () => {
      act(() => result.current.deleteToken());

      expect(result.current.formula.tokens).toHaveLength(2);
      expect(result.current.pendingDigits).toBeNull();
    });
  });
});
