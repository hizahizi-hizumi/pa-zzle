import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { gzipSync } from "node:zlib";
import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  classifyKotobaAteProblem,
  findKotobaAteLevel,
  type KotobaAteDifficulty,
  kotobaAteAnalysisScope,
  kotobaAteLevelCriteria,
} from "@/games/kotoba-ate/difficulty";
import {
  analyzeKotobaAteCandidates,
  analyzeKotobaAteNarrowing,
  countKotobaAteLookalikes,
} from "@/games/kotoba-ate/problem/difficulty-analysis";
import {
  formatKotobaAteAnswerWords,
  type KotobaAteAnswerWord,
  parseKotobaAteAnswerWords,
} from "@/games/kotoba-ate/problem/generation/answer-words";
import { countKotobaAteCarefulGuesses } from "@/games/kotoba-ate/problem/generation/careful-narrowing";
import {
  createKotobaAteMarkTable,
  KOTOBA_ATE_MARK_PATTERN_COUNT,
  type KotobaAteMarkTable,
} from "@/games/kotoba-ate/problem/generation/mark-table";
import { countKotobaAteNaiveGuesses } from "@/games/kotoba-ate/problem/generation/naive-play";
import { KOTOBA_ATE_GENERATOR_VERSION } from "@/games/kotoba-ate/problem/problem";
import {
  encodeKotobaAtePoolEntry,
  type KotobaAteProblemPool,
  type KotobaAteProblemPoolEntry,
  listKotobaAtePoolEntries,
  measureKotobaAteProblemFeatures,
} from "@/games/kotoba-ate/problem/problem-pool";
import { selectKotobaAteProblemForDifficulty } from "@/games/kotoba-ate/problem-selection";
import {
  KOTOBA_ATE_GUESS_LIMIT,
  markKotobaAteWord,
} from "@/games/kotoba-ate/puzzle/rules";
import {
  KOTOBA_ATE_WORD_LENGTH,
  type KotobaAteWord,
} from "@/games/kotoba-ate/puzzle/word";
import { kotobaAteHowToPlayExample } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-words";
import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

const PER_LEVEL = 200;

/** 終わりの2文字が同じ答えの、レベルごとの上限。どのレベルも問題数がそろう、最も小さい数。 */
const ENDING_LIMIT = 5;
const ENDING_LENGTH = 2;

/** この数だけ離れた問題までに、似た答えを置かない。 */
const NEIGHBOR_DISTANCE = 5;

const ORDER_ATTEMPT_LIMIT = 1000;

const SELECTION_SEED = "kotoba-ate-pool";

const usage = `Usage: bun run generate:kotoba-ate-pool [--verify]

答えの一覧の言葉どうしの、最初の1語と答えの組をすべて分類し、レベルごとに ${PER_LEVEL} 問を選ぶ。
使える答えの少ないレベルから、よく使われる答えを優先して選び、最初の1語は残る言葉の数が散るように選ぶ。答えと最初の1語は、それぞれ問題集の全体で1回だけ使い、
終わりの2文字が同じ答えはレベルごとに ${ENDING_LIMIT} 問までにする。レベルの中は混ぜて、似た答えを ${NEIGHBOR_DISTANCE} 問以内に置かない。

  --verify  生成せず、同梱の問題集の全問を、色の判定から別の手順で確かめ直し、分布と解き方ごとの結果を出す`;

const poolPath = fileURLToPath(
  new URL("../src/games/kotoba-ate/problem/problem-pool.json", import.meta.url),
);
const answerWordsPath = fileURLToPath(
  new URL(
    "../src/games/kotoba-ate/problem/generation/answer-words.tsv",
    import.meta.url,
  ),
);
const studiedAnswersPath = fileURLToPath(
  new URL(
    "../../docs/パズル/導入調査/ことば当て/調査コード/kotoba_ate_answers_4.tsv",
    import.meta.url,
  ),
);

const levels = difficultyLevels.map(({ id }) => id);

const guideWords: ReadonlySet<KotobaAteWord> = new Set([
  kotobaAteHowToPlayExample.problem.opener,
  kotobaAteHowToPlayExample.problem.answer,
  ...kotobaAteHowToPlayExample.guesses,
]);

type StudiedAnswer = KotobaAteAnswerWord & { frequency: number };

function readStudiedAnswers(): StudiedAnswer[] {
  const [header, ...lines] = readFileSync(studiedAnswersPath, "utf8")
    .trimEnd()
    .split("\n")
    .map((line) => line.split("\t"));
  function readColumn(line: readonly string[], name: string): string {
    return line[header!.indexOf(name)]!;
  }
  return lines
    .filter((line) => readColumn(line, "採否") === "採る")
    .map((line) => ({
      word: readColumn(line, "読み"),
      spelling: readColumn(line, "表記"),
      frequency: Number(readColumn(line, "頻度の値")),
    }));
}

type Candidate = Omit<KotobaAteProblemPoolEntry, "answerSpelling">;

type CandidatesByAnswer = Map<KotobaAteWord, Candidate[]>;

type Supply = {
  candidates: Record<KotobaAteDifficulty, CandidatesByAnswer>;
  guessLimitCounts: Record<KotobaAteDifficulty, number>;
};

function createLevelRecord<T>(
  createValue: (level: KotobaAteDifficulty) => T,
): Record<KotobaAteDifficulty, T> {
  return Object.fromEntries(
    levels.map((level) => [level, createValue(level)]),
  ) as Record<KotobaAteDifficulty, T>;
}

function groupBy<T, K>(
  values: Iterable<T>,
  getKey: (value: T) => K,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const value of values) {
    const key = getKey(value);
    const group = groups.get(key);
    if (group) {
      group.push(value);
    } else {
      groups.set(key, [value]);
    }
  }
  return groups;
}

/** 同じ最初の1語で同じ色が付く答えは、残る言葉が同じになるので、まとめて絞り方を調べる。 */
function classifyEveryPair(table: KotobaAteMarkTable): Supply {
  const { words, patterns } = table;
  const supply: Supply = {
    candidates: createLevelRecord((): CandidatesByAnswer => new Map()),
    guessLimitCounts: createLevelRecord(() => 0),
  };
  for (const [openerIndex, opener] of words.entries()) {
    const groups = groupBy(
      [...words.keys()].filter((index) => index !== openerIndex),
      (index) => patterns[openerIndex * words.length + index]!,
    );
    for (const group of groups.values()) {
      const candidateCount = group.length;
      if (candidateCount > kotobaAteAnalysisScope.maximumCandidateCount) {
        continue;
      }
      const listed = group.flatMap((index) => {
        const answer = words[index]!;
        const lookalikeCount = countKotobaAteLookalikes(words, group, answer);
        const level = findKotobaAteLevel({ candidateCount, lookalikeCount });
        return level === null ? [] : [{ answer, lookalikeCount, level }];
      });
      if (listed.length === 0) {
        continue;
      }
      const { guaranteedGuessCount, targetGuessCount } =
        analyzeKotobaAteNarrowing(group, table);
      for (const { answer, lookalikeCount, level } of listed) {
        if (guaranteedGuessCount > KOTOBA_ATE_GUESS_LIMIT) {
          supply.guessLimitCounts[level] += 1;
          continue;
        }
        const byAnswer = supply.candidates[level];
        const candidate = {
          opener,
          answer,
          candidateCount,
          lookalikeCount,
          targetGuessCount,
        };
        const others = byAnswer.get(answer);
        if (others) {
          others.push(candidate);
        } else {
          byAnswer.set(answer, [candidate]);
        }
      }
    }
  }
  return supply;
}

function getEnding(word: KotobaAteWord): string {
  return word.slice(-ENDING_LENGTH);
}

function countDifferentKana(word: KotobaAteWord, other: KotobaAteWord): number {
  return [...word].filter((kana, index) => kana !== other[index]).length;
}

function areAnswersSimilar(word: KotobaAteWord, other: KotobaAteWord): boolean {
  return (
    getEnding(word) === getEnding(other) || countDifferentKana(word, other) <= 1
  );
}

/** 残る言葉の数がレベルの範囲に広く散るよう、範囲から無作為に選んだ数に最も近い組を選ぶ。 */
function pickCandidate(
  level: KotobaAteDifficulty,
  candidates: readonly Candidate[],
  random: ProblemRandom,
): Candidate | undefined {
  const { minimum, maximum } = kotobaAteLevelCriteria[level].candidateCount;
  const aimedCount = minimum + random() * (maximum - minimum);
  return shuffleProblemValues(candidates, random).toSorted(
    (left, right) =>
      Math.abs(left.candidateCount - aimedCount) -
      Math.abs(right.candidateCount - aimedCount),
  )[0];
}

function selectLevel(
  level: KotobaAteDifficulty,
  candidates: CandidatesByAnswer,
  answers: readonly StudiedAnswer[],
  usedAnswers: Set<KotobaAteWord>,
  usedOpeners: Set<KotobaAteWord>,
  random: ProblemRandom,
): KotobaAteProblemPoolEntry[] {
  const entries: KotobaAteProblemPoolEntry[] = [];
  const endingCounts = new Map<string, number>();
  for (const { word, spelling } of answers) {
    const ending = getEnding(word);
    const endingCount = endingCounts.get(ending) ?? 0;
    if (
      guideWords.has(word) ||
      usedAnswers.has(word) ||
      endingCount >= ENDING_LIMIT
    ) {
      continue;
    }
    const candidate = pickCandidate(
      level,
      (candidates.get(word) ?? []).filter(
        ({ opener }) => !guideWords.has(opener) && !usedOpeners.has(opener),
      ),
      random,
    );
    if (candidate === undefined) {
      continue;
    }
    entries.push({ ...candidate, answerSpelling: spelling });
    usedAnswers.add(word);
    usedOpeners.add(candidate.opener);
    endingCounts.set(ending, endingCount + 1);
    if (entries.length === PER_LEVEL) {
      break;
    }
  }
  return entries;
}

function tryToSpreadSimilarAnswers(
  entries: readonly KotobaAteProblemPoolEntry[],
  random: ProblemRandom,
): KotobaAteProblemPoolEntry[] | null {
  const left = shuffleProblemValues(entries, random);
  const ordered: KotobaAteProblemPoolEntry[] = [];
  while (left.length > 0) {
    const neighbors = ordered.slice(-NEIGHBOR_DISTANCE);
    const next = left.findIndex(({ answer }) =>
      neighbors.every(
        (neighbor) => !areAnswersSimilar(neighbor.answer, answer),
      ),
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
    const ordered = tryToSpreadSimilarAnswers(
      entries,
      createProblemSeededRandom(`${SELECTION_SEED}/order/${level}/${attempt}`),
    );
    if (ordered !== null) {
      return ordered;
    }
  }
  throw new Error(`レベル${level}の似た答えを離して並べられない`);
}

function generate(): void {
  const answers = readStudiedAnswers().toSorted(
    (left, right) =>
      right.frequency - left.frequency || (left.word < right.word ? -1 : 1),
  );
  const answerWordsText = formatKotobaAteAnswerWords(answers);
  const table = createKotobaAteMarkTable(
    parseKotobaAteAnswerWords(answerWordsText).map(({ word }) => word),
  );
  const { candidates, guessLimitCounts } = classifyEveryPair(table);
  console.log(
    "レベル | 分類に当たった組 | うち回数以内に当て切れない組 | 使える答え",
  );
  for (const level of levels) {
    const pairCount = [...candidates[level].values()].flat().length;
    console.log(
      `${level} | ${pairCount + guessLimitCounts[level]} | ${guessLimitCounts[level]} | ${candidates[level].size}`,
    );
  }

  const usedAnswers = new Set<KotobaAteWord>();
  const usedOpeners = new Set<KotobaAteWord>();
  const selected = createLevelRecord((): KotobaAteProblemPoolEntry[] => []);
  for (const level of levels.toSorted(
    (left, right) => candidates[left].size - candidates[right].size,
  )) {
    const entries = selectLevel(
      level,
      candidates[level],
      answers,
      usedAnswers,
      usedOpeners,
      createProblemSeededRandom(`${SELECTION_SEED}/openers/${level}`),
    );
    if (entries.length < PER_LEVEL) {
      throw new Error(`レベル${level}は${entries.length}問しか選べない`);
    }
    selected[level] = orderLevel(level, entries);
    const frequencies = entries.map(
      ({ answer }) => answers.find(({ word }) => word === answer)!.frequency,
    );
    console.log(
      `レベル${level} 答えの頻度の値 ${formatDistribution(frequencies)}`,
    );
  }

  const pool: KotobaAteProblemPool = {
    generatorVersion: KOTOBA_ATE_GENERATOR_VERSION,
    levels: createLevelRecord((level) =>
      selected[level].map(encodeKotobaAtePoolEntry),
    ),
  };
  writeFileSync(answerWordsPath, answerWordsText);
  writeFileSync(poolPath, `${JSON.stringify(pool)}\n`);
}

function formatDistribution(values: readonly number[]): string {
  const sorted = values.toSorted((left, right) => left - right);
  return [0, 0.1, 0.5, 0.9, 1]
    .map((ratio) => sorted[Math.floor(ratio * (sorted.length - 1))])
    .join("/");
}

function formatPercentage(count: number, total: number): string {
  return `${Math.round((count / total) * 100)}%`;
}

function formatCounts(values: readonly (number | string)[]): string {
  return [...groupBy(values, (value) => value)]
    .toSorted(([left], [right]) => (left < right ? -1 : 1))
    .map(([value, group]) => `${value}:${group.length}`)
    .join(" ");
}

// --- 確かめ直し。生成と同じ関数を通さず、色の判定（puzzle/rules.ts）から数え直す。

type MarkReader = (guess: number, answer: number) => number;

function createRuleMarkReader(words: readonly KotobaAteWord[]): MarkReader {
  const digits = { absent: 0, elsewhere: 1, exact: 2 };
  const patterns = Uint8Array.from(
    words.flatMap((guess) =>
      words.map((answer) =>
        markKotobaAteWord(guess, answer).reduce(
          (pattern, mark) => pattern * 3 + digits[mark],
          0,
        ),
      ),
    ),
  );
  return (guess, answer) => patterns[guess * words.length + answer]!;
}

type GuessCost = (
  groupSizes: readonly number[],
  isCandidate: boolean,
) => number;

const guessCosts: readonly GuessCost[] = [
  (groupSizes, isCandidate) =>
    groupSizes.reduce((sum, size) => sum + size * size, 0) -
    (isCandidate ? 1 : 0),
  (groupSizes) => Math.max(...groupSizes) * 1000 - groupSizes.length,
];

/** 残る言葉のそれぞれを当てる回数。残る言葉ごとに、最初から最後まで入れてみて数える。 */
function replayCarefulGuesses(
  candidates: readonly number[],
  wordCount: number,
  readMarks: MarkReader,
  getCost: GuessCost,
): number[] {
  const chosenGuesses = new Map<string, number>();
  function chooseGuess(left: readonly number[]): number {
    if (left.length <= 2) {
      return left[0]!;
    }
    const inside = new Set(left);
    let best = { cost: Number.POSITIVE_INFINITY, isCandidate: false, guess: 0 };
    const sizes = new Array<number>(KOTOBA_ATE_MARK_PATTERN_COUNT);
    for (let guess = wordCount - 1; guess >= 0; guess -= 1) {
      sizes.fill(0);
      for (const candidate of left) {
        sizes[readMarks(guess, candidate)]! += 1;
      }
      const isCandidate = inside.has(guess);
      const cost = getCost(
        sizes.filter((size) => size > 0),
        isCandidate,
      );
      if (
        cost < best.cost ||
        (cost === best.cost && (isCandidate || !best.isCandidate))
      ) {
        best = { cost, isCandidate, guess };
      }
    }
    return best.guess;
  }
  return candidates.map((answer) => {
    let left = candidates;
    for (let guessCount = 1; ; guessCount += 1) {
      const key = left.join();
      const guess = chosenGuesses.get(key) ?? chooseGuess(left);
      chosenGuesses.set(key, guess);
      if (guess === answer) {
        return guessCount;
      }
      left = left.filter(
        (candidate) =>
          candidate !== guess &&
          readMarks(guess, candidate) === readMarks(guess, answer),
      );
    }
  });
}

function countWordsByGap(
  words: readonly KotobaAteWord[],
  answer: KotobaAteWord,
): number {
  return Math.max(
    ...Array.from({ length: KOTOBA_ATE_WORD_LENGTH }, (_, position) => {
      const pattern = new RegExp(
        `^${answer.slice(0, position)}.${answer.slice(position + 1)}$`,
      );
      return words.filter((word) => pattern.test(word)).length;
    }),
  );
}

function verifyEntry(
  level: KotobaAteDifficulty,
  entry: KotobaAteProblemPoolEntry,
  answerWords: readonly KotobaAteAnswerWord[],
  readMarks: MarkReader,
): { problems: string[]; guaranteedGuessCount: number } {
  const words = answerWords.map(({ word }) => word);
  const opener = words.indexOf(entry.opener);
  const answer = words.indexOf(entry.answer);
  if (opener < 0 || answer < 0 || opener === answer) {
    return { problems: ["言葉が成り立たない"], guaranteedGuessCount: 0 };
  }
  const candidates = [...words.keys()].filter(
    (index) => readMarks(opener, index) === readMarks(opener, answer),
  );
  const lookalikeCount = countWordsByGap(
    candidates.map((index) => words[index]!),
    entry.answer,
  );
  const [expected, worst] = guessCosts.map((getCost) =>
    replayCarefulGuesses(candidates, words.length, readMarks, getCost),
  );
  const guaranteedGuessCount = Math.min(
    Math.max(...expected!),
    Math.max(...worst!),
  );
  const guessCountSum = expected!.reduce((sum, count) => sum + count, 0);
  const targetGuessCount = Math.floor(
    (guessCountSum + candidates.length - 1) / candidates.length,
  );
  const criteria = kotobaAteLevelCriteria[level];
  const checks: readonly [string, boolean][] = [
    ["表記", answerWords[answer]!.spelling === entry.answerSpelling],
    ["残る言葉の数", candidates.length === entry.candidateCount],
    ["似た言葉の数", lookalikeCount === entry.lookalikeCount],
    ["目安の回数", targetGuessCount === entry.targetGuessCount],
    ["回数以内に当て切れる", guaranteedGuessCount <= KOTOBA_ATE_GUESS_LIMIT],
    [
      "レベルの基準",
      isInNumericRange(candidates.length, criteria.candidateCount) &&
        isInNumericRange(lookalikeCount, criteria.lookalikeCount),
    ],
    [
      "遊び方の例の言葉を使わない",
      !guideWords.has(entry.opener) && !guideWords.has(entry.answer),
    ],
  ];
  return {
    problems: checks.filter(([, passed]) => !passed).map(([name]) => name),
    guaranteedGuessCount,
  };
}

/** 終わりの2文字が同じか、1か所だけ違う答えの組の、離れている問題数。 */
function listSimilarAnswerDistances(
  answers: readonly KotobaAteWord[],
): number[] {
  return answers.flatMap((answer, index) =>
    answers.slice(index + 1).flatMap((other, offset) => {
      const differences = [...answer].map((kana, at) => kana !== other[at]);
      const sameEnding = !differences.slice(-ENDING_LENGTH).includes(true);
      return sameEnding || differences.filter(Boolean).length === 1
        ? [offset + 1]
        : [];
    }),
  );
}

function verify(): void {
  const answerWords = parseKotobaAteAnswerWords(
    readFileSync(answerWordsPath, "utf8"),
  );
  const words = answerWords.map(({ word }) => word);
  const readMarks = createRuleMarkReader(words);
  const failures: string[] = [];
  const guaranteedGuessCounts = createLevelRecord((): number[] => []);
  for (const level of levels) {
    const entries = listKotobaAtePoolEntries(level);
    if (entries.length !== PER_LEVEL) {
      failures.push(`レベル${level}が${entries.length}問`);
    }
    for (const [index, entry] of entries.entries()) {
      const { problems, guaranteedGuessCount } = verifyEntry(
        level,
        entry,
        answerWords,
        readMarks,
      );
      guaranteedGuessCounts[level].push(guaranteedGuessCount);
      failures.push(
        ...problems.map((name) => `レベル${level}の${index + 1}問目: ${name}`),
      );
    }
    const answers = entries.map(({ answer }) => answer);
    const nearCount = listSimilarAnswerDistances(answers).filter(
      (distance) => distance <= NEIGHBOR_DISTANCE,
    ).length;
    if (nearCount > 0) {
      failures.push(`レベル${level}の近くに似た答えが${nearCount}組`);
    }
    const endingCounts = [...groupBy(answers, getEnding).values()].map(
      (group) => group.length,
    );
    if (Math.max(...endingCounts) > ENDING_LIMIT) {
      failures.push(`レベル${level}の語尾が上限を超える`);
    }
  }
  const everyEntry = levels.flatMap(listKotobaAtePoolEntries);
  for (const key of ["answer", "opener"] as const) {
    if (
      new Set(everyEntry.map((entry) => entry[key])).size < everyEntry.length
    ) {
      failures.push(`${key} が重なる`);
    }
  }
  printStatistics(words, guaranteedGuessCounts);
  if (failures.length > 0) {
    throw new Error(
      `問題集の${failures.length}件が合わない\n${failures.join("\n")}`,
    );
  }
  console.log(`全${everyEntry.length}問を確かめ直し、合わないものは無い`);
}

const NAIVE_PLAY_COUNT = 20;

/** `guessCounts` と `others` から1つずつ取る組のうち、`guessCounts` の方が大きい組の数。同じなら半分と数える。 */
function countMoreGuesses(
  guessCounts: readonly number[],
  others: readonly number[],
): number {
  return guessCounts.reduce(
    (sum, guessCount) =>
      sum +
      others.filter((other) => guessCount > other).length +
      others.filter((other) => guessCount === other).length / 2,
    0,
  );
}

function printStatistics(
  words: readonly KotobaAteWord[],
  guaranteedGuessCounts: Record<KotobaAteDifficulty, readonly number[]>,
): void {
  const table = createKotobaAteMarkTable(words);
  console.log(
    `入れられる回数 ${KOTOBA_ATE_GUESS_LIMIT}。分布は 最小/10%/50%/90%/最大`,
  );
  let lowerNaive: readonly number[] | null = null;
  for (const level of levels) {
    const entries = listKotobaAtePoolEntries(level);
    const plays = entries.map((entry) => {
      const { candidates } = analyzeKotobaAteCandidates(entry, table)!;
      const answer = table.indexByWord.get(entry.answer)!;
      const random = createProblemSeededRandom(
        `kotoba-ate-naive:${entry.opener}/${entry.answer}`,
      );
      const [plainGuessCounts, plainWorstGuessCounts] = (
        ["expected", "worst"] as const
      ).map((aim) =>
        countKotobaAteCarefulGuesses(table, candidates, {
          aim,
          probesOtherWords: false,
        }),
      );
      return {
        naive: Array.from({ length: NAIVE_PLAY_COUNT }, () =>
          countKotobaAteNaiveGuesses(table, candidates, answer, random),
        ),
        plain: plainGuessCounts![candidates.indexOf(answer)]!,
        plainWorst: Math.min(
          Math.max(...plainGuessCounts!),
          Math.max(...plainWorstGuessCounts!),
        ),
        assessment: classifyKotobaAteProblem(entry, table),
      };
    });
    const naive = plays.flatMap((play) => play.naive);
    const features = entries.map(measureKotobaAteProblemFeatures);
    const answers = entries.map(({ answer }) => answer);
    const endings = [...groupBy(answers, getEnding)].toSorted(
      ([, left], [, right]) => right.length - left.length,
    );
    const isWithinLimit = (count: number) => count <= KOTOBA_ATE_GUESS_LIMIT;
    console.log(
      [
        `レベル${level} ${entries.length}問（分類し直して同じレベル ${plays.filter(({ assessment }) => assessment.status === "classified" && assessment.difficulty === level).length}）`,
        `似た言葉 ${formatDistribution(entries.map(({ lookalikeCount }) => lookalikeCount))} 残る言葉 ${formatDistribution(entries.map(({ candidateCount }) => candidateCount))} 必ず当て終わる回数 ${formatDistribution(guaranteedGuessCounts[level])}`,
        `目安の回数 ${formatCounts(entries.map(({ targetGuessCount }) => targetGuessCount))}`,
        `見比べずに入れる人 回数以内 ${formatPercentage(naive.filter(isWithinLimit).length, naive.length)} 平均 ${(naive.reduce((sum, count) => sum + count, 0) / naive.length).toFixed(1)}回${lowerNaive === null ? "" : `、下のレベルより回数が掛かる割合 ${formatPercentage(countMoreGuesses(naive, lowerNaive), naive.length * lowerNaive.length)}`}`,
        `答えではない言葉を使わずに絞る人 回数以内 ${formatPercentage(plays.filter(({ plain }) => isWithinLimit(plain)).length, plays.length)}、必ずは当て切れない問題 ${formatPercentage(plays.filter(({ plainWorst }) => !isWithinLimit(plainWorst)).length, plays.length)}`,
        `最初の1語の 入っている文字 ${formatCounts(features.map(({ includedKanaCount }) => includedKanaCount))} 場所も合う文字 ${formatCounts(features.map(({ exactKanaCount }) => exactKanaCount))}`,
        `終わりの2文字 ${endings.length}種類 ${endings
          .slice(0, 5)
          .map(([ending, group]) => `${ending}${group.length}`)
          .join(
            " ",
          )}、似た答えの最短の間隔 ${Math.min(...listSimilarAnswerDistances(answers))}`,
      ].join("\n  "),
    );
    lowerNaive = naive;
  }
  const poolText = readFileSync(poolPath);
  const selectionCount = 10_000;
  const startedAt = performance.now();
  for (let index = 0; index < selectionCount; index += 1) {
    selectKotobaAteProblemForDifficulty(
      levels[index % levels.length]!,
      `${index}`,
    );
  }
  const selectionMs = (performance.now() - startedAt) / selectionCount;
  console.log(
    `問題集 ${poolText.length}バイト、gzip ${gzipSync(poolText).length}バイト。1問を選ぶ時間 平均 ${selectionMs.toFixed(4)}ミリ秒`,
  );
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
