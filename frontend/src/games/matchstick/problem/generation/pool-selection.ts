import type { MatchstickDifficulty } from "@/games/matchstick/difficulty";
import {
  getEquationKey,
  type MatchstickPoolCandidate,
} from "@/games/matchstick/problem/generation/equation-similarity";
import {
  createProblemSeededRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 変えると、問題集の中身と図鑑の番号が変わる。 */
const POOL_SEED = "matchstick-pool-1";

/** 変わる字の数ごとの、問題集での割合（10 のうちいくつか）。1つの数に決めると、それを知った人が解きやすくなる。 */
const changeCountShares: Readonly<
  Record<MatchstickDifficulty, readonly (readonly [number, number])[]>
> = {
  "1": [
    [1, 3],
    [2, 7],
  ],
  "2": [[2, 10]],
  "3": [
    [2, 3],
    [3, 7],
  ],
  "4": [
    [3, 7],
    [4, 3],
  ],
  "5": [
    [3, 5],
    [4, 5],
  ],
};

/** 選べる問題が足りなくなりやすいレベルから選ぶ。 */
const selectionOrder = [
  "5",
  "2",
  "3",
  "4",
  "1",
] as const satisfies readonly MatchstickDifficulty[];

/** 隣の問題に選ぶとき、並びの先頭から何問を比べるか。 */
const ARRANGEMENT_LOOKAHEAD = 40;
const COMPARED_PREVIOUS_COUNT = 10;

type Example = { startEquation: string; answerEquation: string };

function shuffleInPool<T extends Example>(
  candidates: readonly T[],
  name: string,
): T[] {
  return shuffleProblemValues(
    candidates.toSorted((left, right) =>
      left.startEquation < right.startEquation ? -1 : 1,
    ),
    createProblemSeededRandom(`${POOL_SEED}/${name}`),
  );
}

function differsInOneCharacter(left: string, right: string): boolean {
  return (
    left.length === right.length &&
    [...left].filter((character, index) => character !== right[index])
      .length === 1
  );
}

/** 数の順や左右を入れ替えただけの問題で同じになる鍵。レベルが違っても、問題集には1問だけにする。 */
export function getProblemKey({
  startKey,
  answerKey,
}: MatchstickPoolCandidate): string {
  return `${startKey} ${answerKey}`;
}

/** 片方の直し方を試すと、もう片方が1、2回で解けるか。同じレベルには入れない。 */
export function areMatchstickProblemsTooSimilar(
  left: MatchstickPoolCandidate,
  right: MatchstickPoolCandidate,
): boolean {
  return (
    left.answerKey === right.answerKey ||
    (left.changeKey === right.changeKey &&
      differsInOneCharacter(left.startEquation, right.startEquation))
  );
}

function countDistinct(values: readonly string[]): number {
  return new Set(values).size;
}

/** `measure` がいちばん小さい値。同じ値なら先に並んだもの。 */
function findLeast<T>(
  values: readonly T[],
  measure: (value: T) => number,
): T | null {
  let least: { value: T; size: number } | null = null;
  for (const value of values) {
    const size = measure(value);
    if (least === null || size < least.size) {
      least = { value, size };
    }
  }
  return least?.value ?? null;
}

function listDigitChanges({ changes }: MatchstickPoolCandidate): string[] {
  return changes.filter((change) => /^\d/.test(change));
}

type UseCount = { count: number };
type Repetition = { use: UseCount; weight: number };

/**
 * まだあまり選んでいない、字の変わり方・式の並び・記号の変わり方・繰り上がりの有無の問題ほど小さくなる値。
 * それぞれ「選んだ数 ÷ 目標の割合」を足す。どの重みも整数になるよう、全体を 12 倍する。
 */
function createRepetitionMeter(candidates: readonly MatchstickPoolCandidate[]) {
  const uses = new Map<string, UseCount>();
  const changeKeyCounts = new Map(
    [...Map.groupBy(candidates, ({ changes }) => changes.length)].map(
      ([changeCount, group]) => [
        changeCount,
        countDistinct(group.map(({ changeKey }) => changeKey)),
      ],
    ),
  );
  const shapeCount = countDistinct(candidates.map(({ shape }) => shape));
  const digitChangeCount = countDistinct(candidates.flatMap(listDigitChanges));

  function createRepetition(key: string, weight: number): Repetition {
    const use = uses.get(key) ?? { count: 0 };
    uses.set(key, use);
    return { use, weight: weight * 12 };
  }

  const repetitionsByCandidate = new Map(
    candidates.map((candidate) => {
      const { changeKey, changes, shape, operatorChangeKey, carries } =
        candidate;
      const digitChanges = listDigitChanges(candidate);
      return [
        candidate,
        [
          createRepetition(
            `changes ${changeKey}`,
            changeKeyCounts.get(changes.length)!,
          ),
          createRepetition(`shape ${shape}`, shapeCount),
          // 記号が変わらない問題は半分、変わる3通りは6分の1ずつを目標にする。
          createRepetition(
            `operator ${operatorChangeKey}`,
            operatorChangeKey === "none" ? 2 : 6,
          ),
          createRepetition(`carries ${carries}`, 2),
          ...digitChanges.map((change) =>
            createRepetition(
              `digit ${change}`,
              digitChangeCount / digitChanges.length,
            ),
          ),
        ],
      ];
    }),
  );
  return {
    measure(candidate: MatchstickPoolCandidate): number {
      return repetitionsByCandidate
        .get(candidate)!
        .reduce((sum, { use, weight }) => sum + use.count * weight, 0);
    },
    record(candidate: MatchstickPoolCandidate): void {
      for (const { use } of repetitionsByCandidate.get(candidate)!) {
        use.count += 1;
      }
    },
  };
}

function pickLevel(
  candidates: readonly MatchstickPoolCandidate[],
  difficulty: MatchstickDifficulty,
  count: number,
  usedInOtherLevels: readonly MatchstickPoolCandidate[],
): MatchstickPoolCandidate[] {
  const shares = changeCountShares[difficulty];
  const meter = createRepetitionMeter(candidates);
  const usedKeys = new Set(usedInOtherLevels.map(getProblemKey));
  let waiting = candidates.filter(
    (candidate) => !usedKeys.has(getProblemKey(candidate)),
  );
  const picked: MatchstickPoolCandidate[] = [];

  function findNextChangeCount(): number {
    const shortages = shares.map(([changeCount, share]) => {
      const pickedCount = picked.filter(
        ({ changes }) => changes.length === changeCount,
      ).length;
      return {
        changeCount,
        shortage: share * (picked.length + 1) - 10 * pickedCount,
      };
    });
    return shortages.reduce((most, other) =>
      other.shortage > most.shortage ? other : most,
    ).changeCount;
  }

  while (picked.length < count) {
    const changeCount = findNextChangeCount();
    const next = findLeast(
      waiting.filter(({ changes }) => changes.length === changeCount),
      meter.measure,
    );
    if (next === null) {
      break;
    }
    picked.push(next);
    meter.record(next);
    waiting = waiting.filter(
      (candidate) => !areMatchstickProblemsTooSimilar(candidate, next),
    );
  }
  return picked;
}

/** 前に置いた問題と似ているほど大きい。`previous` は、近い順。 */
function measureLikeness(
  candidate: MatchstickPoolCandidate,
  previous: readonly MatchstickPoolCandidate[],
): number {
  return previous.reduce((sum, other, distance) => {
    const sharesChange = other.changes.some((change) =>
      candidate.changes.includes(change),
    );
    const sameOperatorChange =
      candidate.operatorChangeKey !== "none" &&
      other.operatorChangeKey === candidate.operatorChangeKey;
    return (
      sum +
      (other.changeKey === candidate.changeKey ? 20 : 0) +
      (other.calculationKey === candidate.calculationKey ? 10 : 0) +
      (sharesChange ? ([3, 1, 1][distance] ?? 0) : 0) +
      (distance < 2 && other.shape === candidate.shape ? 2 : 0) +
      (distance < 2 && sameOperatorChange ? 2 : 0)
    );
  }, 0);
}

/** 図鑑の番号順に遊んでも似た問題が続かないよう、混ぜてから、前の問題と最も似ていない問題を順に置く。 */
function arrangeLevel(
  picked: readonly MatchstickPoolCandidate[],
  difficulty: MatchstickDifficulty,
): MatchstickPoolCandidate[] {
  const waiting = shuffleInPool(picked, `order/${difficulty}`);
  const arranged: MatchstickPoolCandidate[] = [];
  while (waiting.length > 0) {
    const previous = arranged.slice(-COMPARED_PREVIOUS_COUNT).reverse();
    const next = findLeast(
      waiting.slice(0, ARRANGEMENT_LOOKAHEAD),
      (candidate) => measureLikeness(candidate, previous),
    )!;
    arranged.push(next);
    waiting.splice(waiting.indexOf(next), 1);
  }
  return arranged;
}

/** 始めの式か答えの式が、数の順や左右を入れ替えたものも含めて、例と同じか。 */
export function createExampleMatcher(examples: readonly Example[]) {
  const startKeys = new Set(
    examples.map(({ startEquation }) => getEquationKey(startEquation)),
  );
  const answerKeys = new Set(
    examples.map(({ answerEquation }) => getEquationKey(answerEquation)),
  );
  return ({ startKey, answerKey }: MatchstickPoolCandidate): boolean =>
    startKeys.has(startKey) || answerKeys.has(answerKey);
}

/** 似た問題を除き、字の変わり方などが偏らないように、レベルごとに `countPerLevel` 問を選んで並べる。 */
export function selectMatchstickPool(
  candidates: readonly MatchstickPoolCandidate[],
  countPerLevel: number,
  examples: readonly Example[],
): Record<MatchstickDifficulty, MatchstickPoolCandidate[]> {
  const isExample = createExampleMatcher(examples);
  const levels: Record<MatchstickDifficulty, MatchstickPoolCandidate[]> = {
    "1": [],
    "2": [],
    "3": [],
    "4": [],
    "5": [],
  };
  for (const level of selectionOrder) {
    const available = shuffleInPool(
      candidates.filter(({ difficulty }) => difficulty === level),
      `candidates/${level}`,
    ).filter((candidate) => candidate.steady && !isExample(candidate));
    levels[level] = arrangeLevel(
      pickLevel(available, level, countPerLevel, Object.values(levels).flat()),
      level,
    );
  }
  return levels;
}
