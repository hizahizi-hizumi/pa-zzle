import {
  createProblemSeededRandom,
  type ProblemRandom,
  shuffleProblemValues,
} from "@/games/problem-seed";
import type { SkyscrapersDifficulty } from "@/games/skyscrapers/difficulty";
import {
  type City,
  createRandomCity,
  listCityClues,
  switchCityCycle,
} from "@/games/skyscrapers/problem/generation/city";
import {
  type ReadingLimits,
  readSkyscrapers,
} from "@/games/skyscrapers/problem/generation/read-model";
import type { ClueNumbers } from "@/games/skyscrapers/problem/generation/reading-board";
import {
  SKYSCRAPERS_GENERATOR_VERSION,
  type SkyscrapersBoardSize,
  type SkyscrapersGenerationConditions,
  type SkyscrapersProblemIdentity,
  skyscrapersClueKeepRatios,
} from "@/games/skyscrapers/problem/problem";

export type SkyscrapersCandidate = {
  city: City;
  clues: ClueNumbers;
};

/** 計算を止めるための上限で、人の難しさとは関わらない。 */
const CITY_SEARCH_STEP_LIMIT = 3000;

const CANDIDATE_NUMBERS_PER_LEVEL = 1_000_000;

type LevelMaking = {
  sizes: readonly SkyscrapersBoardSize[];
  readingWeightLimit: SkyscrapersGenerationConditions["readingWeightLimit"];
  crossCheckRounds: SkyscrapersGenerationConditions["crossCheckRounds"];
};

/** レベルごとの作り方。盤面の大きさと、外の数字を残す割合の下限を巡回する。 */
export const skyscrapersLevelMakings = {
  "1": { sizes: [4, 5], readingWeightLimit: 4, crossCheckRounds: 0 },
  "2": { sizes: [5, 6], readingWeightLimit: 6, crossCheckRounds: 0 },
  "3": { sizes: [6], readingWeightLimit: 12, crossCheckRounds: 0 },
  "4": { sizes: [6, 7], readingWeightLimit: 24, crossCheckRounds: 0 },
  "5": { sizes: [7], readingWeightLimit: 24, crossCheckRounds: 1 },
} as const satisfies Record<SkyscrapersDifficulty, LevelMaking>;

/** レベルの流れの `index` 番目の候補の identity。 */
export function createSkyscrapersCandidateIdentity(
  difficulty: SkyscrapersDifficulty,
  index: number,
): SkyscrapersProblemIdentity {
  const { sizes, ...reading }: LevelMaking =
    skyscrapersLevelMakings[difficulty];
  return {
    generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
    seed: String(Number(difficulty) * CANDIDATE_NUMBERS_PER_LEVEL + index),
    conditions: {
      size: sizes[index % sizes.length]!,
      ...reading,
      clueKeepRatio:
        skyscrapersClueKeepRatios[
          Math.floor(index / sizes.length) % skyscrapersClueKeepRatios.length
        ]!,
    },
  };
}

function countUnreadCells(clues: ClueNumbers, weightLimit: number): number {
  const { solved, candidates } = readSkyscrapers(
    clues,
    { weightLimit, crossCheckRounds: 0 },
    "both-sides",
  );
  return solved
    ? 0
    : candidates.filter((mask) => (mask & (mask - 1)) !== 0).length;
}

/** 外の数字を全部出せば読める街を、街の輪を入れ替えながら探す。 */
function findReadableCity(
  size: number,
  weightLimit: number,
  random: ProblemRandom,
): City | null {
  let city = createRandomCity(size, random);
  let unread = countUnreadCells(listCityClues(city), weightLimit);
  for (let step = 0; unread > 0 && step < CITY_SEARCH_STEP_LIMIT; step += 1) {
    const next = switchCityCycle(city, random);
    const nextUnread = countUnreadCells(listCityClues(next), weightLimit);
    if (nextUnread <= unread) {
      city = next;
      unread = nextUnread;
    }
  }
  return unread === 0 ? city : null;
}

/** 外の数字を乱順に、決めた読みで解ける間だけ消し、`minimumCount` 個で止める。 */
function reduceClues(
  clues: ClueNumbers,
  limits: ReadingLimits,
  minimumCount: number,
  random: ProblemRandom,
): ClueNumbers {
  const reduced = [...clues];
  let count = reduced.length;
  for (const place of shuffleProblemValues([...reduced.keys()], random)) {
    if (count <= minimumCount) {
      break;
    }
    const clue = reduced[place]!;
    reduced[place] = 0;
    if (readSkyscrapers(reduced, limits, "both-sides").solved) {
      count -= 1;
    } else {
      reduced[place] = clue;
    }
  }
  return reduced;
}

/** identity から候補を1つ作る。読める街に届かなければ `null`。 */
export function generateSkyscrapersCandidate({
  generatorVersion,
  seed,
  conditions: { size, readingWeightLimit, crossCheckRounds, clueKeepRatio },
}: SkyscrapersProblemIdentity): SkyscrapersCandidate | null {
  const random = createProblemSeededRandom(
    `skyscrapers-${generatorVersion}-${seed}-${size}-${readingWeightLimit}-${crossCheckRounds}-${clueKeepRatio}`,
  );
  const city = findReadableCity(size, readingWeightLimit, random);
  if (!city) {
    return null;
  }
  const clues = listCityClues(city);
  return {
    city,
    clues: reduceClues(
      clues,
      { weightLimit: readingWeightLimit, crossCheckRounds },
      Math.round(clueKeepRatio * clues.length),
      random,
    ),
  };
}
