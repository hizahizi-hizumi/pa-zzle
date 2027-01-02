import { difficultyLevels } from "@/games/difficulty";
import {
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";
import type { WadoKaichinDifficulty } from "@/games/wado-kaichin/difficulty";
import type { WadoKaichinPoolCandidate } from "@/games/wado-kaichin/problem/generation/pool-candidates";
import type { WadoKaichinSurroundings } from "@/games/wado-kaichin/puzzle/rules";

/**
 * 慣れていない人が1日10分、まだ解いていない問題だけを遊んで、どのレベルも1週間は続く数。
 * 1字を思い浮かべて確かめるのに3秒かかると仮定して求めた。人の時間は測っていない。
 * 1問にかかる時間がレベルで違うので、レベルの間でそろえない。
 */
export const wadoKaichinPoolCounts = {
  "1": 240,
  "2": 180,
  "3": 140,
  "4": 110,
  "5": 90,
} as const satisfies Record<WadoKaichinDifficulty, number>;

/**
 * 1つのレベルに、同じ答えを置ける問題の数。レベル1は、使い回しの決まりを守れる答えの字が問題の数にわずかに足りないので、
 * 4つの熟語が1つも重ならない2問まで許す。
 */
export const wadoKaichinSameAnswerLimits = {
  "1": 2,
  "2": 1,
  "3": 1,
  "4": 1,
  "5": 1,
} as const satisfies Record<WadoKaichinDifficulty, number>;

/** 同じ答えを2問目として入れてみる割合。同じ答えを必要な分だけにするため、低くする。 */
const REPEATED_ANSWER_RATE = 0.02;

/** 同じ漢字が見える問題、片方の答えがもう片方に見える問題、答えが同じ問題を離す数。 */
const SHARED_KANJI_DISTANCE = 5;

/** 並べ替えで、入れ替えてみる回数の上限。 */
const ARRANGING_ATTEMPTS = 20_000;
/** 足りないレベルへ1問ずつ入れてみる回数の上限。 */
const PLACING_ATTEMPTS = 1_000_000;
/** 1回に見比べる、同じ答えの候補の数。 */
const COMPARED_CANDIDATES = 6;
/** 入れ替えが行き詰まらないよう、足りているかによらず入れ替える割合。 */
const FREE_SWAP_RATE = 0.02;

type PoolProblem = Pick<WadoKaichinPoolCandidate, "answer" | "surroundings">;

export function listWadoKaichinProblemWords({
  answer,
  surroundings: { left, top, right, bottom },
}: PoolProblem): string[] {
  return [left + answer, top + answer, answer + right, answer + bottom];
}

export function getWadoKaichinClueKey(word: string, answer: string): string {
  return `${word}=${answer}`;
}

/** まわりの漢字から3つを取り出す組。どの位置にあるかは区別しない。 */
export function listWadoKaichinKanjiTriples({
  surroundings,
}: Pick<PoolProblem, "surroundings">): string[] {
  const kanji = Object.values(surroundings).sort();
  return kanji.map((omitted) =>
    kanji.filter((other) => other !== omitted).join(""),
  );
}

/**
 * 同じ値を持つ問題は、一緒に置けない。解いた問題の答えを覚えていることが、ほかの問題の手がかりになるため。
 * 同じ漢字と答えの組と、同じ漢字3つの組は全体で1回、同じ熟語は1つのレベルに1回だけにする。
 * 同じ答えは、1つのレベルに決めた数まで、別々の番号を付けて置く。
 */
function listReuseKeys(
  problem: PoolProblem,
  difficulty: WadoKaichinDifficulty,
  sameAnswerNumber: number,
): string[] {
  const words = listWadoKaichinProblemWords(problem);
  return [
    ...words.map((word) => getWadoKaichinClueKey(word, problem.answer)),
    ...listWadoKaichinKanjiTriples(problem),
    ...words.map((word) => `${difficulty}:${word}`),
    `${difficulty}:${problem.answer}:${sameAnswerNumber}`,
  ];
}

type PlacedProblem = {
  difficulty: WadoKaichinDifficulty;
  candidate: WadoKaichinPoolCandidate;
  keys: readonly string[];
};

/** 置いた問題と、その使い回しの鍵。 */
class PoolPlacement {
  readonly #problems = new Set<PlacedProblem>();
  readonly #ownerByKey = new Map<string, PlacedProblem>();
  readonly #counts = new Map<WadoKaichinDifficulty, number>();

  getFillRate(difficulty: WadoKaichinDifficulty): number {
    return (
      (this.#counts.get(difficulty) ?? 0) / wadoKaichinPoolCounts[difficulty]
    );
  }

  listClashes(keys: readonly string[]): PlacedProblem[] {
    return [...new Set(keys.flatMap((key) => this.#ownerByKey.get(key) ?? []))];
  }

  add(problem: PlacedProblem): void {
    this.#problems.add(problem);
    this.#changeCount(problem.difficulty, 1);
    for (const key of problem.keys) {
      this.#ownerByKey.set(key, problem);
    }
  }

  remove(problem: PlacedProblem): void {
    this.#problems.delete(problem);
    this.#changeCount(problem.difficulty, -1);
    for (const key of problem.keys) {
      this.#ownerByKey.delete(key);
    }
  }

  listCandidates(
    difficulty: WadoKaichinDifficulty,
  ): WadoKaichinPoolCandidate[] {
    return [...this.#problems]
      .filter((problem) => problem.difficulty === difficulty)
      .map(({ candidate }) => candidate);
  }

  #changeCount(difficulty: WadoKaichinDifficulty, change: number): void {
    this.#counts.set(difficulty, (this.#counts.get(difficulty) ?? 0) + change);
  }
}

/** 答えの字ごとにまとめた候補。 */
export type WadoKaichinCandidatesByLevel = Readonly<
  Record<
    WadoKaichinDifficulty,
    readonly (readonly WadoKaichinPoolCandidate[])[]
  >
>;

/**
 * 使い回しの決まりを守って、レベルごとの数だけ選ぶ。決まりにぶつかる問題が1つだけで、そのレベルのほうが足りていれば
 * 入れ替えながら、全部のレベルがそろうまで続ける。
 */
export function chooseWadoKaichinProblems(
  candidatesByLevel: WadoKaichinCandidatesByLevel,
  random: ProblemRandom,
): Record<WadoKaichinDifficulty, WadoKaichinPoolCandidate[]> {
  const placement = new PoolPlacement();
  for (let attempt = 0; attempt < PLACING_ATTEMPTS; attempt += 1) {
    const shortLevels = difficultyLevels.filter(
      ({ id }) => placement.getFillRate(id) < 1,
    );
    if (shortLevels.length === 0) {
      return Object.fromEntries(
        difficultyLevels.map(({ id }) => [id, placement.listCandidates(id)]),
      ) as Record<WadoKaichinDifficulty, WadoKaichinPoolCandidate[]>;
    }
    const { id: difficulty } = pickProblemValue(shortLevels, random);
    const sameAnswer = pickProblemValue(candidatesByLevel[difficulty], random);
    const [best] = Array.from({ length: COMPARED_CANDIDATES }, () => {
      const candidate = pickProblemValue(sameAnswer, random);
      const sameAnswerNumber =
        random() < REPEATED_ANSWER_RATE
          ? wadoKaichinSameAnswerLimits[difficulty]
          : 1;
      const keys = listReuseKeys(candidate, difficulty, sameAnswerNumber);
      return { candidate, keys, clashes: placement.listClashes(keys) };
    }).sort((left, right) => left.clashes.length - right.clashes.length);
    if (best === undefined || best.clashes.length > 1) {
      continue;
    }
    const [clash] = best.clashes;
    if (
      clash !== undefined &&
      placement.getFillRate(clash.difficulty) <
        placement.getFillRate(difficulty) &&
      random() > FREE_SWAP_RATE
    ) {
      continue;
    }
    if (clash !== undefined) {
      placement.remove(clash);
    }
    placement.add({
      difficulty,
      candidate: best.candidate,
      keys: best.keys,
    });
  }
  throw new Error("Could not fill the Wado Kaichin problem pool");
}

function givesClue(left: PoolProblem, right: PoolProblem): boolean {
  const leftKanji = Object.values(left.surroundings);
  const rightKanji = Object.values(right.surroundings);
  return (
    leftKanji.some((kanji) => rightKanji.includes(kanji)) ||
    leftKanji.includes(right.answer) ||
    rightKanji.includes(left.answer) ||
    left.answer === right.answer
  );
}

function listNearbyIndexes(length: number, index: number): number[] {
  return Array.from(
    { length: 2 * SHARED_KANJI_DISTANCE + 1 },
    (_, offset) => index - SHARED_KANJI_DISTANCE + offset,
  ).filter((other) => other !== index && other >= 0 && other < length);
}

/** その番号の問題の近くにあって、続けて解くと手がかりになる問題の数。 */
function countNearbyClashes(
  problems: readonly PoolProblem[],
  index: number,
): number {
  return listNearbyIndexes(problems.length, index).filter((other) =>
    givesClue(problems[index]!, problems[other]!),
  ).length;
}

/** 混ぜた後、近くに置かない組が増えない入れ替えを、組が無くなるまで続ける。 */
export function arrangeWadoKaichinProblems<Problem extends PoolProblem>(
  problems: readonly Problem[],
  random: ProblemRandom,
): Problem[] {
  const arranged = shuffleProblemValues(problems, random);
  const indexes = [...arranged.keys()];

  function swap(left: number, right: number): void {
    [arranged[left], arranged[right]] = [arranged[right]!, arranged[left]!];
  }

  function countClashesAt(left: number, right: number): number {
    return (
      countNearbyClashes(arranged, left) + countNearbyClashes(arranged, right)
    );
  }

  for (let attempt = 0; attempt < ARRANGING_ATTEMPTS; attempt += 1) {
    const clashing = indexes.filter(
      (index) => countNearbyClashes(arranged, index) > 0,
    );
    if (clashing.length === 0) {
      return arranged;
    }
    const index = pickProblemValue(clashing, random);
    const other = pickProblemValue(indexes, random);
    const before = countClashesAt(index, other);
    swap(index, other);
    if (countClashesAt(index, other) > before) {
      swap(index, other);
    }
  }
  throw new Error("Could not keep similar Wado Kaichin problems apart");
}

/** 左と上、右と下は入れ替えても同じ問題なので、同じ漢字がいつも同じ側に寄らないように混ぜる。 */
export function mixWadoKaichinPlaces(
  { left, top, right, bottom }: WadoKaichinSurroundings,
  random: ProblemRandom,
): WadoKaichinSurroundings {
  const [mixedLeft = left, mixedTop = top] = shuffleProblemValues(
    [left, top],
    random,
  );
  const [mixedRight = right, mixedBottom = bottom] = shuffleProblemValues(
    [right, bottom],
    random,
  );
  return {
    left: mixedLeft,
    top: mixedTop,
    right: mixedRight,
    bottom: mixedBottom,
  };
}
