import { readFileSync } from "node:fs";
import path from "node:path";
import { difficultyLevels } from "@/games/difficulty";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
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
import { isKotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import {
  createTouchableExampleState,
  performExampleStep,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import {
  acceptedWordRuleExamples,
  answerWordRuleExamples,
  exhaustedFigure,
  goalFigure,
  howToPlayExamples,
  type KotobaAteExampleStep,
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

/** 手がかりのとおりに押す途中で、4文字そろう言葉と、次に押す手。 */
function listFilledWords(example: (typeof howToPlayExamples)[number]) {
  const filled: { word: string; nextStep: KotobaAteExampleStep | null }[] = [];
  let state = createTouchableExampleState(example);
  for (const [index, step] of [...example.steps, null].entries()) {
    const word = readKotobaAteDraftWord(
      example.problem,
      state.session.puzzleState,
    );
    if (word !== null) {
      filled.push({ word, nextStep: step });
    }
    if (step !== null) {
      state = performExampleStep(
        state,
        step,
        { has: (word) => example.acceptedWords.includes(word) },
        index,
      );
    }
  }
  return filled;
}

/** 手がかりのとおりに押したときに、4文字そろえて「決定」を押す言葉。 */
function listSubmittedWords(
  example: (typeof howToPlayExamples)[number],
): string[] {
  return listFilledWords(example)
    .filter(({ nextStep }) => nextStep?.type === "submit")
    .map(({ word }) => word);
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

  test("手がかりのとおりに決定する言葉のうち、入れられるとしたものだけを、本番の辞書が受け付けること", () => {
    const mismatches = howToPlayExamples.filter(
      (example) =>
        listSubmittedWords(example)
          .filter((word) => acceptedWords.has(word))
          .join() !== example.acceptedWords.join(),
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

  test("問題集に出さない言葉の一覧と、図に出る4文字の言葉が一致すること", () => {
    const shownWords = [
      ...goalFigure.guesses,
      ...exhaustedFigure.guesses,
      ...howToPlayExamples.flatMap((example) => [
        example.problem.opener,
        example.problem.answer,
        example.draft,
        ...listFilledWords(example).map(({ word }) => word),
      ]),
    ].filter(isKotobaAteWord);

    expect(new Set(shownWords)).toEqual(new Set(kotobaAteHowToPlayWords));
  });
});

describe("答えになる言葉", () => {
  test("例の組は、どちらも決定できる言葉であること", () => {
    const accepted = answerWordRuleExamples.map(({ draft }) =>
      acceptedWords.has(draft),
    );

    expect(accepted).toEqual([true, true]);
  });

  const poolEntries = difficultyLevels.flatMap(({ id }) =>
    listKotobaAtePoolEntries(id),
  );

  test("カタカナで書く言葉が、答えになることもあること", () => {
    const katakanaAnswers = poolEntries.filter(({ answerSpelling }) =>
      /^[ァ-ヶー]+$/.test(answerSpelling),
    );

    expect(katakanaAnswers.length).toBeGreaterThan(0);
  });

  test("「はなれる」「たのしい」のような形の言葉は、決定できるが答えにはならないこと", () => {
    // 動詞・形容詞の言い切りと同じ終わり方をする表記のうち、名詞・副詞・挨拶と確かめたもの。
    const confirmedSpellings = new Set([
      ...["支払い", "付き合い", "知り合い", "疑い", "勢い", "幸い", "争い"],
      ...["お祝い", "間違い", "戦い", "お願い", "扱い", "いっぱい"],
      ...["同じく", "仲良く", "全く", "とにかく", "よろしく", "しばらく"],
      ...["おそらく", "せっかく", "ようやく", "おはよう"],
    ]);

    const unconfirmed = poolEntries
      .map(({ answerSpelling }) => answerSpelling)
      .filter((spelling) => /[うくぐすつぬぶむるい]$/.test(spelling))
      .filter((spelling) => !confirmedSpellings.has(spelling));

    expect(acceptedWords.has("はなれる")).toBe(true);
    expect(acceptedWords.has("たのしい")).toBe(true);
    expect(unconfirmed).toEqual([]);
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

  test("同じ文字の例で、答えにある数だけ、入っている文字の印が付くこと", () => {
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

  test("入れられる言葉の例は、入れられる言葉と入れられない言葉の対であること", () => {
    const accepted = acceptedWordRuleExamples.map(({ draft }) =>
      acceptedWords.has(draft),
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
