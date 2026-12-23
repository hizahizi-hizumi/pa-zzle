import { readFileSync } from "node:fs";
import path from "node:path";
import { difficultyLevels } from "@/games/difficulty";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { listKotobaAtePoolEntries } from "@/games/kotoba-ate/problem/problem-pool";
import {
  isKotobaAteExhausted,
  isKotobaAteSolved,
  KOTOBA_ATE_GUESS_LIMIT,
  markKotobaAteWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  acceptedWordRuleExamples,
  exhaustedFigure,
  goalFigure,
  howToPlayExamples,
  howToPlayWords,
  kanaFormRuleExamples,
  knownWrongWordRuleExample,
  markRuleExample,
  repeatedKanaRuleExamples,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";

const acceptedWords = decodeKotobaAteAcceptedWords(
  readFileSync(
    path.resolve("src/games/kotoba-ate/problem/accepted-words.txt"),
    "utf8",
  ),
);

function markDraft({
  problem,
  draft,
}: (typeof howToPlayExamples)[number]): string[] {
  return markKotobaAteWord(draft, problem.answer);
}

describe("遊び方の例の言葉", () => {
  test("どの例も、本番の問題として成り立つこと", () => {
    const act = () => {
      for (const { problem } of [
        goalFigure,
        exhaustedFigure,
        ...howToPlayExamples,
      ]) {
        assertKotobaAteProblem(problem);
      }
    };

    expect(act).not.toThrow();
  });

  test("入れられるとした言葉だけを、本番の辞書が受け付けること", () => {
    const mismatches = howToPlayExamples.filter(
      ({ draft, draftAccepted }) => acceptedWords.has(draft) !== draftAccepted,
    );

    expect(mismatches).toEqual([]);
  });

  test("ゴールの盤面と回数切れの図の言葉を、本番の辞書が受け付けること", () => {
    const unaccepted = [
      ...goalFigure.guesses,
      ...exhaustedFigure.guesses,
    ].filter((word) => !acceptedWords.has(word));

    expect(unaccepted).toEqual([]);
  });

  test("どの言葉も、問題集の答えにも最初の1語にも使わないこと", () => {
    const pooledWords = new Set(
      difficultyLevels
        .flatMap(({ id }) => listKotobaAtePoolEntries(id))
        .flatMap(({ opener, answer }) => [opener, answer]),
    );

    const pooledExamples = [...howToPlayWords].filter((word) =>
      pooledWords.has(word),
    );

    expect(pooledExamples).toEqual([]);
  });
});

describe("答えになる言葉", () => {
  const poolEntries = difficultyLevels.flatMap(({ id }) =>
    listKotobaAtePoolEntries(id),
  );

  test("カタカナで書く言葉が、答えになることもあること", () => {
    const katakanaAnswers = poolEntries.filter(({ answerSpelling }) =>
      /^[ァ-ヶー]+$/.test(answerSpelling),
    );

    expect(katakanaAnswers.length).toBeGreaterThan(0);
  });

  test("「はなれる」「たのしい」のような形の言葉は、入れられるが答えにはならないこと", () => {
    // 漢字に続く送り仮名が、動詞か形容詞の言い切りで終わる表記。
    const inflectedAnswers = poolEntries.filter(({ answerSpelling }) =>
      /[一-龠々][ぁ-ん]*([うぐすつぬぶむる]|しい)$/.test(answerSpelling),
    );

    expect(acceptedWords.has("はなれる")).toBe(true);
    expect(acceptedWords.has("たのしい")).toBe(true);
    expect(inflectedAnswers).toEqual([]);
  });
});

describe("goalFigure", () => {
  test("本番の回数の中で答えに着くこと", () => {
    const solved = isKotobaAteSolved(goalFigure.problem, {
      guesses: goalFigure.guesses,
      draft: "",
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
      draft: "",
    });

    expect(exhausted).toBe(true);
  });
});

describe("ルールの例", () => {
  test("色の意味の例に、3つの色がすべて出ること", () => {
    const marks = new Set(markDraft(markRuleExample));

    expect(marks).toEqual(new Set(["exact", "elsewhere", "absent"]));
  });

  test("同じ文字の例で、答えにある数だけ色が付くこと", () => {
    const coloredCounts = repeatedKanaRuleExamples.map(
      (example) =>
        markDraft(example).filter(
          (mark, index) => example.draft[index] === "う" && mark !== "absent",
        ).length,
    );

    expect(coloredCounts).toEqual([1, 2]);
  });

  test("別の文字の例で、「こ」には色が付かず「ご」には付くこと", () => {
    const marks = kanaFormRuleExamples.map((example) => markDraft(example)[2]);

    expect(marks).toEqual(["absent", "exact"]);
  });

  test("入れられる言葉の例は、入れられる言葉と入れられない言葉の対であること", () => {
    const accepted = acceptedWordRuleExamples.map(
      ({ draftAccepted }) => draftAccepted,
    );

    expect(accepted).toEqual([true, false]);
  });

  test("答えではないと分かっている言葉の例は、分かっている「う」で終わらず「し」と「ん」が入っていると分かること", () => {
    const { problem, draft } = knownWrongWordRuleExample;

    const openerMarks = markKotobaAteWord(problem.opener, problem.answer);
    const foundKana = markDraft(knownWrongWordRuleExample).flatMap(
      (mark, index) => (mark === "absent" ? [] : [draft[index]]),
    );

    expect(openerMarks.at(-1)).toBe("exact");
    expect(draft.at(-1)).not.toBe(problem.opener.at(-1));
    expect(foundKana).toEqual(["し", "ん"]);
  });
});
