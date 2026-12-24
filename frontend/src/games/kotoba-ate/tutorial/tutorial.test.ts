import { readFileSync } from "node:fs";
import path from "node:path";
import { decodeKotobaAteAcceptedWords } from "@/games/kotoba-ate/problem/accepted-words";
import { kotobaAteTutorialWords } from "@/games/kotoba-ate/problem/guide-examples";
import { assertKotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import {
  chooseKotobaAteDraftSlot,
  createKotobaAteDraft,
  type KotobaAteSlots,
  placeKanaInKotobaAteDraft,
  readKotobaAteDraftSlots,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  isKotobaAteSolved,
  listKotobaAteKnownKana,
  listKotobaAteMarkedWords,
  markKotobaAteWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  _private,
  describeKotobaAteTutorialFreePlay,
  findKotobaAteTutorialHint,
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
  type TutorialMessage,
  type TutorialProgress,
} from "@/games/tutorial";

type Progress = TutorialProgress<
  KotobaAteTutorialRuleId,
  KotobaAteTutorialBoardState
>;

const {
  problem,
  guidedWord,
  handOffState,
  listClues,
  listOpenPositions,
  contradicts,
} = _private;
const { steps, freePlay } = kotobaAteTutorial;

const acceptedWords = decodeKotobaAteAcceptedWords(
  readFileSync(
    path.resolve("src/games/kotoba-ate/problem/accepted-words.txt"),
    "utf8",
  ),
);

function listCluesOf(words: readonly string[]) {
  return listClues(
    words.map((word) => ({
      word,
      marks: markKotobaAteWord(word, problem.answer),
    })),
  );
}

function toSlots(word: string): KotobaAteSlots {
  return createKotobaAteDraft(word).placed;
}

/** 場所まで分かった文字の上にも置いた言葉を、決定する。 */
function submitWord(progress: Progress, word: string): Progress {
  const { boardState } = progress;
  return perform(
    {
      ...progress,
      boardState: {
        ...boardState,
        puzzleState: {
          ...boardState.puzzleState,
          draft: createKotobaAteDraft(word),
        },
      },
    },
    { type: "submit" },
  );
}

function readDraft({ boardState }: Progress): string {
  return boardState.puzzleState.draft.placed.join("");
}

function toAction(key: KotobaAteTutorialKey): KotobaAteTutorialAction {
  switch (key.type) {
    case "kana":
      return { ...key, source: "key" };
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

function readMessage(progress: Progress): TutorialMessage {
  return getTutorialMessage(kotobaAteTutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

function readHeadline(progress: Progress): string {
  return readMessage(progress).headline;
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

/** 使う文字を、印を付けた文字から選ばせる手順。 */
const choosingSteps = steps.filter(({ cuedKeys }) => cuedKeys.length > 1);

function readSlotsAfterTyping(
  { boardState: { puzzleState } }: Progress,
  character: string,
): KotobaAteSlots {
  const knownKana = listKotobaAteKnownKana(
    listKotobaAteMarkedWords(problem, puzzleState),
  );
  return readKotobaAteDraftSlots(
    placeKanaInKotobaAteDraft(puzzleState.draft, character, knownKana, "key"),
    knownKana,
  );
}

describe("チュートリアルの言葉", () => {
  test("本番の問題として成り立ち、どの言葉も本番の辞書が受け付けること", () => {
    const unaccepted = kotobaAteTutorialWords.filter(
      (word) => !acceptedWords.has(word),
    );

    expect(() => assertKotobaAteProblem(problem)).not.toThrow();
    expect(unaccepted).toEqual([]);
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

  test("手順で入れる言葉は、最初の言葉の印に合うこと", () => {
    const openerMarks = markKotobaAteWord(problem.opener, guidedWord);

    expect(openerMarks).toEqual(
      markKotobaAteWord(problem.opener, problem.answer),
    );
  });

  test("ルールを伝える手順は、そのルールの印が付いた文字を決め手にすること", () => {
    const openerMarks = markKotobaAteWord(problem.opener, problem.answer);

    const reasonMarks = (["exact", "elsewhere", "absent"] as const).map(
      (ruleId) => [
        ruleId,
        new Set(
          findStep(ruleId).reasonPlaces.map(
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

  test("使う文字を選ばせる手順では、3つの文字に印を付け、答えでない文字は盤面に入れずにわけを返すこと", () => {
    const responses = choosingSteps.map((step) => {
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

    expect(choosingSteps.map(({ cuedKeys }) => cuedKeys.length)).toEqual([
      3, 3,
    ]);
    expect(responses).toEqual([2, 2]);
  });

  test("使う文字を選ばせる手順では、伝え終えたルールの印だけで、選ばせる文字が1つに決まること", () => {
    const clues = listCluesOf([problem.opener]);
    const fittingKana = choosingSteps.map(({ introducedRuleId, cuedKeys }) => {
      const before = reachStep(
        steps.findIndex((step) => step.introducedRuleId === introducedRuleId),
      );
      const earnedClues = clues.filter(({ mark }) =>
        before.earnedRuleIds.includes(mark),
      );
      return cuedKeys
        .flatMap((key) => (key.type === "kana" ? [key.kana] : []))
        .filter((character) =>
          introducedRuleId === "absent"
            ? !earnedClues.some((clue) =>
                contradicts(clue, readSlotsAfterTyping(before, character)),
              )
            : clues.some(
                ({ mark, kana: marked }) =>
                  mark === introducedRuleId && marked === character,
              ),
        )
        .join("");
    });

    expect(fittingKana).toEqual(["か", "み"]);
  });

  test.each([
    [1, "ま", "「ま」は\n丸で囲まれた文字ではありません"],
    [1, "な", "「な」は\n丸で囲まれた文字ではありません"],
    [2, "ま", "「ま」は薄い文字なので\n答えに入っていません"],
    [2, "か", "丸で囲まれた「か」は\n4文字目ではない場所に入ります"],
  ])(
    "%d番目の次の手順で「%s」を押すと、伝え終えたルールだけでわけを返すこと",
    (stepIndex, character, headline) => {
      const after = perform(reachStep(stepIndex), ...kana(character));

      expect(readHeadline(after)).toBe(headline);
    },
  );

  test("印を付けた文字を入れさせる手順は、先に押す行も言えること", () => {
    const missing = steps.filter(
      ({ cuedKeys, answer, rowDetail }) =>
        cuedKeys.length > 0 &&
        (answer.type === "kana") !== (rowDetail !== undefined),
    );

    expect(missing).toEqual([]);
  });

  test("印の無いキーは、印のある手順では盤面を変えないこと", () => {
    const before = reachStep(1);

    const after = perform(before, ...kana("ん"), erase, submit);

    expect(after).toBe(before);
  });
});

describe("読みを使わせる手順", () => {
  const readingStepIndex = steps.length - 1;

  test("押す所に印を付けず、1つの言葉の印だけでは決まらない1文字目が、2つの言葉の印で決まること", () => {
    const step = steps[readingStepIndex]!;

    const openPositions = [
      [problem.opener],
      [guidedWord],
      [problem.opener, guidedWord],
    ].map((words) => listOpenPositions(listCluesOf(words), "か", toSlots("")));

    expect(step.cuedKeys).toEqual([]);
    expect(step.answer).toEqual({ type: "kana", kana: "か" });
    expect(openPositions).toEqual([[0, 1], [0, 3], [0]]);
  });

  test.each([
    ["ま", "「ま」は薄い文字なので\n答えに入っていません"],
    ["み", "「み」は2文字目かもしれないので\nまだ1文字目に決まりません"],
    ["な", "3文字目には\n濃い「な」が入ります"],
    ["さ", "「さ」が入るかは\nまだ分かりません"],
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
      "先に1文字目を入れます",
      "先に1文字目を入れます",
    ]);
  });
});

describe("手を離した後", () => {
  const freeProgress = reachStep(steps.length);

  test("最後の手順と同じ読みを使うと、次の丸で囲まれた文字の場所も1つに決まること", () => {
    const clues = listCluesOf([problem.opener, guidedWord]);

    const before = listOpenPositions(clues, "み", toSlots(""));
    const after = listOpenPositions(clues, "み", handOffState.draft.placed);

    expect(before).toEqual([0, 1]);
    expect(after).toEqual([1]);
  });

  test("最後の手順の文字が決まったわけを、手を離した所でだけ添えること", () => {
    const handedOff = describeKotobaAteTutorialFreePlay(
      freeProgress.boardState,
    );
    const typed = describeKotobaAteTutorialFreePlay(
      perform(freeProgress, ...kana("み")).boardState,
    );

    expect(handedOff.detail).toContain("1文字目に入ります");
    expect(typed).toEqual(freePlay);
  });

  test("2つの言葉の印に合う言葉は、本番の辞書の中で答えだけであること", () => {
    const fitting = listWordsFittingMarks([problem.opener, guidedWord]);

    expect(fitting).toEqual([problem.answer]);
  });

  test("答えのほかの言葉を決定すると、どれにも印に合わないわけを返すこと", () => {
    const unexplained = [...acceptedWords].filter((word) => {
      const { violated } = submitWord(freeProgress, word);
      return !violated;
    });

    expect(unexplained).toEqual([problem.answer]);
  });

  test("答えを入れると当たりになること", () => {
    const after = perform(freeProgress, ...kana("みなり"), submit);

    expect(after.phase).toBe("solved");
  });

  test.each([
    ["まんなか", "「ま」は薄い文字なので\n答えに入っていません"],
    ["かいもの", "3文字目には\n濃い「な」が入ります"],
    [
      "おおなべ",
      "入れた言葉に「か」がありません\n丸で囲まれた文字は答えに入っています",
    ],
  ])(
    "印に合わない「%s」は、本番と同じに入れてから、合わないわけを返すこと",
    (word, headline) => {
      const after = submitWord(freeProgress, word);

      expect(after.boardState.puzzleState.guesses.at(-1)).toBe(word);
      expect(readHeadline(after)).toBe(headline);
    },
  );

  test.each([
    ["文字が足りない", [submit], "まだ4文字に足りません"],
    ["辞書に無い", [...kana("みなな"), submit], "辞書に無い言葉です"],
    ["4文字の後に足した", kana("みなりな"), "もう4文字入っています"],
  ] as const)("%sときは、回数に数えずにわけを返すこと", (_, keys, headline) => {
    const after = perform(freeProgress, ...keys);

    expect(readHeadline(after)).toBe(headline);
    expect(after.boardState.puzzleState.guesses).toEqual([guidedWord]);
  });

  test.each([
    [
      "辞書に無い言葉の2文字目を選ぶと、その文字だけが替わること",
      [...kana("みなな"), submit],
      1,
      [],
      "次の文字を入れると\n押した2文字目だけが替わります",
    ],
    [
      "入れた文字を選んだまま足りない言葉を決定すると、先に空いた場所を押すこと",
      kana("み"),
      0,
      [submit],
      "空いた場所を押してから\n残りの文字を入れます",
    ],
    [
      "空いた場所を選んでいれば、そのまま残りを入れること",
      kana("み"),
      3,
      [submit],
      "残りの文字を入れて「決定」を押します",
    ],
  ] as const)("%sを言うこと", (_, before, index, after, detail) => {
    const chosen = performTutorialAction(
      kotobaAteTutorial,
      perform(freeProgress, ...before),
      { type: "chooseSlot", index },
    );

    const message = readMessage(perform(chosen, ...after));

    expect(message.detail).toBe(detail);
  });

  test("打ちかけの英字で選んだ文字をふさいだまま決定すると、その文字を打ち終えることを言うこと", () => {
    const chosen = performTutorialAction(
      kotobaAteTutorial,
      perform(freeProgress, ...kana("みなり")),
      { type: "chooseSlot", index: 1 },
    );

    const message = readMessage(
      performTutorialAction(kotobaAteTutorial, chosen, {
        type: "submitUnfinished",
      }),
    );

    expect(message.detail).toBe(
      "2文字目のローマ字を最後まで打って\n「決定」を押します",
    );
  });

  test("辞書に無い言葉の後に文字を押すと、新しい言葉の1文字目になること", () => {
    const after = perform(
      freeProgress,
      ...kana("みなな"),
      submit,
      ...kana("か"),
    );

    expect(readDraft(after)).toBe("か");
  });

  test("辞書に無い言葉の後に次の文字を打ち始めると、前の言葉が消えること", () => {
    const rejected = perform(freeProgress, ...kana("みなな"), submit);

    const after = performTutorialAction(kotobaAteTutorial, rejected, {
      type: "makeRoom",
    });

    expect(readDraft(after)).toBe("");
    expect(after.violated).toBe(false);
  });

  test("4文字入れた後に次の文字を打ち始めると、わけを返すこと", () => {
    const full = perform(freeProgress, ...kana("みなり"));

    const after = performTutorialAction(kotobaAteTutorial, full, {
      type: "makeRoom",
    });

    expect(readHeadline(after)).toBe("もう4文字入っています");
    expect(readDraft(after)).toBe("かみり");
  });

  test("回数を使い切ると、入れた言葉を残して手を止め、その後で手を離した所へ戻ること", () => {
    const words = ["かみとり", "かみきり", "かみそり", "かみより", "かみわり"];
    const after = words.reduce(submitWord, freeProgress);
    const pressed = perform(after, ...kana("か"));
    const returned = performTutorialAction(kotobaAteTutorial, after, {
      type: "returnToHandOff",
    });
    const headline = "6回で当てられないと\n「回数切れ」で終わります";

    expect(readHeadline(after)).toBe(headline);
    expect(after.boardState.puzzleState.guesses.at(-1)).toBe("かみわり");
    expect(pressed).toBe(after);
    expect(readHeadline(returned)).toBe(headline);
    expect(returned.boardState.puzzleState).toEqual(handOffState);
  });
});

describe("findKotobaAteTutorialHint", () => {
  function createFreeState(
    draft: string,
    chosenIndex: number | null = null,
  ): KotobaAteTutorialBoardState {
    const { boardState } = reachStep(steps.length);
    const typed = createKotobaAteDraft(draft);
    return {
      ...boardState,
      puzzleState: {
        ...boardState.puzzleState,
        draft:
          chosenIndex === null
            ? typed
            : chooseKotobaAteDraftSlot(typed, chosenIndex),
      },
    };
  }

  function hintAfter(draft: string) {
    return findKotobaAteTutorialHint(createFreeState(draft));
  }

  /** ヒントが示す場所かキーを、「決定」か、示す所が無くなるまで押した後の言葉。 */
  function followHints(state: KotobaAteTutorialBoardState): string {
    let progress: Progress = {
      ...reachStep(steps.length),
      boardState: state,
    };
    for (let count = 0; count < 12; count += 1) {
      const { key, slotIndex } = findKotobaAteTutorialHint(progress.boardState);
      if (slotIndex !== null) {
        progress = performTutorialAction(kotobaAteTutorial, progress, {
          type: "chooseSlot",
          index: slotIndex,
        });
      } else if (key === null || key.type === "submit") {
        break;
      } else {
        progress = perform(progress, key);
      }
    }
    return progress.boardState.puzzleState.draft.placed
      .map((placed) => placed ?? "＿")
      .join("");
  }

  test.each([
    ["か", "丸で囲まれた「み」は\n答えのどこかに入ります", null],
    ["かみ", "上の言葉を手がかりに\nまだ出ていない文字を足します", null],
    ["かみなり", "4文字そろいました", { type: "submit" }],
    ["かま", "「ま」は薄い文字なので\n答えに入っていません", { type: "erase" }],
    [
      "かさなり",
      "入れた言葉に「み」がありません\n丸で囲まれた文字は答えに入っています",
      null,
    ],
  ])(
    "「%s」まで入れたときは、次に見る文字を示すこと",
    (draft, headline, key) => {
      const hint = hintAfter(draft);

      expect(hint.message.headline).toBe(headline);
      expect(hint.key).toEqual(key);
    },
  );

  test.each([
    ["合わない文字を最後に入れた", "かま", "か＿＿＿"],
    ["合わない文字より後に、合う文字を入れた", "まみ", "＿み＿＿"],
    ["濃い文字の上に別の文字を置いた", "かみさ", "かみ＿＿"],
    ["足りない文字の入る所に別の文字がある", "かさなり", "か＿なり"],
    ["足りない文字の入る所に、丸で囲まれた文字がある", "みみなり", "＿みなり"],
  ])(
    "%sとき、どの場所を選んでいても、示した所を押せば合わない文字だけが消えること",
    (_, draft, expected) => {
      const words = [null, 0, 1, 2, 3].map((chosenIndex) =>
        followHints(createFreeState(draft, chosenIndex)),
      );

      expect(new Set(words)).toEqual(new Set([expected]));
    },
  );

  test("辞書に無いと断られた言葉は、場所を選び直しても、丸で囲まれた文字を残して消させること", () => {
    const rejected = perform(
      reachStep(steps.length),
      ...kana("みなな"),
      submit,
    );
    const chosen = performTutorialAction(kotobaAteTutorial, rejected, {
      type: "chooseSlot",
      index: 0,
    });

    const word = followHints(chosen.boardState);

    expect(word).toBe("かみ＿＿");
  });

  test("丸で囲まれた文字を示すヒントは、その文字を決め手にすること", () => {
    const { reasonPlaces } = hintAfter("か");

    expect(reasonPlaces).toEqual([{ rowIndex: 1, kanaIndex: 3 }]);
  });

  test("辞書に無いと断られた後は、同じ言葉の「決定」ではなく「消す」を示すこと", () => {
    const { boardState } = perform(
      reachStep(steps.length),
      ...kana("みなな"),
      submit,
    );

    const hint = findKotobaAteTutorialHint(boardState);

    expect(hint.key).toEqual({ type: "erase" });
    expect(hint.message.headline).toBe("辞書に無い言葉です");
  });

  test.each([
    [
      "か",
      ["かくなり", "かいない", "かいなん"],
      "丸で囲まれた4文字目とは\n違う場所に入れます",
    ],
  ])(
    "「%s」の次の決め手の行が上へ隠れていても、文字か場所を言うこと",
    (draft, guesses, detail) => {
      const { boardState } = reachStep(steps.length);

      const hint = findKotobaAteTutorialHint({
        ...boardState,
        puzzleState: {
          guesses: [guidedWord, ...guesses],
          draft: createKotobaAteDraft(draft),
        },
      });

      expect(hint.message.detail).toBe(detail);
    },
  );
});
