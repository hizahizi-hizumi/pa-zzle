import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text.test-support";
import {
  canRestartMake24Session,
  createMake24Session,
  getMake24SessionResult,
  type Make24Session,
  restartMake24Session,
  writeMake24SessionFormula,
} from "@/games/make-24/session/session";

const startedAt = 1_000;
const clearedAt = 31_000;
const numbers = [2, 5, 7, 10];

function createFormula(text: string): Make24Formula {
  const tokens = parseMake24FormulaText(text, numbers);
  return { tokens, caret: tokens.length };
}

function writeAll(
  session: Make24Session,
  texts: readonly string[],
): Make24Session {
  return texts.reduce(
    (current, text) =>
      writeMake24SessionFormula(current, createFormula(text), clearedAt),
    session,
  );
}

const initial = createMake24Session({ numbers }, startedAt);
const writing = writeAll(initial, ["2+10"]);
const missed = writeAll(initial, ["2+10×7−5"]);
const cleared = writeAll(initial, ["(2+10)×(7−5"]);

describe("createMake24Session", () => {
  test("空の式で始めること", () => {
    const { status, puzzleState } = initial;

    expect(status).toBe("playing");
    expect(puzzleState).toEqual({ tokens: [], caret: 0 });
  });

  test("問題として成り立たない数の組を拒否すること", () => {
    const act = () => createMake24Session({ numbers: [2, 5, 7] }, startedAt);

    expect(act).toThrow(RangeError);
  });
});

describe("writeMake24SessionFormula", () => {
  test("4つの数を使い切った式が24になると、その時刻でクリアにすること", () => {
    const { status, clearedAt: finishedAt } = cleared;

    expect(status).toBe("cleared");
    expect(finishedAt).toBe(clearedAt);
  });

  test("途中の値が24でも、数が残っていればプレイを続けること", () => {
    const session = writeAll(createMake24Session({ numbers }, startedAt), [
      "2×7+10",
    ]);

    expect(session.status).toBe("playing");
    expect(session.missedTargetCount).toBe(0);
  });

  const missCases = [
    ["24以外の値になる", ["2+10×7−5"], 1],
    ["0で割る", ["10÷(7−5−2"], 1],
    ["消して別の計算に書き直した", ["2+10×7−5", "2+10×7−", "2+10×7+5"], 2],
    ["24以外のまま記号を替えた", ["2+10×7−5", "2+10×7+5"], 1],
    ["消して同じ計算を書き直した", ["2+10×7−5", "2+10×7−", "2+10×7−5"], 2],
    [
      "24以外のまま、かっこを足した",
      ["2+10×7−5", "(2+10×7−5", "(2+10)×7−5"],
      1,
    ],
    ["読めない形になっただけの", ["2+10×7 5"], 0],
    ["数が残っている", ["2+10×7"], 0],
  ] as const;

  test.each(missCases)(
    "%s 式では、24以外の答えを数えること",
    (_, texts, count) => {
      const session = writeAll(initial, texts);

      expect(session.missedTargetCount).toBe(count);
    },
  );

  test("入力位置だけを動かしても、24以外の答えを数え直さないこと", () => {
    const moved = writeMake24SessionFormula(
      missed,
      { ...missed.puzzleState, caret: 0 },
      clearedAt,
    );

    expect(moved.missedTargetCount).toBe(1);
    expect(moved.puzzleState.caret).toBe(0);
  });

  test("クリア後の式は受け付けないこと", () => {
    const written = writeAll(cleared, ["2+10"]);

    expect(written).toBe(cleared);
  });
});

describe("restartMake24Session", () => {
  test("式を全部消し、24以外の答えの回数を引き継いで回数を数えること", () => {
    const restarted = restartMake24Session(missed);

    expect(restarted).toEqual({
      ...initial,
      missedTargetCount: 1,
      restartCount: 1,
    });
  });

  const unchangedCases = [
    ["空の式", initial],
    ["クリア後の式", cleared],
  ] as const;

  test.each(unchangedCases)("%s では何もしないこと", (_, session) => {
    const restarted = restartMake24Session(session);

    expect(restarted).toBe(session);
  });
});

describe("canRestartMake24Session", () => {
  const cases = [
    ["空の式", initial, false],
    ["書きかけの式", writing, true],
    ["24以外になった式", missed, true],
    ["クリア後の式", cleared, false],
  ] as const;

  test.each(cases)("%s で戻せるかを返すこと", (_, session, expected) => {
    expect(canRestartMake24Session(session)).toBe(expected);
  });
});

describe("getMake24SessionResult", () => {
  test("クリア時刻までの時間と、書いた式と回数を返すこと", () => {
    const session = writeAll(restartMake24Session(missed), ["(2+10)×(7−5)"]);

    const result = getMake24SessionResult(session);

    expect(result).toEqual({
      expression: {
        kind: "operation",
        left: {
          kind: "operation",
          left: { kind: "number", value: 2 },
          operator: "add",
          right: { kind: "number", value: 10 },
        },
        operator: "multiply",
        right: {
          kind: "operation",
          left: { kind: "number", value: 7 },
          operator: "subtract",
          right: { kind: "number", value: 5 },
        },
      },
      elapsedMs: 30_000,
      missedTargetCount: 1,
      restartCount: 1,
    });
  });

  test("クリア前には null を返すこと", () => {
    const result = getMake24SessionResult(missed);

    expect(result).toBeNull();
  });
});
