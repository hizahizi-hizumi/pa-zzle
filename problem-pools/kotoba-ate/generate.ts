import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { difficultyLevels } from "@/games/difficulty";
import {
  findKotobaAteLevel,
  type KotobaAteDifficulty,
  kotobaAteLevelCriteria,
} from "@/games/kotoba-ate/difficulty";
import {
  type KotobaAteAnswerWord,
  parseKotobaAteAnswerWords,
} from "@/games/kotoba-ate/problem/generation/answer-words";
import {
  createKotobaAteOpenedIndexRanking,
  listOpenableKotobaAteIndexes,
} from "@/games/kotoba-ate/problem/generation/opened-kana";
import {
  areSimilarKotobaAteAnswers,
  differsByOneKana,
} from "@/games/kotoba-ate/problem/generation/similar-words";
import { kotobaAteGuideWords } from "@/games/kotoba-ate/problem/guide-examples";
import { KOTOBA_ATE_GENERATOR_VERSION } from "@/games/kotoba-ate/problem/problem";
import {
  encodeKotobaAtePoolEntry,
  type KotobaAteProblemPool,
  type KotobaAteProblemPoolEntry,
  listKotobaAtePoolEntries,
} from "@/games/kotoba-ate/problem/problem-pool";
import type { KotobaAteWordLength } from "@/games/kotoba-ate/puzzle/word";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

const PER_LEVEL = 200;

const LOOKALIKE_COUNT_LEFT_TO_LUCK = 4;

/** この数だけ離れた問題までに、似た答えも、同じ場所に同じ文字が開く問題も置かない。 */
const NEIGHBOR_DISTANCE = 5;

const ORDER_ATTEMPT_LIMIT = 1000;

const SELECTION_SEED = "kotoba-ate-pool";

const usage = `Usage: bun run --cwd problem-pools generate kotoba-ate [--verify]

答えの一覧（problem/generation/answer-words-*.tsv）から、レベルごとに ${PER_LEVEL} 問までを選ぶ。
レベルは、言葉の文字数と開ける文字の場所だけで決まる。

  --verify  生成せず、同梱の問題集の全問を確かめ直し、分布を出す`;

const poolPath = fileURLToPath(
  new URL(
    "../../frontend/src/games/kotoba-ate/problem/problem-pool.json",
    import.meta.url,
  ),
);

const levels = difficultyLevels.map(({ id }) => id);

function readAnswerWords(
  wordLength: KotobaAteWordLength,
): KotobaAteAnswerWord[] {
  const path = new URL(
    `../../frontend/src/games/kotoba-ate/problem/generation/answer-words-${wordLength}.tsv`,
    import.meta.url,
  );
  return parseKotobaAteAnswerWords(readFileSync(path, "utf8"), wordLength);
}

function isLeftToLuck(word: string, words: readonly string[]): boolean {
  return (
    words.filter((other) => differsByOneKana(word, other)).length >=
    LOOKALIKE_COUNT_LEFT_TO_LUCK
  );
}

function selectLevel(
  level: KotobaAteDifficulty,
  usedAnswers: ReadonlySet<string>,
): KotobaAteProblemPoolEntry[] {
  const { wordLength, openedPlace } = kotobaAteLevelCriteria[level];
  const answerWords = readAnswerWords(wordLength);
  const words = answerWords.map(({ word }) => word);
  const rankOpenedIndexes = createKotobaAteOpenedIndexRanking(
    words,
    openedPlace,
  );
  return shuffleProblemValues(
    answerWords,
    createProblemSeededRandom(`${SELECTION_SEED}/answers/${level}`),
  )
    .filter(
      ({ word }) =>
        !usedAnswers.has(word) &&
        !kotobaAteGuideWords.has(word) &&
        !isLeftToLuck(word, words),
    )
    .flatMap(({ word, spelling }) => {
      const [openedIndex] = rankOpenedIndexes(word);
      return openedIndex === undefined
        ? []
        : [{ answer: word, answerSpelling: spelling, openedIndex }];
    })
    .slice(0, PER_LEVEL);
}

function opensSameKana(
  { answer, openedIndex }: KotobaAteProblemPoolEntry,
  other: KotobaAteProblemPoolEntry,
): boolean {
  return (
    openedIndex === other.openedIndex &&
    answer[openedIndex] === other.answer[openedIndex]
  );
}

function mustBeApart(
  entry: KotobaAteProblemPoolEntry,
  other: KotobaAteProblemPoolEntry,
): boolean {
  return (
    areSimilarKotobaAteAnswers(entry.answer, other.answer) ||
    opensSameKana(entry, other)
  );
}

function tryToSpreadSimilarProblems(
  entries: readonly KotobaAteProblemPoolEntry[],
  random: ProblemRandom,
): KotobaAteProblemPoolEntry[] | null {
  const left = shuffleProblemValues(entries, random);
  const ordered: KotobaAteProblemPoolEntry[] = [];
  while (left.length > 0) {
    const neighbors = ordered.slice(-NEIGHBOR_DISTANCE);
    const next = left.findIndex((entry) =>
      neighbors.every((neighbor) => !mustBeApart(neighbor, entry)),
    );
    if (next < 0) {
      return null;
    }
    ordered.push(...left.splice(next, 1));
  }
  return ordered;
}

function orderLevel(
  level: KotobaAteDifficulty,
  entries: readonly KotobaAteProblemPoolEntry[],
): KotobaAteProblemPoolEntry[] {
  for (let attempt = 0; attempt < ORDER_ATTEMPT_LIMIT; attempt += 1) {
    const ordered = tryToSpreadSimilarProblems(
      entries,
      createProblemSeededRandom(`${SELECTION_SEED}/order/${level}/${attempt}`),
    );
    if (ordered !== null) {
      return ordered;
    }
  }
  throw new Error(`レベル${level}の似た問題を離して並べられない`);
}

function generate(): void {
  const usedAnswers = new Set<string>();
  const poolLevels = levels.map((level) => {
    const entries = selectLevel(level, usedAnswers);
    for (const { answer } of entries) {
      usedAnswers.add(answer);
    }
    console.log(`レベル${level} ${entries.length}問`);
    return [
      level,
      orderLevel(level, entries).map(encodeKotobaAtePoolEntry),
    ] as const;
  });
  const pool: KotobaAteProblemPool = {
    generatorVersion: KOTOBA_ATE_GENERATOR_VERSION,
    levels: Object.fromEntries(
      poolLevels,
    ) as unknown as KotobaAteProblemPool["levels"],
  };
  writeFileSync(poolPath, `${JSON.stringify(pool)}\n`);
}

function verifyEntry(
  level: KotobaAteDifficulty,
  entry: KotobaAteProblemPoolEntry,
  answerWords: readonly KotobaAteAnswerWord[],
): string[] {
  const { answer, answerSpelling, openedIndex } = entry;
  const checks: readonly [string, boolean][] = [
    [
      "答えの一覧にある",
      answerWords.some(
        ({ word, spelling }) => word === answer && spelling === answerSpelling,
      ),
    ],
    ["レベルの基準", findKotobaAteLevel(entry) === level],
    [
      "1回押すだけで入る文字を開ける",
      listOpenableKotobaAteIndexes(
        answer,
        kotobaAteLevelCriteria[level].openedPlace,
      ).includes(openedIndex),
    ],
    [
      "似た言葉が多すぎない",
      !isLeftToLuck(
        answer,
        answerWords.map(({ word }) => word),
      ),
    ],
    [
      "遊び方とチュートリアルの言葉を使わない",
      !kotobaAteGuideWords.has(answer),
    ],
  ];
  return checks.filter(([, passed]) => !passed).map(([name]) => name);
}

function countValues(values: readonly (number | string)[]): string {
  return [...Map.groupBy(values, (value) => value)]
    .toSorted(([, left], [, right]) => right.length - left.length)
    .slice(0, 6)
    .map(([value, group]) => `${value}:${group.length}`)
    .join(" ");
}

function verify(): void {
  const failures: string[] = [];
  for (const level of levels) {
    const entries = listKotobaAtePoolEntries(level);
    const answerWords = readAnswerWords(
      kotobaAteLevelCriteria[level].wordLength,
    );
    for (const [index, entry] of entries.entries()) {
      const name = `レベル${level}の${index + 1}問目（${entry.answer}）`;
      failures.push(
        ...verifyEntry(level, entry, answerWords).map(
          (problem) => `${name}: ${problem}`,
        ),
      );
      const near = entries
        .slice(index + 1, index + 1 + NEIGHBOR_DISTANCE)
        .filter((other) => mustBeApart(entry, other));
      failures.push(
        ...near.map(({ answer }) => `${name}: 似た問題 ${answer} が近い`),
      );
    }
    const openings = entries.map(
      ({ answer, openedIndex }) =>
        `${openedIndex + 1}文字目${answer[openedIndex]}`,
    );
    console.log(
      [
        `レベル${level} ${entries.length}問（一覧 ${answerWords.length}語）`,
        `開く場所 ${countValues(entries.map(({ openedIndex }) => openedIndex + 1))}`,
        `開く文字 ${countValues(openings)}`,
      ].join("\n  "),
    );
  }
  const answers = levels.flatMap((level) =>
    listKotobaAtePoolEntries(level).map(({ answer }) => answer),
  );
  if (new Set(answers).size < answers.length) {
    failures.push("答えが重なる");
  }
  if (failures.length > 0) {
    throw new Error(
      `問題集の${failures.length}件が合わない\n${failures.join("\n")}`,
    );
  }
  console.log(`全${answers.length}問を確かめ直し、合わないものは無い`);
}

const { values: options } = parseArgs({
  options: { verify: { type: "boolean" }, help: { type: "boolean" } },
});
if (options.help) {
  console.log(usage);
} else if (options.verify) {
  verify();
} else {
  generate();
}
