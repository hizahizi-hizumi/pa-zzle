import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { difficultyLevels } from "@/games/difficulty";
import { createProblemSeededRandom } from "@/games/problem-seed";
import {
  findWadoKaichinLevel,
  type WadoKaichinDifficulty,
} from "@/games/wado-kaichin/difficulty";
import type {
  WadoKaichinDifficultyFeatures,
  WadoKaichinLevelFeatures,
} from "@/games/wado-kaichin/problem/difficulty-analysis";
import {
  buildWadoKaichinDictionaryFile,
  parseWadoKaichinAcceptedWords,
  parseWadoKaichinKanjiReadings,
} from "@/games/wado-kaichin/problem/generation/dictionary-source";
import { listWadoKaichinNearMisses } from "@/games/wado-kaichin/problem/generation/near-miss-words";
import {
  assessWadoKaichinAnswer,
  groupWadoKaichinWordsByAnswer,
  type WadoKaichinPoolCandidate,
} from "@/games/wado-kaichin/problem/generation/pool-candidates";
import {
  arrangeWadoKaichinProblems,
  chooseWadoKaichinProblems,
  getWadoKaichinClueKey,
  listWadoKaichinKanjiTriples,
  listWadoKaichinProblemWords,
  mixWadoKaichinPlaces,
  type WadoKaichinCandidatesByLevel,
  wadoKaichinPoolCounts,
  wadoKaichinSameAnswerLimits,
} from "@/games/wado-kaichin/problem/generation/pool-selection";
import { createWadoKaichinWordLinks } from "@/games/wado-kaichin/problem/generation/word-links";
import { parseWadoKaichinWordList } from "@/games/wado-kaichin/problem/generation/word-list";
import {
  formatWadoKaichinSurroundings,
  WADO_KAICHIN_GENERATOR_VERSION,
} from "@/games/wado-kaichin/problem/problem";
import {
  getWadoKaichinPoolLevelFeatures,
  listWadoKaichinPoolEntries,
  listWadoKaichinPoolProblemIds,
  toWadoKaichinPooledProblem,
  type WadoKaichinProblemPoolEntry,
} from "@/games/wado-kaichin/problem/problem-pool";
import { selectWadoKaichinProblemForDifficulty } from "@/games/wado-kaichin/problem-selection";
import { createWadoKaichinDictionary } from "@/games/wado-kaichin/puzzle/dictionary";
import {
  isWadoKaichinPlaceBeforeCenter,
  isWadoKaichinSolved,
  listWadoKaichinMatchedPlaces,
  type WadoKaichinSurroundings,
  wadoKaichinPlaces,
} from "@/games/wado-kaichin/puzzle/rules";
import { wadoKaichinGuideExamples } from "@/games/wado-kaichin/tutorial/guide-examples";
import { countOccurrences } from "../toolkit/counts";
import { readToolOptions } from "../toolkit/options";
import { formatPoolJson } from "../toolkit/pool-json";
import { exceedingQuantile } from "../toolkit/statistics";

const usage = `Usage: bun run --cwd problem-pools generate wado-kaichin [--verify]

遊ぶときに引く熟語と読みのファイル（problem/dictionary.json）と、問題集（problem/problem-pool.json）を作る。
もとの一覧は problem/generation/ にある。問題集は、問題に使う熟語で作れる4字を全部並べて分析・分類し、答えを覚えていることが
ほかの問題の手がかりにならないように選んで並べる。

  --verify  作り直さず、同梱のファイルがもとの一覧と合うかを確かめる。問題集は、全部の常用漢字を1字ずつ当てはめる別の手順で
            答え・特徴・レベルを求め直し、使い回しと並びの決まりを全部の問題の組で数え直して、分布を出す`;

const options = readToolOptions(usage, { flags: ["verify"] });

/** 1つの答えの、1つのレベルから選ぶ候補の上限。答えごとの候補の数は数万通りまで違う。 */
const MAXIMUM_CANDIDATES_PER_ANSWER = 400;

function resolveProblemFile(name: string): string {
  return fileURLToPath(
    new URL(
      `../../frontend/src/games/wado-kaichin/problem/${name}`,
      import.meta.url,
    ),
  );
}

function readProblemFile(name: string): string {
  return readFileSync(resolveProblemFile(name), "utf8");
}

const acceptedWords = parseWadoKaichinAcceptedWords(
  readProblemFile("generation/accepted-words.txt"),
);
const wideWords = parseWadoKaichinWordList(
  readProblemFile("generation/wide-words.txt"),
);
/**
 * 3つの漢字と熟語になる字が、残り1つの漢字と作る言葉のうち、熟語ではないと読んで確かめたもの。
 * 遊ぶ人が熟語だと思う言葉が残らないよう、そういう言葉がすべてここにある問題だけを採る。
 * 同じ字を重ねた言葉はここに無いので、それが出る問題は採らない。
 */
const rejectedWords = new Set(
  parseWadoKaichinWordList(readProblemFile("generation/rejected-words.txt")),
);
const recalledWords = parseWadoKaichinWordList(
  readProblemFile("generation/recall-words.txt"),
);
const problemWords = parseWadoKaichinWordList(
  readProblemFile("generation/problem-words.txt"),
);
const kanjiReadings = parseWadoKaichinKanjiReadings(
  readProblemFile("generation/kanji-readings.tsv"),
);
const tenStrokeKanji = new Set(
  readProblemFile("generation/ten-stroke-kanji.txt").replaceAll("\n", ""),
);
const possibleWords = new Set([...acceptedWords, ...wideWords]);
const allKanji = kanjiReadings.map(({ kanji }) => kanji);

const dictionaryFile = buildWadoKaichinDictionaryFile(
  acceptedWords,
  kanjiReadings,
);
const dictionary = createWadoKaichinDictionary(dictionaryFile);
const dictionaryText = `${JSON.stringify(dictionaryFile, null, 2)}\n`;

function countManyStrokeKanji(surroundings: WadoKaichinSurroundings): number {
  return Object.values(surroundings).filter((kanji) =>
    tenStrokeKanji.has(kanji),
  ).length;
}

/** 4つとも熟語になる常用漢字を、1字ずつ当てはめて探す。 */
function findAnswersByTrying(surroundings: WadoKaichinSurroundings): string[] {
  return allKanji.filter((kanji) =>
    isWadoKaichinSolved(
      listWadoKaichinMatchedPlaces(surroundings, kanji, dictionary),
    ),
  );
}

function listGuideClueKeys(): string[] {
  return Object.values(wadoKaichinGuideExamples).flatMap((surroundings) =>
    findAnswersByTrying(surroundings).flatMap((answer) =>
      listWadoKaichinProblemWords({ answer, surroundings }).map((word) =>
        getWadoKaichinClueKey(word, answer),
      ),
    ),
  );
}

function countBy(values: Iterable<string | number>): string {
  return countOccurrences(values, { numeric: true })
    .map(([value, count]) => `${value} ${count.toLocaleString("en")}`)
    .join("、");
}

function toPoolEntry(
  surroundings: WadoKaichinSurroundings,
  features: WadoKaichinLevelFeatures,
): WadoKaichinProblemPoolEntry {
  return [
    formatWadoKaichinSurroundings(surroundings),
    countManyStrokeKanji(surroundings),
    features.earliestRank,
    features.secondRank,
    features.fewestContinuationCount,
    features.twoPlaceDecoyCount,
  ];
}

function generatePool(): void {
  const startedAt = performance.now();
  const acceptedLinks = createWadoKaichinWordLinks(acceptedWords);
  const words = {
    possible: createWadoKaichinWordLinks([...possibleWords]),
    recalled: createWadoKaichinWordLinks(recalledWords),
  };
  const guideClueKeys = new Set(listGuideClueKeys());
  const random = createProblemSeededRandom("wado-kaichin-pool-1");
  const outcomeCounts = new Map<string, number>();
  const candidatesByLevel: Record<
    WadoKaichinDifficulty,
    WadoKaichinPoolCandidate[][]
  > = { "1": [], "2": [], "3": [], "4": [], "5": [] };

  function keepCandidates(
    difficulty: WadoKaichinDifficulty,
    candidates: readonly WadoKaichinPoolCandidate[],
  ): void {
    const remaining = candidates.filter((candidate) =>
      listWadoKaichinProblemWords(candidate).every(
        (word) =>
          !guideClueKeys.has(getWadoKaichinClueKey(word, candidate.answer)),
      ),
    );
    const kept: WadoKaichinPoolCandidate[] = [];
    while (
      remaining.length > 0 &&
      kept.length < MAXIMUM_CANDIDATES_PER_ANSWER
    ) {
      const index = Math.floor(random() * remaining.length);
      const candidate = remaining[index]!;
      remaining[index] = remaining.at(-1)!;
      remaining.pop();
      if (
        listWadoKaichinNearMisses(candidate.surroundings, acceptedLinks).every(
          ({ word }) => rejectedWords.has(word),
        )
      ) {
        kept.push(candidate);
      }
    }
    if (kept.length > 0) {
      candidatesByLevel[difficulty].push(kept);
    }
  }

  for (const answerWords of groupWadoKaichinWordsByAnswer(problemWords)) {
    const { outcomes, candidates } = assessWadoKaichinAnswer(
      answerWords,
      words,
    );
    for (const [outcome, count] of outcomes) {
      outcomeCounts.set(outcome, (outcomeCounts.get(outcome) ?? 0) + count);
    }
    for (const [difficulty, ofLevel] of candidates) {
      keepCandidates(difficulty, ofLevel);
    }
  }
  console.log(
    `作れる4字: ${[...outcomeCounts]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([outcome, count]) => `${outcome} ${count.toLocaleString("en")}`)
      .join("、")}`,
  );
  console.log(
    `候補のある答えの字: ${difficultyLevels.map(({ id }) => `L${id} ${candidatesByLevel[id].length}`).join("、")}`,
  );

  const chosen = chooseWadoKaichinProblems(
    candidatesByLevel satisfies WadoKaichinCandidatesByLevel,
    random,
  );
  const levels = Object.fromEntries(
    difficultyLevels.map(({ id }) => [
      id,
      arrangeWadoKaichinProblems(chosen[id], random).map(
        ({ surroundings, features }) =>
          toPoolEntry(mixWadoKaichinPlaces(surroundings, random), features),
      ),
    ]),
  ) as Record<WadoKaichinDifficulty, WadoKaichinProblemPoolEntry[]>;
  writeFileSync(
    resolveProblemFile("problem-pool.json"),
    formatPoolJson(
      { generatorVersion: WADO_KAICHIN_GENERATOR_VERSION },
      levels,
    ),
  );
  console.log(
    `問題集: ${difficultyLevels.map(({ id }) => `L${id} ${levels[id].length}`).join("、")}`,
  );
  console.log(`${((performance.now() - startedAt) / 1000).toFixed(1)}秒`);
}

/** 思い浮かべる熟語の一覧を前から読み、その漢字と矢印の向きに熟語になる字を、出てくる順に集める。 */
function listContinuationsByScanning(
  surroundings: WadoKaichinSurroundings,
): string[][] {
  return wadoKaichinPlaces.map((place) =>
    recalledWords.flatMap(([first = "", second = ""]) => {
      const [shown, center] = isWadoKaichinPlaceBeforeCenter(place)
        ? [first, second]
        : [second, first];
      return shown === surroundings[place] ? [center] : [];
    }),
  );
}

/** 常用漢字を1字ずつ、いくつの漢字に続くかを数えて、特徴を求める。 */
function measureFeaturesByTrying(
  surroundings: WadoKaichinSurroundings,
  answer: string,
): WadoKaichinDifficultyFeatures {
  const everyContinuations = listContinuationsByScanning(surroundings);
  const ranks = everyContinuations.map(
    (continuations) => continuations.indexOf(answer) + 1,
  );
  if (ranks.includes(0)) {
    throw new Error(`答え ${answer} が、思い浮かべる熟語に無い`);
  }
  const placesByKanji = allKanji.map((kanji) =>
    everyContinuations.flatMap((continuations, place) =>
      continuations.includes(kanji) ? [place] : [],
    ),
  );
  const sharedCountByPair = new Map<string, number>();
  for (const places of placesByKanji) {
    for (const left of places) {
      for (const right of places.filter((place) => place > left)) {
        const pair = `${left}-${right}`;
        sharedCountByPair.set(pair, (sharedCountByPair.get(pair) ?? 0) + 1);
      }
    }
  }
  const [earliestRank = 0, secondRank = 0] = ranks.toSorted(
    (left, right) => left - right,
  );
  const counts = everyContinuations.map(({ length }) => length);
  const fewestContinuationCount = Math.min(...counts);
  return {
    earliestRank,
    secondRank,
    fewestContinuationCount,
    twoPlaceDecoyCount: placesByKanji.filter(({ length }) => length === 2)
      .length,
    narrowestRank: Math.min(
      ...ranks.filter((_, place) => counts[place] === fewestContinuationCount),
    ),
    threePlaceDecoyCount: placesByKanji.filter(({ length }) => length === 3)
      .length,
    undecidedPairCount: [...sharedCountByPair.values()].filter(
      (count) => count > 1,
    ).length,
  };
}

/** 3つの漢字とだけ熟語になる常用漢字を1字ずつ探し、残り1つの漢字と作る言葉を集める。 */
function listNearMissWordsByTrying(
  surroundings: WadoKaichinSurroundings,
): string[] {
  return allKanji.flatMap((kanji) => {
    const matchedPlaces = listWadoKaichinMatchedPlaces(
      surroundings,
      kanji,
      dictionary,
    );
    const missingWords = wadoKaichinPlaces
      .filter((place) => !matchedPlaces.includes(place))
      .map((place) =>
        isWadoKaichinPlaceBeforeCenter(place)
          ? surroundings[place] + kanji
          : kanji + surroundings[place],
      );
    return missingWords.length === 1 ? missingWords : [];
  });
}

/** 認める熟語に見慣れない熟語も足した範囲で、4つとも熟語になる常用漢字。 */
function listPossibleAnswersByTrying(
  surroundings: WadoKaichinSurroundings,
): string[] {
  return allKanji.filter((kanji) =>
    wadoKaichinPlaces.every((place) =>
      possibleWords.has(
        isWadoKaichinPlaceBeforeCenter(place)
          ? surroundings[place] + kanji
          : kanji + surroundings[place],
      ),
    ),
  );
}

type VerifiedProblem = {
  answer: string;
  surroundings: WadoKaichinSurroundings;
  manyStrokeKanjiCount: number;
  features: WadoKaichinDifficultyFeatures;
};

/** 10 / 50 / 90 パーセンタイル（最小〜最大）。 */
function describeDistribution(values: readonly number[]): string {
  const sorted = values.toSorted((left, right) => left - right);
  const [low, middle, high, minimum, maximum] = [0.1, 0.5, 0.9, 0, 1].map(
    (ratio) => exceedingQuantile(sorted, ratio),
  );
  return `${low} / ${middle} / ${high}（${minimum}〜${maximum}）`;
}

function formatShare(count: number, total: number): string {
  return `${Math.round((count / total) * 100)}%`;
}

function printStatistics(
  problemsByLevel: ReadonlyMap<
    WadoKaichinDifficulty,
    readonly VerifiedProblem[]
  >,
): void {
  const levels = [...problemsByLevel];

  function printRow(
    label: string,
    describe: (problems: readonly VerifiedProblem[]) => string,
  ): void {
    console.log(
      `| ${[label, ...levels.map(([, problems]) => describe(problems))].join(" | ")} |`,
    );
  }

  const measures = {
    順番の最小: "earliestRank",
    順番の2番目: "secondRank",
    続く字の最小: "fewestContinuationCount",
    "2つに合う字": "twoPlaceDecoyCount",
    "3つに合う字": "threePlaceDecoyCount",
    漢字2つでは決まらない組: "undecidedPairCount",
    続く字がいちばん少ない漢字での順番: "narrowestRank",
  } as const satisfies Record<string, keyof WadoKaichinDifficultyFeatures>;

  console.log("\n## 分布。10 / 50 / 90 パーセンタイル（最小〜最大）");
  console.log(`| 量 | ${levels.map(([id]) => `L${id}`).join(" | ")} |`);
  console.log(`| --- |${levels.map(() => " --- |").join("")}`);
  printRow("問題", ({ length }) => String(length));
  for (const [label, feature] of Object.entries(measures)) {
    printRow(label, (problems) =>
      describeDistribution(problems.map(({ features }) => features[feature])),
    );
  }
  printRow("10画以上の漢字の数ごとの問題", (problems) =>
    countBy(problems.map(({ manyStrokeKanjiCount }) => manyStrokeKanjiCount)),
  );

  console.log(
    "\n## 素朴な解き方: 続く字がいちばん少ない漢字1つだけを見て、よく使う熟語の順に全部入れる",
  );
  console.log(`| 量 | ${levels.map(([id]) => `L${id}`).join(" | ")} |`);
  console.log(`| --- |${levels.map(() => " --- |").join("")}`);
  for (const limit of [7, 10]) {
    printRow(`${limit}字まで浮かぶ人が当てる割合`, (problems) =>
      formatShare(
        problems.filter(({ features }) => features.narrowestRank <= limit)
          .length,
        problems.length,
      ),
    );
  }
  printRow("全部浮かぶ人が、当てるまでに外す数", (problems) =>
    describeDistribution(
      problems.map(({ features }) => features.narrowestRank - 1),
    ),
  );
}

function listRepeated(values: readonly string[]): string[] {
  return [
    ...new Set(
      values.filter((value, index) => values.indexOf(value) !== index),
    ),
  ];
}

/** 番号の差が5までの問題で、同じ漢字が見えるか、片方の答えがもう片方に見えるか、答えが同じ組。 */
function listNearbyRepeats(problems: readonly VerifiedProblem[]): string[] {
  return problems.flatMap((left, index) =>
    problems.slice(index + 1, index + 6).flatMap((right) => {
      const shown = [
        ...Object.values(left.surroundings),
        ...Object.values(right.surroundings),
      ];
      const repeats =
        new Set(shown).size < shown.length ||
        shown.includes(left.answer) ||
        shown.includes(right.answer) ||
        left.answer === right.answer;
      return repeats ? [`${left.answer}と${right.answer}`] : [];
    }),
  );
}

function printPoolSize(): void {
  const json = readProblemFile("problem-pool.json");
  const count = 2_000;
  const startedAt = performance.now();
  for (let index = 0; index < count; index += 1) {
    const { id } = difficultyLevels[index % difficultyLevels.length]!;
    selectWadoKaichinProblemForDifficulty(id, `verify-${index}`);
  }
  const milliseconds = (performance.now() - startedAt) / count;
  console.log(
    `\nJSON ${Buffer.byteLength(json).toLocaleString("en")} B、gzip ${gzipSync(json).length.toLocaleString("en")} B、選択 ${milliseconds.toFixed(4)}ms/問`,
  );
}

function verifyPool(): string[] {
  const failures: string[] = [];
  const problemWordSet = new Set(problemWords);
  const problemsByLevel = new Map<WadoKaichinDifficulty, VerifiedProblem[]>();

  function verifyEntry(
    entry: WadoKaichinProblemPoolEntry,
    difficulty: WadoKaichinDifficulty,
  ): VerifiedProblem[] {
    const { surroundings } = toWadoKaichinPooledProblem(entry).problem;
    const name = `L${difficulty} ${entry[0]}`;
    const [answer, ...otherAnswers] = findAnswersByTrying(surroundings);
    if (answer === undefined || otherAnswers.length > 0) {
      failures.push(`${name}: 答えが1字に決まらない`);
      return [];
    }
    const otherPossibleAnswers = listPossibleAnswersByTrying(
      surroundings,
    ).filter((kanji) => kanji !== answer);
    if (otherPossibleAnswers.length > 0) {
      failures.push(
        `${name}: 見慣れない熟語も数えると、${otherPossibleAnswers.join("、")} も答えになる`,
      );
    }
    const unreadWords = listNearMissWordsByTrying(surroundings).filter(
      (word) => !rejectedWords.has(word),
    );
    if (unreadWords.length > 0) {
      failures.push(
        `${name}: 熟語でないと確かめていない言葉 ${unreadWords.join("、")}`,
      );
    }
    const features = measureFeaturesByTrying(surroundings, answer);
    const level = findWadoKaichinLevel(getWadoKaichinPoolLevelFeatures(entry));
    if (level !== difficulty) {
      failures.push(`${name}: 分類 ${level}`);
    }
    if (toPoolEntry(surroundings, features).join() !== entry.join()) {
      failures.push(`${name}: 特徴か10画以上の漢字の数が違う`);
    }
    const unknownWords = listWadoKaichinProblemWords({
      answer,
      surroundings,
    }).filter((word) => !problemWordSet.has(word));
    if (unknownWords.length > 0) {
      failures.push(`${name}: 問題に使わない熟語 ${unknownWords.join("、")}`);
    }
    return [{ answer, surroundings, manyStrokeKanjiCount: entry[1], features }];
  }

  for (const { id } of difficultyLevels) {
    const problems = listWadoKaichinPoolEntries(id).flatMap((entry) =>
      verifyEntry(entry, id),
    );
    problemsByLevel.set(id, problems);
    if (problems.length !== wadoKaichinPoolCounts[id]) {
      failures.push(`L${id}: ${problems.length}問しか無い`);
    }
    const tooManySameAnswers = countOccurrences(
      problems.map(({ answer }) => answer),
    )
      .filter(([, count]) => count > wadoKaichinSameAnswerLimits[id])
      .map(([answer]) => answer);
    for (const [label, repeated] of [
      ["同じ答え", tooManySameAnswers],
      ["同じ熟語", listRepeated(problems.flatMap(listWadoKaichinProblemWords))],
      ["近い番号で手がかりになる組", listNearbyRepeats(problems)],
    ] as const) {
      if (repeated.length > 0) {
        failures.push(`L${id}: ${label} ${repeated.join("、")}`);
      }
    }
  }

  const problems = [...problemsByLevel.values()].flat();
  const clueKeys = problems.flatMap((problem) =>
    listWadoKaichinProblemWords(problem).map((word) =>
      getWadoKaichinClueKey(word, problem.answer),
    ),
  );
  const repeatedClues = listRepeated(clueKeys);
  if (repeatedClues.length > 0) {
    failures.push(`同じ漢字と答えの組 ${repeatedClues.join("、")}`);
  }
  const repeatedTriples = listRepeated(
    problems.flatMap(listWadoKaichinKanjiTriples),
  );
  if (repeatedTriples.length > 0) {
    failures.push(`同じ漢字3つの組 ${repeatedTriples.join("、")}`);
  }
  const guideClues = listGuideClueKeys().filter((key) =>
    clueKeys.includes(key),
  );
  if (guideClues.length > 0) {
    failures.push(`遊び方かチュートリアルの例 ${guideClues.join("、")}`);
  }
  const problemIds = difficultyLevels.flatMap(({ id }) =>
    listWadoKaichinPoolProblemIds(id),
  );
  if (new Set(problemIds).size !== problemIds.length) {
    failures.push("問題 ID が重なる");
  }

  printStatistics(problemsByLevel);
  const problemsPerAnswer = countOccurrences(
    problems.map(({ answer }) => answer),
  ).map(([, count]) => count);
  console.log(
    `\n答えの字 ${problemsPerAnswer.length}。同じ答えの問題の数ごとの字: ${countBy(problemsPerAnswer)}`,
  );
  console.log(
    `2問ある答えの字: ${[...problemsByLevel].map(([id, ofLevel]) => `L${id} ${listRepeated(ofLevel.map(({ answer }) => answer)).length}`).join("、")}`,
  );
  printPoolSize();
  return failures;
}

console.log(`熟語 ${acceptedWords.length}語、漢字 ${kanjiReadings.length}字`);
if (!options.has("verify")) {
  writeFileSync(resolveProblemFile("dictionary.json"), dictionaryText);
  generatePool();
} else {
  const startedAt = performance.now();
  const failures = verifyPool();
  if (readProblemFile("dictionary.json") !== dictionaryText) {
    failures.push("熟語と読みのファイルが、もとの一覧と合わない");
  }
  console.log(
    `確かめるのにかかった時間 ${((performance.now() - startedAt) / 1000).toFixed(1)}秒`,
  );
  if (failures.length > 0) {
    console.error(`不一致 ${failures.length}\n${failures.join("\n")}`);
    process.exit(1);
  }
  console.log("不一致 0");
}
