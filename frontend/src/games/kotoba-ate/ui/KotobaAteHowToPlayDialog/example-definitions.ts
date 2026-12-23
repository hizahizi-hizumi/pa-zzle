import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";
import type { KotobaAteBoardFigure } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import type { KotobaAteKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import type { KotobaAteActionKeyName } from "@/games/kotoba-ate/ui/keyboard/key-labels";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

export type KotobaAteHowToPlayExample = {
  problem: KotobaAteProblem;
  draft: string;
  /** 例の言葉を、本番の辞書が受け付けるか。手がかりの途中で決定する言葉も同じ。 */
  draftAccepted: boolean;
  rows: Pick<
    KotobaAteBoardFigure,
    "firstRowIndex" | "rowCount" | "showsNotice"
  >;
  /** 出す列の、いちばん上の文字。 */
  columns: readonly KotobaAteKana[];
  actions: readonly KotobaAteActionKeyName[];
  /** 手がかりで示す、押す順のキー。 */
  steps: readonly KotobaAteKey[];
};

const problem = {
  opener: "うちゅう",
  answer: "しんごう",
} as const satisfies KotobaAteProblem;

export const howToPlayAnswer = problem.answer;

export const goalFigure = {
  problem,
  answerSpelling: "信号",
  guesses: ["こしょう", "しんゆう", "しんごう"],
} as const satisfies {
  problem: KotobaAteProblem;
  answerSpelling: string;
  guesses: readonly KotobaAteWord[];
};

export const exhaustedFigure = {
  problem,
  guesses: [
    "こしょう",
    "しょてん",
    "しんゆう",
    "しんこう",
    "しんぼう",
    "しんどう",
  ],
} as const satisfies {
  problem: KotobaAteProblem;
  guesses: readonly KotobaAteWord[];
};

const submitKey = { type: "submit" } as const satisfies KotobaAteKey;
const guessRow = {
  firstRowIndex: 1,
  rowCount: 1,
  showsNotice: false,
} as const;
const guessRowWithNotice = { ...guessRow, showsNotice: true } as const;

function createSubmitExample(
  draft: KotobaAteWord,
  {
    problem: exampleProblem = problem,
    rows = guessRow,
    draftAccepted = true,
  }: Partial<
    Pick<KotobaAteHowToPlayExample, "problem" | "rows" | "draftAccepted">
  > = {},
): KotobaAteHowToPlayExample {
  return {
    problem: exampleProblem,
    draft,
    draftAccepted,
    rows,
    columns: [],
    actions: ["submit"],
    steps: [submitKey],
  };
}

export const markRuleExample = createSubmitExample("こしょう");

export const openerRuleExample = createSubmitExample("こしょう", {
  rows: { firstRowIndex: 0, rowCount: 3, showsNotice: true },
});

const repeatedKanaWord = "うちゅう";
const repeatedKanaOpener = "こしょう";

export const repeatedKanaRuleExamples = [
  createSubmitExample(repeatedKanaWord, {
    problem: { opener: repeatedKanaOpener, answer: problem.answer },
  }),
  createSubmitExample(repeatedKanaWord, {
    problem: { opener: repeatedKanaOpener, answer: "こうどう" },
  }),
] as const;

export const kanaFormRuleExamples = [
  createSubmitExample("だんこう"),
  createSubmitExample("だんごう"),
] as const;

export const acceptedWordRuleExamples = [
  createSubmitExample("はなれる", { rows: guessRowWithNotice }),
  createSubmitExample("はなれた", {
    draftAccepted: false,
    rows: guessRowWithNotice,
  }),
] as const;

export const repeatedWordRuleExample = createSubmitExample(problem.opener, {
  rows: { firstRowIndex: 0, rowCount: 2, showsNotice: true },
});

export const katakanaRuleExample = createSubmitExample("せーたー");

export const knownWrongWordRuleExample = createSubmitExample("しょてん", {
  rows: { firstRowIndex: 0, rowCount: 2, showsNotice: false },
});

function listKanaSteps(word: string): readonly KotobaAteKey[] {
  return Array.from(word, (kana) => ({ type: "kana", kana }));
}

export const typeOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "",
  draftAccepted: false,
  rows: guessRowWithNotice,
  columns: ["な", "ま"],
  actions: [],
  steps: listKanaSteps("のみものの"),
};

export const changeFormOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "かっは",
  draftAccepted: false,
  rows: guessRow,
  columns: [],
  actions: ["changeForm"],
  steps: [{ type: "changeForm" }, { type: "changeForm" }],
};

export const eraseOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "かたこと",
  draftAccepted: true,
  rows: guessRow,
  columns: [],
  actions: ["erase"],
  steps: [{ type: "erase" }],
};

export const incompleteOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "かたこ",
  draftAccepted: false,
  rows: guessRowWithNotice,
  columns: [],
  actions: ["submit"],
  steps: [submitKey],
};

export const submitOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "だんごう",
  draftAccepted: true,
  rows: { firstRowIndex: 0, rowCount: 3, showsNotice: true },
  columns: kotobaAteKeyColumns.flatMap(([top]) => top ?? []),
  actions: ["changeForm", "erase", "submit"],
  steps: [submitKey],
};

export const replaceOperationExample: KotobaAteHowToPlayExample = {
  problem,
  draft: "はなれた",
  draftAccepted: false,
  rows: guessRowWithNotice,
  columns: ["た", "な"],
  actions: ["changeForm", "erase", "submit"],
  steps: [
    submitKey,
    { type: "erase" },
    { type: "kana", kana: "て" },
    submitKey,
    { type: "kana", kana: "な" },
  ],
};

export const howToPlayExamples: readonly KotobaAteHowToPlayExample[] = [
  markRuleExample,
  openerRuleExample,
  ...repeatedKanaRuleExamples,
  ...kanaFormRuleExamples,
  ...acceptedWordRuleExamples,
  repeatedWordRuleExample,
  katakanaRuleExample,
  knownWrongWordRuleExample,
  typeOperationExample,
  changeFormOperationExample,
  eraseOperationExample,
  submitOperationExample,
  incompleteOperationExample,
  replaceOperationExample,
];

/** 問題集を作るときに避ける言葉。ほかの例の言葉は、できた問題集に無いものを選ぶ。 */
export const reservedHowToPlayWords: ReadonlySet<KotobaAteWord> = new Set([
  problem.opener,
  problem.answer,
  markRuleExample.draft,
]);

/** 問題集の答えにも最初の1語にも出ない言葉。 */
export const howToPlayWords: ReadonlySet<KotobaAteWord> = new Set([
  ...goalFigure.guesses,
  ...exhaustedFigure.guesses,
  ...howToPlayExamples.flatMap(({ problem: { opener, answer }, draft }) => [
    opener,
    answer,
    draft,
  ]),
]);
