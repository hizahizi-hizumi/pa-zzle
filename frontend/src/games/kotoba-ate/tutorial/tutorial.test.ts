import { readFileSync } from "node:fs";
import path from "node:path";
import { difficultyLevels } from "@/games/difficulty";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import { listKotobaAtePoolEntries } from "@/games/kotoba-ate/problem/problem-pool";
import {
  isKotobaAteSolved,
  KOTOBA_ATE_GUESS_LIMIT,
  markKotobaAteWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  _private,
  findKotobaAteTutorialHint,
  KOTOBA_ATE_TUTORIAL_WORDS,
  type KotobaAteTutorialAction,
  type KotobaAteTutorialBoardState,
  type KotobaAteTutorialKey,
  type KotobaAteTutorialRuleId,
  type KotobaAteTutorialStep,
  kotobaAteTutorial,
} from "@/games/kotoba-ate/tutorial/tutorial";
import {
  finishTutorialIntro,
  getCurrentTutorialStep,
  getTutorialMessage,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialBoardState
>;

const { problem, guidedWord, handOffState } = _private;
const { steps, freePlay } = kotobaAteTutorial;

const acceptedWords = decodeKotobaAteAcceptedWords(
  readFileSync(
    path.resolve("src/games/kotoba-ate/problem/accepted-words.txt"),
    "utf8",
  ),
);

function toAction(key: KotobaAteTutorialKey): KotobaAteTutorialAction {
  switch (key.type) {
    case "kana":
      return key;
    case "erase":
    case "submit":
      return { type: key.type, acceptedWords };
  }
}

function perform(
  progress: Progress,
  ...keys: readonly KotobaAteTutorialKey[]
): Progress {
  return keys.reduce(
    (current, key) =>
      performTutorialAction(kotobaAteTutorial, current, toAction(key)),
    progress,
  );
}

function reachStep(stepIndex: number): Progress {
  return perform(
    finishTutorialIntro(startTutorial(kotobaAteTutorial)),
    ...steps.slice(0, stepIndex).map(({ answer }) => answer),
  );
}

function kana(text: string): KotobaAteTutorialKey[] {
  return Array.from(text, (character) => ({
    type: "kana",
    kana: character,
  }));
}

const submit: KotobaAteTutorialKey = { type: "submit" };
const erase: KotobaAteTutorialKey = { type: "erase" };

function readHeadline(progress: Progress): string {
  return getTutorialMessage(kotobaAteTutorial, progress, {
    entry: "home",
    violationSettled: true,
  }).headline;
}

function listWordsFittingMarks(words: readonly string[]): string[] {
  return [...acceptedWords].filter((candidate) =>
    words.every(
      (word) =>
        markKotobaAteWord(word, candidate).join() ===
        markKotobaAteWord(word, problem.answer).join(),
    ),
  );
}

function findStep(ruleId: KotobaAteTutorialRuleId): KotobaAteTutorialStep {
  return steps.find(({ introducedRuleId }) => introducedRuleId === ruleId)!;
}

describe("チュートリアルの言葉", () => {
  test("本番の問題として成り立ち、どの言葉も本番の辞書が受け付けること", () => {
    const unaccepted = KOTOBA_ATE_TUTORIAL_WORDS.filter(
      (word) => !acceptedWords.has(word),
    );

    expect(() => assertKotobaAteProblem(problem)).not.toThrow();
    expect(unaccepted).toEqual([]);
  });

  test("問題集の答えにも最初の1語にも使わないこと", () => {
    const pooledWords = new Set(
      difficultyLevels
        .flatMap(({ id }) => listKotobaAtePoolEntries(id))
        .flatMap(({ opener, answer }) => [opener, answer]),
    );

    const pooled = KOTOBA_ATE_TUTORIAL_WORDS.filter((word) =>
      pooledWords.has(word),
    );

    expect(pooled).toEqual([]);
  });

  test("入口では、これから解くのとは別の言葉を当てた盤面を見せること", () => {
    const goal = kotobaAteTutorial.goal();

    expect(isKotobaAteSolved(goal.problem, goal.puzzleState)).toBe(true);
    expect(goal.problem.answer).not.toBe(problem.answer);
  });
});

describe("手を引く手順", () => {
  test("答えのキーを順に押すと、すべての手順を終えて自分で解く形になること", () => {
    const progress = reachStep(steps.length);

    expect(getCurrentTutorialStep(kotobaAteTutorial, progress)).toBeNull();
    expect(progress.boardState.puzzleState).toEqual(handOffState);
    expect(readHeadline(progress)).toBe(freePlay.headline);
  });

  test("手順で入れる言葉は、最初の言葉の色に合うこと", () => {
    const openerMarks = markKotobaAteWord(problem.opener, guidedWord);

    expect(openerMarks).toEqual(
      markKotobaAteWord(problem.opener, problem.answer),
    );
  });

  test("ルールを伝える手順は、そのルールの色が付いた文字を決め手にすること", () => {
    const openerMarks = markKotobaAteWord(problem.opener, problem.answer);

    const reasonMarks = (["exact", "elsewhere", "absent"] as const).map(
      (ruleId) => [
        ruleId,
        new Set(
          findStep(ruleId).reasonFlaps.map(
            ({ kanaIndex }) => openerMarks[kanaIndex],
          ),
        ),
      ],
    );

    expect(reasonMarks).toEqual([
      ["exact", new Set(["exact"])],
      ["elsewhere", new Set(["elsewhere"])],
      ["absent", new Set(["absent"])],
    ]);
  });

  test("ルールを伝える手順では、3つの文字から選ばせ、答えでない文字は盤面に入れずにわけを返すこと", () => {
    const ruleSteps = steps.filter(
      ({ introducedRuleId }) => introducedRuleId !== null,
    );

    const responses = ruleSteps.map((step) => {
      const before = reachStep(steps.indexOf(step));
      return step.cuedKeys
        .filter((key) => key !== step.answer)
        .map((key) => perform(before, key))
        .filter(
          ({ violated, stepIndex, boardState }) =>
            violated &&
            stepIndex === before.stepIndex &&
            boardState.puzzleState === before.boardState.puzzleState,
        )
        .filter((after) => readHeadline(after) !== step.message.headline)
        .length;
    });

    expect(ruleSteps.map(({ cuedKeys }) => cuedKeys.length)).toEqual([3, 3, 3]);
    expect(responses).toEqual([2, 2, 2]);
  });

  test("印の無いキーは、印のある手順では盤面を変えないこと", () => {
    const before = reachStep(1);

    const after = perform(before, ...kana("ん"), erase, submit);

    expect(after).toBe(before);
  });
});

describe("読みを使わせる手順", () => {
  const readingStepIndex = steps.length - 1;

  test("押す所に印を付けず、2つの言葉の橙の丸から1文字目が1つに決まること", () => {
    const step = steps[readingStepIndex]!;
    const words = [problem.opener, guidedWord];
    const answer = step.answer.type === "kana" ? step.answer.kana : null;

    const reasons = step.reasonFlaps.map(({ rowIndex, kanaIndex }) => ({
      kana: words[rowIndex]![kanaIndex],
      mark: markKotobaAteWord(words[rowIndex]!, problem.answer)[kanaIndex],
    }));
    const firstKana = new Set(
      listWordsFittingMarks(words).map((word) => word[0]),
    );

    expect(step.cuedKeys).toEqual([]);
    expect(reasons).toEqual([
      { kana: answer, mark: "elsewhere" },
      { kana: answer, mark: "elsewhere" },
    ]);
    expect(firstKana).toEqual(new Set([answer]));
  });

  test.each([
    ["え", "「え」は暗いので\n答えに入っていません"],
    ["み", "「み」は橙の丸なので\n1文字目ではありません"],
    ["り", "青い「り」は4文字目です"],
    ["な", "先に1文字目の文字を決めます"],
  ])("「%s」を押すと、入れずにわけを返すこと", (character, headline) => {
    const after = perform(reachStep(readingStepIndex), ...kana(character));

    expect(readHeadline(after)).toBe(headline);
    expect(after.stepIndex).toBe(readingStepIndex);
  });

  test("先に「決定」や「消す」を押しても、今の手順ですることを返すこと", () => {
    const headlines = [submit, erase].map((key) =>
      readHeadline(perform(reachStep(readingStepIndex), key)),
    );

    expect(headlines).toEqual([
      "先に1文字目の文字を決めます",
      "先に1文字目の文字を決めます",
    ]);
  });
});

describe("手を離した後", () => {
  const freeProgress = reachStep(steps.length);

  test("色に合う言葉は残りの回数で入れきれるだけで、答えのほかの文字は橙の丸と青から決まること", () => {
    const fitting = listWordsFittingMarks([problem.opener, guidedWord]);

    expect(fitting).toContain(problem.answer);
    expect(fitting.length).toBeLessThanOrEqual(KOTOBA_ATE_GUESS_LIMIT);
    expect(fitting.every((word) => /^か.*み.*り$/.test(word))).toBe(true);
  });

  test("答えを入れると当たりになること", () => {
    const after = perform(freeProgress, ...kana("みなり"), submit);

    expect(after.phase).toBe("solved");
  });

  test("色に合う別の言葉は、違反にせずに色を付けること", () => {
    const after = perform(freeProgress, ...kana("みとり"), submit);

    expect(after.violated).toBe(false);
    expect(after.boardState.puzzleState.guesses).toEqual([
      guidedWord,
      "かみとり",
    ]);
  });

  test.each([
    ["あしどり", "「あ」は暗いので\n答えに入っていません"],
    ["かたまり", "橙の丸の「み」が\n入っていませんでした"],
    ["かなしみ", "4文字目は青い「り」です"],
  ])(
    "色に合わない「%s」は、本番と同じに入れてから、合わないわけを返すこと",
    (word, headline) => {
      const after = perform(freeProgress, erase, ...kana(word), submit);

      expect(after.boardState.puzzleState.guesses.at(-1)).toBe(word);
      expect(readHeadline(after)).toBe(headline);
    },
  );

  test.each([
    ["文字が足りない", [submit], "言葉は4文字です"],
    ["辞書に無い", [...kana("みなな"), submit], "辞書に無い言葉です"],
    ["4文字の後に足した", kana("みなりな"), "もう4文字入っています"],
  ] as const)("%sときは、回数に数えずにわけを返すこと", (_, keys, headline) => {
    const after = perform(freeProgress, ...keys);

    expect(readHeadline(after)).toBe(headline);
    expect(after.boardState.puzzleState.guesses).toEqual([guidedWord]);
  });

  test("辞書に無い言葉の後に文字を押すと、新しい言葉の1文字目になること", () => {
    const after = perform(
      freeProgress,
      ...kana("みなな"),
      submit,
      ...kana("か"),
    );

    expect(after.boardState.puzzleState.draft).toBe("か");
  });

  test("回数を使い切ると、手を離した所からやり直せること", () => {
    const words = ["かみとり", "かみきり", "かみそり", "かみより", "かみわり"];
    const after = words.reduce(
      (progress, word) => perform(progress, erase, ...kana(word), submit),
      freeProgress,
    );

    expect(readHeadline(after)).toBe("6回で当てられないと終わりです");
    expect(after.boardState.puzzleState).toEqual(handOffState);
  });
});

describe("findKotobaAteTutorialHint", () => {
  function hintAfter(draft: string) {
    const { boardState } = reachStep(steps.length);
    return findKotobaAteTutorialHint({
      ...boardState,
      puzzleState: { ...boardState.puzzleState, draft },
    });
  }

  test.each([
    ["か", "橙の丸の「み」も\nどこかに入ります", null],
    ["かみ", "まだ色の付いていない文字で\n言葉になるものを考えます", null],
    ["かみな", "青い文字は場所も合っています", null],
    ["かみなり", "4文字そろいました", { type: "submit" }],
    ["かえ", "「え」は暗いので\n答えに入っていません", { type: "erase" }],
  ])("「%s」まで入れたときは、次に見る色を示すこと", (draft, headline, key) => {
    const hint = hintAfter(draft);

    expect(hint.message.headline).toBe(headline);
    expect(hint.key).toEqual(key);
  });

  test("色を示すヒントは、その色の文字を決め手にすること", () => {
    const { reasonFlaps } = hintAfter("か");

    expect(reasonFlaps).toEqual([{ rowIndex: 1, kanaIndex: 0 }]);
  });
});
