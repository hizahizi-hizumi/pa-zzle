import type { KotobaAteProblem } from "@/games/kotoba-ate/problem/problem";
import type { KotobaAteWord } from "@/games/kotoba-ate/puzzle/word";

export const kotobaAteTutorialExamples = {
  /** 手順で解かせる問題。`guesses` は手順で決定する並び。 */
  lesson: {
    problem: { answer: "かみなり", openedIndex: 2 },
    guesses: ["くきなか", "けかなみ"],
  },
  /** 入口で見せる、当て終えた盤面。 */
  goal: {
    problem: { answer: "ひまわり", openedIndex: 2 },
    guesses: ["まいわり", "ひまわり"],
  },
} as const satisfies Record<
  string,
  { problem: KotobaAteProblem; guesses: readonly KotobaAteWord[] }
>;

const tutorialWords: readonly KotobaAteWord[] = Object.values(
  kotobaAteTutorialExamples,
).flatMap(({ problem, guesses }) => [problem.answer, ...guesses]);

const howToPlayAnswers = [
  "しんごう",
  "いっぱい",
  "うけつけ",
  "うんそう",
  "せーたー",
  "はんせい",
  "ぎんゆうしじん",
] as const;

/** 遊び方の図に出る答えと、手がかりのとおりに押すとそろう並びのすべて。 */
export const kotobaAteHowToPlayWords: readonly KotobaAteWord[] = [
  ...howToPlayAnswers,
  "うちゅう",
  "かんごし",
  "かんしう",
  "かんしゃ",
  "しんこう",
  "しんどう",
  "しんぼう",
  "しんゆう",
  "しんよう",
  "だんこう",
  "だんごう",
  "ぬんうし",
  "はなれる",
  "まんなか",
];

/** 答えや使い方を見せるので、問題集の答えにしない言葉。 */
export const kotobaAteGuideWords: ReadonlySet<KotobaAteWord> = new Set([
  ...tutorialWords,
  ...kotobaAteHowToPlayWords,
]);
