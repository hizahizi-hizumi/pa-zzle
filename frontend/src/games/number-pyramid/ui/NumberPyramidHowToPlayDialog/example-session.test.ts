import {
  createNumberPyramidExampleSession,
  judgeNumberPyramidExampleBase,
  judgeNumberPyramidExampleSums,
  type NumberPyramidExampleBoard,
  pressNumberPyramidExample,
} from "@/games/number-pyramid/ui/NumberPyramidHowToPlayDialog/example-session";

const clueRows = [".", ". .", "4 . ."] as const;

function createSession(rows: NumberPyramidExampleBoard["rows"]) {
  return createNumberPyramidExampleSession({ rows, clueRows });
}

const writingSession = pressNumberPyramidExample(
  pressNumberPyramidExample(
    { sessions: [createSession([".", "5 4", "4 1 3"])], inputMode: "value" },
    { kind: "cell", board: 0, cellIndex: 5 },
  ).state,
  { kind: "digit", digit: 1 },
).state.sessions[0]!;

describe("judgeNumberPyramidExampleSums", () => {
  const cases = [
    [
      "全部のマスが足し算に合う",
      createSession(["9", "5 4", "4 1 3"]),
      { verdict: "allowed", reason: "5＋4＝9" },
    ],
    [
      "いちばん上が合わない",
      createSession(["8", "5 4", "4 1 3"]),
      { verdict: "disallowed", reason: "5＋4＝9" },
    ],
    [
      "途中の段が合わない",
      createSession([".", "6 4", "4 1 3"]),
      { verdict: "disallowed", reason: "4＋1＝5" },
    ],
    [
      "空いたマスがある",
      createSession([".", ". .", "4 1 ."]),
      { verdict: "incomplete", reason: null },
    ],
    [
      "桁の足りない数を書いている",
      writingSession,
      { verdict: "incomplete", reason: null },
    ],
  ] as const;

  test.each(cases)("%s盤の判定とわけを返すこと", (_, session, expected) => {
    const judged = judgeNumberPyramidExampleSums(session);

    expect(judged).toMatchObject(expected);
  });
});

describe("judgeNumberPyramidExampleBase", () => {
  const cases = [
    [
      "全部違う数の",
      createSession([".", ". .", "4 1 3"]),
      { verdict: "allowed", reason: null, otherRuleReason: null },
    ],
    [
      "同じ数がある",
      createSession([".", ". .", "4 1 4"]),
      { verdict: "disallowed", reason: "4が2つ", otherRuleReason: null },
    ],
    [
      "空いたマスがある",
      createSession([".", ". .", "4 1 ."]),
      { verdict: "incomplete", reason: null, otherRuleReason: null },
    ],
    [
      "全部違う数で、足し算が合わない",
      createSession([".", "7 .", "4 1 3"]),
      {
        verdict: "allowed",
        reason: null,
        otherRuleReason: "足し算が合っていない",
      },
    ],
    [
      "同じ数があり、足し算も合わない",
      createSession([".", "7 .", "4 1 4"]),
      { verdict: "disallowed", reason: "4が2つ", otherRuleReason: null },
    ],
  ] as const;

  test.each(cases)("%s盤の判定とわけを返すこと", (_, session, expected) => {
    const judged = judgeNumberPyramidExampleBase(session);

    expect(judged).toEqual(expected);
  });
});
