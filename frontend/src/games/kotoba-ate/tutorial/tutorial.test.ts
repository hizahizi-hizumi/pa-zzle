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
  listKotobaAteCarriedKana,
  markKotobaAteWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  _private,
  describeKotobaAteTutorialFreePlay,
  findKotobaAteTutorialHint,
  type KotobaAteTutorialAction,
  type KotobaAteTutorialBoardState,
  type KotobaAteTutorialKey,
  type KotobaAteTutorialPress,
  type KotobaAteTutorialRuleId,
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
  guidedGuesses,
  handOffState,
  listClues,
  listOpenPositions,
  contradicts,
} = _private;
const { steps, freePlay } = kotobaAteTutorial;

const wordLength = problem.answer.length;

function listCluesOf(words: readonly string[]) {
  return listClues(
    words.map((word) => ({
      word,
      marks: markKotobaAteWord(word, problem.answer),
    })),
  );
}

function toSlots(word: string): KotobaAteSlots {
  return createKotobaAteDraft(wordLength, word).placed;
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
          draft: createKotobaAteDraft(wordLength, word),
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
      return { type: key.type };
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
    ...steps
      .slice(0, stepIndex)
      .flatMap(({ presses }) => presses.map(({ answer }) => answer)),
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

function findStepIndex(ruleId: KotobaAteTutorialRuleId): number {
  return steps.findIndex(({ introducedRuleId }) => introducedRuleId === ruleId);
}

function getFirstPress(stepIndex: number): KotobaAteTutorialPress {
  return steps[stepIndex]!.presses[0]!;
}

/** 使う文字を、印を付けた文字から選ばせる手順。 */
const choosingStepIndexes = [
  findStepIndex("absent"),
  findStepIndex("elsewhere"),
];
const readingStepIndex = steps.length - 1;

function readSlotsAfterTyping(
  { boardState: { puzzleState } }: Progress,
  character: string,
): KotobaAteSlots {
  const knownKana = listKotobaAteCarriedKana(problem, puzzleState);
  return readKotobaAteDraftSlots(
    placeKanaInKotobaAteDraft(puzzleState.draft, character, knownKana, "key"),
    knownKana,
  );
}

describe("チュートリアルの言葉", () => {
  test("本番の問題として成り立つこと", () => {
    const act = () => assertKotobaAteProblem(problem);

    expect(act).not.toThrow();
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

  test("始めは、開いている1文字だけを見せ、まだ何も決定していないこと", () => {
    const { problem: shown, puzzleState } = reachStep(0).boardState;

    const slots = listKotobaAteCarriedKana(shown, puzzleState);

    expect(slots).toEqual([null, null, "な", null]);
    expect(puzzleState.guesses).toEqual([]);
  });

  test("手順の途中のキーでは一言を替えず、最後のキーで次の手順へ進むこと", () => {
    const progress = [0, 1, 2, 3].map((count) =>
      perform(reachStep(1), ...[...kana("きか"), submit].slice(0, count)),
    );

    const stepIndexes = progress.map(({ stepIndex }) => stepIndex);

    expect(stepIndexes).toEqual([1, 1, 1, 2]);
  });

  test("結果の意味を伝える手順は、その印が付いた文字を決め手にすること", () => {
    const [firstGuess] = guidedGuesses;
    const marks = markKotobaAteWord(firstGuess, problem.answer);

    const reasonMarks = choosingStepIndexes.map((stepIndex) => [
      steps[stepIndex]!.introducedRuleId,
      new Set(
        getFirstPress(stepIndex).reasonPlaces.map(
          ({ kanaIndex }) => marks[kanaIndex],
        ),
      ),
    ]);

    expect(reasonMarks).toEqual([
      ["absent", new Set(["absent"])],
      ["elsewhere", new Set(["elsewhere"])],
    ]);
  });

  test("使う文字を選ばせる手順では、3つの文字に印を付け、答えでない文字は盤面に入れずにわけを返すこと", () => {
    const responses = choosingStepIndexes.map((stepIndex) => {
      const before = reachStep(stepIndex);
      const { cuedKeys, answer } = getFirstPress(stepIndex);
      return cuedKeys
        .filter((key) => JSON.stringify(key) !== JSON.stringify(answer))
        .map((key) => perform(before, key))
        .filter(
          (after) =>
            after.violated &&
            after.stepIndex === stepIndex &&
            after.boardState.puzzleState === before.boardState.puzzleState &&
            readHeadline(after) !== steps[stepIndex]!.message.headline,
        ).length;
    });

    expect(
      choosingStepIndexes.map((index) => getFirstPress(index).cuedKeys.length),
    ).toEqual([3, 3]);
    expect(responses).toEqual([2, 2]);
  });

  test("使う文字を選ばせる手順では、伝え終えたルールの印だけで、選ばせる文字が1つに決まること", () => {
    const fittingKana = choosingStepIndexes.map((stepIndex) => {
      const before = reachStep(stepIndex);
      const earnedClues = listCluesOf(guidedGuesses.slice(0, 1)).filter(
        ({ mark }) => before.earnedRuleIds.includes(mark),
      );
      return getFirstPress(stepIndex)
        .cuedKeys.flatMap((key) => (key.type === "kana" ? [key.kana] : []))
        .filter(
          (character) =>
            !earnedClues.some((clue) =>
              contradicts(clue, readSlotsAfterTyping(before, character)),
            ),
        )
        .join("");
    });

    expect(fittingKana).toEqual(["け", "か"]);
  });

  test.each([
    [2, "く", "「く」は薄い文字なので\n答えに入っていません"],
    [2, "き", "「き」は薄い文字なので\n答えに入っていません"],
    [3, "く", "「く」は薄い文字なので\n答えに入っていません"],
  ])(
    "%d番目の次の手順で「%s」を押すと、伝え終えたルールだけでわけを返すこと",
    (stepIndex, character, headline) => {
      const after = perform(reachStep(stepIndex), ...kana(character));

      expect(readHeadline(after)).toBe(headline);
    },
  );

  test("印を付けた文字を入れさせる手順は、先に押す行も言えること", () => {
    const missing = steps
      .flatMap(({ presses }) => presses)
      .filter(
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
  test("押す所に印を付けず、1回の結果だけでは決まらない1文字目が、2回の結果で決まること", () => {
    const press = getFirstPress(readingStepIndex);
    const [firstGuess, secondGuess] = guidedGuesses;

    const openPositions = [
      [firstGuess],
      [secondGuess],
      [firstGuess, secondGuess],
    ].map((words) => listOpenPositions(listCluesOf(words), "か", toSlots("")));

    expect(press.cuedKeys).toEqual([]);
    expect(press.answer).toEqual({ type: "kana", kana: "か" });
    expect(openPositions).toEqual([[0, 1], [0, 3], [0]]);
  });

  test.each([
    ["け", "「け」は薄い文字なので\n答えに入っていません"],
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
  // 残った「な」のほかを押し直して、前と同じ並びにする。
  const repeatedProgress = perform(
    submitWord(freeProgress, "さしなす"),
    ...kana("さしす"),
    submit,
  );

  test("最後の手順と同じ読みを使うと、次の丸で囲まれた文字の場所も1つに決まること", () => {
    const clues = listCluesOf(guidedGuesses);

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

  test("合わないわけの無い並びを決定すると、続けて残りの文字を考えさせること", () => {
    const after = submitWord(freeProgress, "かみなさ");

    expect(after.violated).toBe(false);
    expect(readMessage(after)).toEqual(freePlay);
  });

  test("答えを入れると当たりになること", () => {
    const after = perform(freeProgress, ...kana("みなり"), submit);

    expect(after.phase).toBe("solved");
  });

  test.each([
    ["くるなら", "「く」は薄い文字なので\n答えに入っていません"],
    ["かみさま", "3文字目には\n濃い「な」が入ります"],
    [
      "さしなす",
      "入れた文字に「か」がありません\n丸で囲まれた文字は答えに入っています",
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
    ["4文字の後に足した", kana("みなりな"), "もう4文字入っています"],
  ] as const)("%sときは、回数に数えずにわけを返すこと", (_, keys, headline) => {
    const after = perform(freeProgress, ...keys);

    expect(readHeadline(after)).toBe(headline);
    expect(after.boardState.puzzleState.guesses).toEqual(guidedGuesses);
  });

  test.each([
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

  test("前に決定した並びをもう一度決定すると、回数に数えずにわけを返すこと", () => {
    const { guesses } = repeatedProgress.boardState.puzzleState;

    const { headline } = readMessage(repeatedProgress);

    expect(headline).toBe("前に決定した並びと同じです");
    expect(guesses).toEqual([...guidedGuesses, "さしなす"]);
  });

  test("前と同じ並びを断られた後に場所を選ぶと、その文字だけが替わることを言うこと", () => {
    const chosen = performTutorialAction(kotobaAteTutorial, repeatedProgress, {
      type: "chooseSlot",
      index: 1,
    });

    const { detail } = readMessage(chosen);

    expect(detail).toBe("次の文字を入れると\n押した2文字目だけが替わります");
  });

  test("前と同じ並びを断られた後に文字を押すと、新しい並びの1文字目になること", () => {
    const after = perform(repeatedProgress, ...kana("か"));

    expect(readDraft(after)).toBe("か");
  });

  test("前と同じ並びを断られた後に次の文字を打ち始めると、入れた文字が消えること", () => {
    const after = performTutorialAction(kotobaAteTutorial, repeatedProgress, {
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
    const words = ["かみなさ", "かみなす", "かみなせ", "かみなそ"];
    const after = words.reduce(submitWord, freeProgress);
    const pressed = perform(after, ...kana("か"));
    const returned = performTutorialAction(kotobaAteTutorial, after, {
      type: "returnToHandOff",
    });
    const headline = "6回で当てられないと\n「回数切れ」で終わります";

    expect(readHeadline(after)).toBe(headline);
    expect(after.boardState.puzzleState.guesses.at(-1)).toBe("かみなそ");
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
    const typed = createKotobaAteDraft(wordLength, draft);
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
    ["かみ", "上の結果を手がかりに\nまだ出ていない文字を足します", null],
    ["かみなり", "4文字そろいました", { type: "submit" }],
    ["かく", "「く」は薄い文字なので\n答えに入っていません", { type: "erase" }],
    [
      "かさなり",
      "入れた文字に「み」がありません\n丸で囲まれた文字は答えに入っています",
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
    ["合わない文字を最後に入れた", "かく", "か＿＿＿"],
    ["合わない文字より後に、合う文字を入れた", "くみ", "＿み＿＿"],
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

  describe("印と食い違わない並びを、もう一度決定して断られた場合", () => {
    const missed = submitWord(reachStep(steps.length), "かみなな");
    const rejected = submitWord(missed, "かみなな");

    test("同じ並びの「決定」ではなく「消す」を示すこと", () => {
      const hint = findKotobaAteTutorialHint(rejected.boardState);

      expect(hint.message.headline).toBe("前に決定した並びと同じです");
      expect(hint.key).toEqual({ type: "erase" });
    });
  });

  test("丸で囲まれた文字を示すヒントは、その文字を決め手にすること", () => {
    const { reasonPlaces } = hintAfter("か");

    expect(reasonPlaces).toEqual([{ rowIndex: 1, kanaIndex: 3 }]);
  });

  test.each([
    [
      "か",
      ["かさなさ", "かしなし", "かすなす"],
      "丸で囲まれた4文字目とは\n違う場所に入れます",
    ],
  ])(
    "「%s」の次の決め手の行が上へ隠れていても、文字か場所を言うこと",
    (draft, guesses, detail) => {
      const { boardState } = reachStep(steps.length);

      const hint = findKotobaAteTutorialHint({
        ...boardState,
        puzzleState: {
          guesses: [...guidedGuesses, ...guesses],
          draft: createKotobaAteDraft(wordLength, draft),
        },
      });

      expect(hint.message.detail).toBe(detail);
    },
  );
});
