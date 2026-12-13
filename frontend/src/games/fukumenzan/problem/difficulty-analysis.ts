import {
  countFukumenzanSplits,
  type FukumenzanSplitCount,
  type FukumenzanSplitSearch,
} from "@/games/fukumenzan/problem/generation/case-splitting";
import {
  createFukumenzanColumnModel,
  createInitialDomains,
  digitCountOfMask,
  type FukumenzanColumnModel,
} from "@/games/fukumenzan/problem/generation/column-model";
import {
  createFukumenzanReader,
  type FukumenzanReaderSettings,
  readFukumenzanColumn,
  solvesWithoutSplitting,
} from "@/games/fukumenzan/problem/generation/column-readers";
import { countFukumenzanSolutions } from "@/games/fukumenzan/problem/generation/exact-solver";
import type { FukumenzanProblem } from "@/games/fukumenzan/problem/problem";

export type FukumenzanScale = "2s" | "2l" | "3s" | "3l";

export type FukumenzanScaleFeatures = {
  scale: FukumenzanScale;
  addendCount: number;
  longestAddendLength: number;
  letterCount: number;
};

export type FukumenzanReaderOutcome = "solved" | "stuck";

export type FukumenzanReaderResults = {
  weakColumns: FukumenzanReaderOutcome;
  strongColumns?: FukumenzanReaderOutcome;
  weakPairs?: FukumenzanReaderOutcome;
  strongCombined?: FukumenzanReaderOutcome;
  strongEquations?: FukumenzanReaderOutcome;
  weakLightColumns?: FukumenzanReaderOutcome;
  strongLightColumns?: FukumenzanReaderOutcome;
  splitsByClosure?: FukumenzanSplitCount;
  splitsBySteps?: FukumenzanSplitCount;
};

export type FukumenzanReadingClass = "E" | "mE" | "H1" | "mH" | "H2";

export type FukumenzanColumnWeight = "E1" | "E2" | "between";

export type FukumenzanAnalysisScope = {
  columnWeightScales: ReadonlySet<FukumenzanScale>;
  splitScales: ReadonlySet<FukumenzanScale>;
};

export type FukumenzanDifficultyAnalysis =
  | { status: "invalid" }
  | {
      status: "unsupported";
      cause: "stalled" | "frontier-cap";
      scale: FukumenzanScaleFeatures;
      readers: FukumenzanReaderResults;
    }
  | {
      status: "analyzed";
      scale: FukumenzanScaleFeatures;
      readers: FukumenzanReaderResults;
      readingClass: FukumenzanReadingClass;
      columnWeight: FukumenzanColumnWeight | null;
      splitCount: number | "exceeded" | null;
    };

/** 提供する場合分けの回数の上限。二択も三択も1回と数える。 */
export const FUKUMENZAN_SPLIT_LIMIT = 2;

const SPLIT_FRONTIER_LIMIT = 300;

const SPLIT_STEP_LIMIT = 18;

const noGroups = {
  adjacentPairs: null,
  adjacentTriples: null,
  sharedLetterPairs: null,
  separatedTriples: null,
  pairProductLimit: null,
  equations: null,
} as const satisfies Partial<FukumenzanReaderSettings>;

const weakColumnsSettings = {
  ...noGroups,
  column: { kind: "bounds-when-many", tupleLimit: 4 },
  hiddenSingles: false,
  nakedSubsets: false,
} as const satisfies FukumenzanReaderSettings;

const strongColumnsSettings = {
  ...noGroups,
  column: { kind: "all-tuples" },
  hiddenSingles: true,
  nakedSubsets: true,
} as const satisfies FukumenzanReaderSettings;

const weakPairsWithoutProductLimitSettings = {
  ...weakColumnsSettings,
  adjacentPairs: { kind: "joined", cap: 8 },
} as const satisfies FukumenzanReaderSettings;

const weakPairsSettings = {
  ...weakPairsWithoutProductLimitSettings,
  pairProductLimit: 50,
} as const satisfies FukumenzanReaderSettings;

const strongCombinedSettings = {
  ...strongColumnsSettings,
  adjacentPairs: {
    kind: "small-product-or-joined",
    productCap: 200,
    joinedCap: 50,
  },
  adjacentTriples: { kind: "joined", cap: 12 },
  sharedLetterPairs: { kind: "joined", cap: 50 },
  separatedTriples: { kind: "joined", cap: 12 },
} as const satisfies FukumenzanReaderSettings;

const strongEquationsSettings = {
  ...strongCombinedSettings,
  equations: {
    windows: [2, 3],
    includesAllColumns: true,
    includesDifferences: true,
    enumerationLimit: 3,
  },
} as const satisfies FukumenzanReaderSettings;

const weakLightColumnsSettings = {
  ...noGroups,
  column: { kind: "skip-when-many", tupleLimit: 4 },
  hiddenSingles: false,
  nakedSubsets: false,
} as const satisfies FukumenzanReaderSettings;

const strongLightColumnsSettings = {
  ...noGroups,
  column: { kind: "skip-when-many", tupleLimit: 12 },
  hiddenSingles: true,
  nakedSubsets: true,
} as const satisfies FukumenzanReaderSettings;

export function getFukumenzanScale(
  problem: FukumenzanProblem,
): FukumenzanScaleFeatures {
  const addendCount = problem.addends.length;
  const longestAddendLength = Math.max(
    ...problem.addends.map((addend) => addend.length),
  );
  const short = longestAddendLength <= 4;
  return {
    scale: addendCount === 2 ? (short ? "2s" : "2l") : short ? "3s" : "3l",
    addendCount,
    longestAddendLength,
    letterCount: new Set([...problem.addends, problem.result].join("")).size,
  };
}

function readOutcome(
  model: FukumenzanColumnModel,
  settings: FukumenzanReaderSettings,
): FukumenzanReaderOutcome {
  return solvesWithoutSplitting(
    createFukumenzanReader(model, settings),
    createInitialDomains(model),
  )
    ? "solved"
    : "stuck";
}

function countSplits(
  model: FukumenzanColumnModel,
  branch: FukumenzanSplitSearch["branch"],
): FukumenzanSplitCount {
  return countFukumenzanSplits({
    reader: createFukumenzanReader(model, weakPairsWithoutProductLimitSettings),
    branch,
    splitLimit: FUKUMENZAN_SPLIT_LIMIT,
    frontierLimit: SPLIT_FRONTIER_LIMIT,
  });
}

/** 読み手を、組が決まるまで安い順に当てる。 */
function measureReaders(
  model: FukumenzanColumnModel,
  scale: FukumenzanScale,
  { columnWeightScales, splitScales }: FukumenzanAnalysisScope,
): FukumenzanReaderResults {
  const weakColumns = readOutcome(model, weakColumnsSettings);
  if (weakColumns === "solved") {
    if (!columnWeightScales.has(scale)) {
      return { weakColumns };
    }
    const weakLightColumns = readOutcome(model, weakLightColumnsSettings);
    return weakLightColumns === "solved"
      ? { weakColumns, weakLightColumns }
      : {
          weakColumns,
          weakLightColumns,
          strongLightColumns: readOutcome(model, strongLightColumnsSettings),
        };
  }
  const strongColumns = readOutcome(model, strongColumnsSettings);
  if (strongColumns === "solved") {
    return { weakColumns, strongColumns };
  }
  const weakPairs = readOutcome(model, weakPairsSettings);
  if (weakPairs === "solved") {
    return { weakColumns, strongColumns, weakPairs };
  }
  const strongCombined = readOutcome(model, strongCombinedSettings);
  if (strongCombined === "solved") {
    return { weakColumns, strongColumns, weakPairs, strongCombined };
  }
  const strongEquations = readOutcome(model, strongEquationsSettings);
  const combined = {
    weakColumns,
    strongColumns,
    weakPairs,
    strongCombined,
    strongEquations,
  };
  if (strongEquations === "solved" || !splitScales.has(scale)) {
    return combined;
  }
  // 枝を閉包で読む人は18手で追う人より強いので、回数は18手で追う人以下になる。上限を超える問題を安く外す前置き。
  const splitsByClosure = countSplits(model, { kind: "closure" });
  if (
    typeof splitsByClosure !== "number" ||
    splitsByClosure < 1 ||
    splitsByClosure > FUKUMENZAN_SPLIT_LIMIT
  ) {
    return { ...combined, splitsByClosure };
  }
  return {
    ...combined,
    splitsByClosure,
    splitsBySteps: countSplits(model, {
      kind: "steps",
      stepLimit: SPLIT_STEP_LIMIT,
    }),
  };
}

function classifyReading(
  readers: FukumenzanReaderResults,
): FukumenzanReadingClass {
  if (readers.weakColumns === "solved") {
    return "E";
  }
  if (readers.strongColumns === "solved") {
    return "mE";
  }
  if (readers.weakPairs === "solved") {
    return "H1";
  }
  return readers.strongCombined === "solved" ||
    readers.strongEquations === "solved"
    ? "mH"
    : "H2";
}

function weighColumns({
  weakLightColumns,
  strongLightColumns,
}: FukumenzanReaderResults): FukumenzanColumnWeight | null {
  if (weakLightColumns === undefined) {
    return null;
  }
  if (weakLightColumns === "solved") {
    return "E1";
  }
  return strongLightColumns === "stuck" ? "E2" : "between";
}

function isWithinSplitLimit(count: FukumenzanSplitCount | undefined): boolean {
  return (
    typeof count === "number" && count >= 1 && count <= FUKUMENZAN_SPLIT_LIMIT
  );
}

export function analyzeFukumenzanDifficulty(
  problem: FukumenzanProblem,
  scope: FukumenzanAnalysisScope,
): FukumenzanDifficultyAnalysis {
  if (countFukumenzanSolutions(problem, 2).count !== 1) {
    return { status: "invalid" };
  }
  const model = createFukumenzanColumnModel(problem);
  const scale = getFukumenzanScale(problem);
  const readers = measureReaders(model, scale.scale, scope);
  const { splitsByClosure, splitsBySteps } = readers;
  if (splitsByClosure === "stalled") {
    return { status: "unsupported", cause: "stalled", scale, readers };
  }
  if (splitsByClosure === "frontier-cap" || splitsBySteps === "frontier-cap") {
    return { status: "unsupported", cause: "frontier-cap", scale, readers };
  }
  return {
    status: "analyzed",
    scale,
    readers,
    readingClass: classifyReading(readers),
    columnWeight: weighColumns(readers),
    splitCount:
      splitsByClosure === undefined
        ? null
        : isWithinSplitLimit(splitsByClosure) &&
            isWithinSplitLimit(splitsBySteps)
          ? (splitsBySteps as number)
          : "exceeded",
  };
}

/**
 * 入口の広さ。解き始めの盤面で、1桁ずつの読みの弱い端が各桁を1回ずつ読むだけで決まる文字の数。分類には使わず、分布を見る。
 */
export function countFukumenzanOpeningLetters(
  problem: FukumenzanProblem,
): number {
  const model = createFukumenzanColumnModel(problem);
  const reader = createFukumenzanReader(model, weakColumnsSettings);
  const initial = createInitialDomains(model);
  const decided = new Set<number>();
  for (let column = 0; column < model.columnCount; column += 1) {
    const facts = readFukumenzanColumn(reader, column, initial);
    if (facts === null) {
      continue;
    }
    for (let letter = 0; letter < model.letterCount; letter += 1) {
      if (digitCountOfMask[initial[letter]! & facts[letter]!] === 1) {
        decided.add(letter);
      }
    }
  }
  return decided.size;
}

export const _private = {
  readerSettings: {
    weakColumns: weakColumnsSettings,
    strongColumns: strongColumnsSettings,
    weakPairs: weakPairsSettings,
    strongCombined: strongCombinedSettings,
    strongEquations: strongEquationsSettings,
    weakLightColumns: weakLightColumnsSettings,
    strongLightColumns: strongLightColumnsSettings,
    splitBase: weakPairsWithoutProductLimitSettings,
  },
};
