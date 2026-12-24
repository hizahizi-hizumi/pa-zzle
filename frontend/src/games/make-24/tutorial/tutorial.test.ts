import {
  editMake24Formula,
  insertMake24FormulaToken,
  type Make24Formula,
} from "@/games/make-24/puzzle/formula";
import { evaluateMake24Formula } from "@/games/make-24/puzzle/formula-reading";
import { parseMake24FormulaText } from "@/games/make-24/puzzle/formula-text";
import { make24Operators } from "@/games/make-24/puzzle/operator";
import {
  describeMake24TutorialFreePlay,
  describeMake24TutorialHint,
  findMake24TutorialEdit,
  findMake24TutorialGuidedEdit,
  findMake24TutorialMadeRange,
  getMake24TutorialProgressRatio,
  make24Tutorial,
  make24TutorialNumbers,
} from "@/games/make-24/tutorial/tutorial";
import {
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const started = finishTutorialIntro(startTutorial(make24Tutorial));
type Progress = typeof started;

function parse(text: string): Make24Formula {
  const tokens = parseMake24FormulaText(text, make24TutorialNumbers);
  return { tokens, caret: tokens.length };
}

function writeFormula(progress: Progress, formula: Make24Formula): Progress {
  return performTutorialAction(make24Tutorial, progress, {
    type: "write",
    formula,
  });
}

function write(progress: Progress, text: string): Progress {
  return writeFormula(progress, parse(text));
}

function moveCaret(progress: Progress, caret: number): Progress {
  return writeFormula(progress, { ...progress.boardState.formula, caret });
}

function findEdit(progress: Progress) {
  return findMake24TutorialEdit(
    getTutorialSituation(make24Tutorial, progress),
    progress.boardState,
  );
}

function findGuidedEdit(progress: Progress) {
  return findMake24TutorialGuidedEdit(
    getTutorialSituation(make24Tutorial, progress),
    progress.boardState,
  );
}

/** 示した所を押し続け、次の手順に進むか24ができるまでの、1回ごとの姿。 */
function followEdits(start: Progress): Progress[] {
  const followed: Progress[] = [];
  let progress = start;
  for (let count = 0; count < 40; count += 1) {
    const edit = findEdit(progress);
    if (
      !edit ||
      progress.stepIndex !== start.stepIndex ||
      progress.phase !== start.phase
    ) {
      break;
    }
    progress = writeFormula(
      progress,
      editMake24Formula(progress.boardState.formula, edit),
    );
    followed.push(progress);
  }
  return followed;
}

function getMessage(progress: Progress) {
  return getTutorialMessage(make24Tutorial, progress, {
    entry: "home",
    violationSettled: true,
  });
}

/** 記号を1つだけ替えた式の全部。 */
function replaceEachOperator({ tokens }: Make24Formula): Make24Formula[] {
  return tokens.flatMap((token, index) =>
    token.kind === "operator"
      ? make24Operators
          .filter((operator) => operator !== token.operator)
          .map((operator) => ({
            tokens: tokens.with(index, { kind: "operator" as const, operator }),
            caret: index + 1,
          }))
      : [],
  );
}

/** 10+2×4+1 を書いた所。 */
const written = followEdits(started).at(-1)!;
/** 先頭に「(」を入れた所。 */
const opened = followEdits(written).at(-1)!;
/** 10+2 を囲んだ所。 */
const enclosed = write(opened, "(10+2)×4+1");
/** 10−2 で8ができ、手を離した所。 */
const freed = write(enclosed, "(10−2)×4+1");
const solved = write(freed, "(10−2)×(4−1)");

describe("make24Tutorial", () => {
  test("手順ごとの式を作り、残りを自分で直すと、ゴールの盤面と同じ式で24になること", () => {
    const formulas = [written, opened, enclosed, freed, solved].map(
      ({ stepIndex, phase, boardState }) => [
        stepIndex,
        phase,
        boardState.formula.tokens,
      ],
    );

    expect(formulas).toEqual([
      [1, "playing", parse("10+2×4+1").tokens],
      [2, "playing", parse("(10+2×4+1").tokens],
      [3, "playing", parse("(10+2)×4+1").tokens],
      [4, "playing", parse("(10−2)×4+1").tokens],
      [4, "solved", make24Tutorial.goal().formula.tokens],
    ]);
  });

  test("ルールは、印を押すだけでは通れない手順で伝えること", () => {
    const teachingKinds = make24Tutorial.steps
      .filter(({ introducedRuleId }) => introducedRuleId !== null)
      .map(({ kind }) => kind);

    expect(teachingKinds).toEqual(["enclose"]);
  });

  describe("押す所を示す手順の場合", () => {
    test("示した1回だけを受け付けること", () => {
      const refused = [
        write(started, "1"),
        write(written, "10+2×4−1"),
        moveCaret(moveCaret(written, 0), 3),
      ];

      expect(refused[0]).toBe(started);
      expect(refused[1]).toBe(written);
      expect(refused[2]?.boardState.formula.caret).toBe(0);
    });

    test("縦の線は、示した所まで1つずつ動かしても届くこと", () => {
      let progress = written;
      for (let caret = 6; caret >= 0; caret -= 1) {
        progress = moveCaret(progress, caret);
      }

      expect(findGuidedEdit(progress)).toEqual({
        type: "insert",
        token: { kind: "open" },
      });
    });

    test("示したとおりに押す途中で、直す所の印が付く式にならないこと", () => {
      const statuses = followEdits(started).map(
        ({ boardState }) => evaluateMake24Formula(boardState.formula).status,
      );

      expect(statuses.slice(0, -1)).toEqual(Array(6).fill("incomplete"));
      expect(statuses.at(-1)).toBe("valued");
    });

    test("先頭に入れた「(」の印の意味を、次の手順の一言で言うこと", () => {
      const statuses = followEdits(written).map(
        ({ boardState }) => evaluateMake24Formula(boardState.formula).status,
      );

      expect(statuses).toEqual(["valued", "awaiting-close"]);
      expect(getMessage(opened).headline).toContain("下線の「(」");
    });

    test("かっこを足すように言うのは、かっこの無い式の答えを見せた後にすること", () => {
      const before = getMessage(started);
      const after = getMessage(written);

      expect(before.headline).not.toContain("(");
      expect(after.headline).toBe(
        "掛け算を先に計算して19になりました\n先頭に「(」を入れて順番を変えます",
      );
    });
  });

  describe("閉じかっこを入れる所を選ばせる手順の場合", () => {
    /** 閉じかっこを入れられる所の全部で、入れてみた結果。 */
    const results = opened.boardState.formula.tokens.flatMap((_, index) => {
      const insertion = insertMake24FormulaToken(
        { ...opened.boardState.formula, caret: index + 1 },
        { kind: "close" },
      );
      return insertion.status === "inserted"
        ? [writeFormula(opened, insertion.formula)]
        : [];
    });

    test("入れられる所が2つ以上ある中で、10+2だけを囲む所を正しい手とすること", () => {
      const accepted = results.filter(({ violated }) => !violated);

      expect(results).toHaveLength(4);
      expect(accepted).toHaveLength(1);
      expect(accepted[0]?.stepIndex).toBe(3);
      expect(accepted[0]?.boardState.formula.tokens).toEqual(
        enclosed.boardState.formula.tokens,
      );
    });

    test("押す所を示さないこと", () => {
      expect(findGuidedEdit(opened)).toBeNull();
    });

    test.each([
      [
        "広く囲んだ",
        "(10+2×4)+1",
        "答えが19になりました\n「)」を消して10+2だけを囲みます",
      ],
      [
        "「(」を消した",
        "10+2×4+1",
        "10+2を「(」と「)」で囲んで\n先に計算します",
      ],
      [
        "囲む前に記号を替えた",
        "(10−2×4)+1",
        "「−」を「+」に戻して\n10+2を先に計算します",
      ],
      [
        "囲んでから記号を替えた",
        "(10−2)×4+1",
        "「−」を「+」に戻して\n10+2を先に計算します",
      ],
      [
        "数の順を変えた",
        "(2+10×4)+1",
        "式を10+2×4+1に戻して\n10+2だけを囲みます",
      ],
    ])("%s 式には、今の式から直す所を言うこと", (_, text, headline) => {
      const message = getMessage(write(opened, text));

      expect(message.headline).toBe(headline);
    });
  });

  describe("24から考えて、記号を選ばせる手順の場合", () => {
    test("縦の線を動かす所だけを示し、押す記号は示さないこと", () => {
      const caretEdit = findGuidedEdit(enclosed);
      const symbolEdit = findGuidedEdit(moveCaret(enclosed, 3));

      expect(caretEdit).toEqual({ type: "move-caret", caret: 3 });
      expect(symbolEdit).toBeNull();
    });

    test("記号を1つ替える手が何通りもある中で、8ができる手だけを正しい手とすること", () => {
      const results = replaceEachOperator(enclosed.boardState.formula).map(
        (formula) => writeFormula(enclosed, formula),
      );

      const accepted = results
        .filter(({ violated }) => !violated)
        .map(({ stepIndex, boardState }) => [
          stepIndex,
          boardState.formula.tokens,
        ]);

      expect(results).toHaveLength(9);
      expect(accepted).toEqual([[4, parse("(10−2)×4+1").tokens]]);
    });

    test("4と1から3を先に作っても、先へ進めること", () => {
      const { stepIndex } = write(enclosed, "10+2×(4−1)");

      expect(stepIndex).toBe(4);
    });

    test("8を作らない式でも、24になれば完成とすること", () => {
      const midway = write(enclosed, "(10×2)+4+1");
      const { phase } = write(midway, "(10×2)+4×1");

      expect(phase).toBe("solved");
    });

    test.each([
      {
        name: "10と2から別の数を作った",
        text: "(10×2)×4+1",
        headline: "10×2は20になりました\n8を作ると3を掛けて24になります",
      },
      {
        name: "10と2を先に計算しない",
        text: "10−2×4+1",
        headline: "10と2を先に計算して8を作ると\n3を掛けて24になります",
      },
    ])("$name 式には、8がどう24になるかを言うこと", ({ text, headline }) => {
      const message = getMessage(write(enclosed, text));

      expect(message.headline).toBe(headline);
    });

    test("まだ数が残っている式には、何も言わないこと", () => {
      const { violated } = write(enclosed, "(10−2)×4");

      expect(violated).toBe(false);
    });
  });

  describe("手を離した場合", () => {
    test("記号を2つまで替えただけでは、24に届かないこと", () => {
      const once = replaceEachOperator(freed.boardState.formula);
      const twice = once.flatMap(replaceEachOperator);

      const phases = [...once, ...twice].map(
        (formula) => writeFormula(freed, formula).phase,
      );

      expect(phases).toHaveLength(9 + 81);
      expect(phases).not.toContain("solved");
    });

    test.each([
      [
        "24以外の答えが出た",
        parse("(10−2)×4−1"),
        "答えが31になりました\n24になるように式を直します",
      ],
      [
        "記号が足りない",
        parse("(10 2)×4+1"),
        "下線の所に記号が足りません\n縦の線を動かして記号を入れます",
      ],
      [
        "「(」を閉じていない",
        { ...parse("(10−2)×(4+1"), awaitsClose: true },
        "下線の「(」を閉じる所に\n「)」を入れます",
      ],
    ])("%s 式には、直し方を言うこと", (_, formula, headline) => {
      const message = getMessage(writeFormula(freed, formula));

      expect(message.headline).toBe(headline);
    });

    test("手順に無い作り方でも、24になれば完成とすること", () => {
      const { phase } = write(freed, "(4−1)×(10−2)");

      expect(phase).toBe("solved");
    });

    test("閉じていない「(」があれば、手がかりで「)」を入れる所を示すこと", () => {
      const unclosed = writeFormula(freed, {
        ...parse("(10−2)×(4+1"),
        caret: 7,
        awaitsClose: true,
      });

      const edits = followEdits(unclosed)
        .slice(0, 2)
        .map(({ boardState }) => boardState.formula.tokens);

      expect(edits.at(-1)).toEqual(parse("(10−2)×(4+1)").tokens);
    });

    test.each(["(10−2)×4+1", "(4−1)×10+2", "", "2×1+(4", "10÷(2−1×2)+4"])(
      "「%s」からでも、手がかりどおりに押すと24になること",
      (text) => {
        const followed = followEdits({
          ...freed,
          boardState: { ...freed.boardState, formula: parse(text) },
        });

        expect(followed.at(-1)?.phase).toBe("solved");
      },
    );
  });
});

describe("describeMake24TutorialHint", () => {
  test.each([
    [
      "「(」を閉じていない",
      "(10−2)×(4+1",
      "下線の「(」を閉じる所に\n「)」を入れます",
      true,
    ],
    ["空の", "", "10と2をかっこで囲んで\n先に計算します"],
    ["10の後に2が無い", "(10−)×4+1", "10と2で8を作ります"],
    ["10と2から別の数を作った", "(10+2)×4−1", "10と2で8を作ります"],
    ["8を足している", "(10−2)+4−1", "8と3を掛けるので\n×を入れます"],
    [
      "4と1を囲んでいない",
      "(10−2)×4−1",
      "4と1をかっこで囲んで\n先に計算します",
    ],
    ["4と1を足している", "(10−2)×(4+1)", "8に掛ける3を\n4と1で作ります"],
  ])(
    "%s 式で、示す1回が何のためかを言うこと",
    (_, text, expected, awaitsClose = false) => {
      const { headline } = describeMake24TutorialHint({
        formula: { ...parse(text), awaitsClose },
        stepStartTokens: [],
      });

      expect(headline).toBe(expected);
    },
  );
});

describe("describeMake24TutorialFreePlay", () => {
  test.each([
    ["空の", "", "4つの数を全部使って\n24になる式を作りましょう"],
    [
      "数の残っている",
      "(10−2)×",
      "4つの数を全部使って\n24になる式を作りましょう",
    ],
    [
      "4つの数がそろった",
      "(10−2)×4+1",
      "式のほかの所も直して\n答えを24にしましょう",
    ],
  ])("%s 式に合う一言を返すこと", (_, text, expected) => {
    const { headline } = describeMake24TutorialFreePlay({
      formula: parse(text),
      stepStartTokens: [],
    });

    expect(headline).toBe(expected);
  });
});

describe("findMake24TutorialMadeRange", () => {
  test.each([
    ["囲んだ10+2", "(10+2)×4+1", { start: 0, end: 5 }],
    ["8になった10−2", "(10−2)×4+1", { start: 0, end: 5 }],
    ["先に3になった4−1", "10+2×(4−1)", { start: 4, end: 9 }],
  ])("%s の所を返すこと", (_, text, expected) => {
    const range = findMake24TutorialMadeRange({
      formula: parse(text),
      stepStartTokens: [],
    });

    expect(range).toEqual(expected);
  });
});

describe("getMake24TutorialProgressRatio", () => {
  test.each([
    ["始めの盤面", started, 0],
    ["式を書いた盤面", written, 1 / 5],
    ["手を離した盤面", freed, 4 / 5],
    ["24ができた盤面", solved, 1],
  ] as const)("%s の進み具合を返すこと", (_, progress, expected) => {
    const ratio = getMake24TutorialProgressRatio(
      progress.stepIndex,
      progress.phase === "solved",
    );

    expect(ratio).toBe(expected);
  });
});
