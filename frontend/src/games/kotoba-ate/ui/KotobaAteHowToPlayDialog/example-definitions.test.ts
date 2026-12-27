import { difficultyLevels } from "@/games/difficulty";
import { kotobaAteHowToPlayWords } from "@/games/kotoba-ate/problem/guide-examples";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { listKotobaAtePoolEntries } from "@/games/kotoba-ate/problem/problem-pool";
import {
  isKotobaAteExhausted,
  isKotobaAteSolved,
  KOTOBA_ATE_GUESS_LIMIT,
  markKotobaAteWord,
  readKotobaAteDraftWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  createTouchableExampleState,
  performExampleStep,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import {
  anySequenceRuleExample,
  exhaustedFigure,
  goalFigure,
  howToPlayExamples,
  kanaFormRuleExamples,
  markRuleExample,
  rejectedRuleExamples,
  repeatedKanaRuleExamples,
  startRuleExamples,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";

function markDraft({
  problem,
  draft,
}: (typeof howToPlayExamples)[number]): string[] {
  return markKotobaAteWord(draft, problem.answer);
}

/** 手がかりのとおりに押す途中で、すべての場所に文字がそろう並び。 */
function listFilledWords(
  example: (typeof howToPlayExamples)[number],
): string[] {
  const states = [createTouchableExampleState(example)];
  for (const [index, step] of example.steps.entries()) {
    states.push(performExampleStep(states[index]!, step, index));
  }
  return states
    .map(({ session }) =>
      readKotobaAteDraftWord(example.problem, session.puzzleState),
    )
    .filter((word) => word !== null);
}

describe("遊び方の例の言葉", () => {
  const problems = [goalFigure, exhaustedFigure, ...howToPlayExamples].map(
    ({ problem }) => problem,
  );

  test("どの例も、本番の問題として成り立つこと", () => {
    const act = () => problems.forEach(assertKotobaAteProblem);

    expect(act).not.toThrow();
  });

  test("本番の問題と同じく、末尾の文字を開けて始める例が無いこと", () => {
    const openedAtEnd = problems.filter(
      ({ answer, openedIndex }) => openedIndex === answer.length - 1,
    );

    expect(openedAtEnd).toEqual([]);
  });

  test("問題集に出さない言葉の一覧と、図に出る言葉が一致すること", () => {
    const shownWords = [
      ...goalFigure.guesses,
      ...exhaustedFigure.guesses,
      ...howToPlayExamples.flatMap((example) => [
        example.problem.answer,
        ...example.guesses,
        ...listFilledWords(example),
      ]),
    ];

    expect(new Set(shownWords)).toEqual(new Set(kotobaAteHowToPlayWords));
  });
});

describe("始まりの例", () => {
  test("文に書いたレベルごとの長さと例の言葉の長さが、問題集と一致すること", () => {
    const lengths = difficultyLevels.map(({ id }) => [
      ...new Set(
        listKotobaAtePoolEntries(id).map(({ answer }) => answer.length),
      ),
    ]);

    expect(lengths).toEqual([[4], [4], [5], [6], [7]]);
    expect(
      startRuleExamples.map(({ problem }) => problem.answer.length),
    ).toEqual([4, 7]);
  });
});

describe("goalFigure", () => {
  test("本番の回数の中で答えに着くこと", () => {
    const solved = isKotobaAteSolved(goalFigure.problem, {
      guesses: goalFigure.guesses,
    });

    expect(solved).toBe(true);
    expect(goalFigure.guesses.length).toBeLessThanOrEqual(
      KOTOBA_ATE_GUESS_LIMIT,
    );
  });
});

describe("exhaustedFigure", () => {
  test("本番の判定で回数切れになること", () => {
    const exhausted = isKotobaAteExhausted(exhaustedFigure.problem, {
      guesses: exhaustedFigure.guesses,
    });

    expect(exhausted).toBe(true);
  });
});

describe("ルールの例", () => {
  test("印の意味の例に、3つの印がすべて出ること", () => {
    const marks = new Set(markDraft(markRuleExample));

    expect(marks).toEqual(new Set(["exact", "elsewhere", "absent"]));
  });

  test("同じ文字の例で、答えにある数だけ、薄くない印が付くこと", () => {
    const includedCounts = repeatedKanaRuleExamples.map(
      (example) =>
        markDraft(example).filter(
          (mark, index) => example.draft[index] === "う" && mark !== "absent",
        ).length,
    );

    expect(includedCounts).toEqual([1, 2]);
  });

  test("別の文字の例で、「こ」は入っておらず「ご」は入っていること", () => {
    const marks = kanaFormRuleExamples.map((example) => markDraft(example)[2]);

    expect(marks).toEqual(["absent", "exact"]);
  });

  test("意味の無い並びの例は、「う」と「し」が入っていると分かること", () => {
    const { draft, problem } = anySequenceRuleExample;

    const foundKana = markDraft(anySequenceRuleExample).flatMap(
      (mark, index) =>
        mark === "absent" || index === problem.openedIndex
          ? []
          : [draft[index]],
    );

    expect(foundKana).toEqual(["う", "し"]);
  });

  test("決定できない例は、文字が足りないことと、前と同じ並びであることで断られること", () => {
    const reasons = rejectedRuleExamples.map((example) => {
      const { operation } = performExampleStep(
        createTouchableExampleState(example),
        { type: "submit" },
        1,
      );
      return operation?.type === "rejected" ? operation.reason : null;
    });

    expect(reasons).toEqual(["incomplete", "repeated"]);
  });
});
