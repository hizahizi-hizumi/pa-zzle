import type {
  MagicSquareReadLine,
  MagicSquareReadOptions,
} from "@/games/magic-square/problem/generation/read-model";

type MagicSquareReadOverrides = Partial<MagicSquareReadOptions>;

export const magicSquareReadingParts = [
  { id: "carry", options: { count: "carry" } },
  { id: "cum", options: { count: "cum" } },
  { id: "lock_all", options: { lockScope: "all" } },
  { id: "lock_eph", options: { lockEphemeral: true } },
  { id: "memoryless", options: { memory: false } },
  { id: "one", options: { batch: false } },
  { id: "fewest", options: { tierChoice: "fewest" } },
  { id: "hidden_next", options: { hiddenNext: true } },
  { id: "lock_next", options: { lockNext: true } },
  { id: "range2", options: { bounds: "range", boundsTier: 2 } },
  { id: "viol2", options: { bounds: "viol", boundsTier: 2 } },
  { id: "short3_1", options: { short3Sets: 1 } },
  { id: "short3_2", options: { short3Sets: 2 } },
  { id: "range1", options: { bounds: "range", boundsTier: 1 } },
  { id: "viol1", options: { bounds: "viol", boundsTier: 1 } },
  { id: "jointk2", options: { jointk: 2 } },
  { id: "chain2", options: { chainLimit: 2 } },
  { id: "nohidden", options: { hidden: false } },
  { id: "chain_nolock", options: { chainLock: false } },
  {
    id: "strong",
    options: {
      bounds: "range",
      boundsTier: 1,
      short3Sets: 2,
      jointk: 2,
      count: "carry",
      lockScope: "all",
    },
  },
  {
    id: "weak",
    options: {
      count: "cum",
      lockNext: true,
      chainLimit: 2,
      hidden: false,
      chainLock: false,
      memory: false,
    },
  },
  { id: "memo4", options: { memoMax: 4 } },
  { id: "chain4t3", options: { chainTier3From: 4 } },
  { id: "diag_nochain", options: { diagChain: false } },
  { id: "short3_3", options: { short3Sets: 3 } },
  { id: "short3_4", options: { short3Sets: 4 } },
  { id: "jointk2_s1", options: { jointk: 2, shortJointSets: 1 } },
  { id: "jointk2_s2", options: { jointk: 2, shortJointSets: 2 } },
  { id: "mrange2", options: { mrange: 2 } },
  { id: "mrange1", options: { mrange: 1 } },
  { id: "chain_late", options: { chainLate: true } },
  { id: "pair1", options: { pair1: true } },
  { id: "tchain_none", options: { tchain: 0 } },
  { id: "tchain3_1", options: { tchain: 3, tchainSteps: 1 } },
] as const satisfies readonly {
  id: string;
  options: MagicSquareReadOverrides;
}[];

export type MagicSquareReadingPartId =
  (typeof magicSquareReadingParts)[number]["id"];

export type MagicSquareReading = {
  id: string;
  options: MagicSquareReadOverrides;
};

const mergedByMaximum = new Set<keyof MagicSquareReadOptions>([
  "short3Sets",
  "shortJointSets",
  "jointk",
]);
const mergedByMinimum = new Set<keyof MagicSquareReadOptions>(["mrange"]);

function mergeReadingOptions(
  parts: readonly MagicSquareReading[],
): MagicSquareReadOverrides | null {
  const merged: Record<string, unknown> = {};
  for (const { options } of parts) {
    for (const [key, value] of Object.entries(options)) {
      const current = merged[key];
      if (current === undefined || current === value) {
        merged[key] = value;
        continue;
      }
      const optionKey = key as keyof MagicSquareReadOptions;
      if (mergedByMaximum.has(optionKey)) {
        merged[key] = Math.max(current as number, value as number);
      } else if (mergedByMinimum.has(optionKey)) {
        const used = [current as number, value as number].filter(Boolean);
        merged[key] = used.length > 0 ? Math.min(...used) : 0;
      } else {
        return null;
      }
    }
  }
  return merged as MagicSquareReadOverrides;
}

function describeOptions(options: MagicSquareReadOverrides): string {
  return Object.entries(options)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(",");
}

function listIndexCombinations(count: number, size: number): number[][] {
  const combinations: number[][] = [];
  function grow(start: number, chosen: number[]) {
    if (chosen.length === size) {
      combinations.push(chosen);
      return;
    }
    for (let index = start; index < count; index += 1) {
      grow(index + 1, [...chosen, index]);
    }
  }
  grow(0, []);
  return combinations;
}

const MAXIMUM_COMBINED_PART_COUNT = 3;

let readingCombinations: readonly MagicSquareReading[] | null = null;

export function listMagicSquareReadingCombinations(): readonly MagicSquareReading[] {
  if (readingCombinations !== null) {
    return readingCombinations;
  }
  const parts: readonly MagicSquareReading[] = magicSquareReadingParts;
  const seen = new Set(parts.map(({ options }) => describeOptions(options)));
  const combinations: MagicSquareReading[] = [];
  for (let size = 2; size <= MAXIMUM_COMBINED_PART_COUNT; size += 1) {
    for (const indices of listIndexCombinations(parts.length, size)) {
      const chosen = indices.map((index) => parts[index]!);
      const options = mergeReadingOptions(chosen);
      if (options === null) {
        continue;
      }
      const description = describeOptions(options);
      if (
        chosen.some((part) => describeOptions(part.options) === description) ||
        seen.has(description)
      ) {
        continue;
      }
      seen.add(description);
      combinations.push({
        id: chosen.map(({ id }) => id).join("+"),
        options,
      });
    }
  }
  readingCombinations = combinations;
  return combinations;
}

export function listMagicSquareAlternativeReadings(): readonly MagicSquareReading[] {
  return [...magicSquareReadingParts, ...listMagicSquareReadingCombinations()];
}

export function findMagicSquareReading(id: string): MagicSquareReading | null {
  const parts = id
    .split("+")
    .map((partId) =>
      magicSquareReadingParts.find((part) => part.id === partId),
    );
  if (parts.some((part) => part === undefined)) {
    return null;
  }
  const options = mergeReadingOptions(parts as MagicSquareReading[]);
  return options === null ? null : { id, options };
}

const MAGIC_SQUARE_4_MAGIC_SUM = 34;

export const magicSquareVirtualLines4: readonly MagicSquareReadLine[] = [
  { cells: [0, 3, 12, 15], sum: MAGIC_SQUARE_4_MAGIC_SUM },
  { cells: [1, 2, 13, 14], sum: MAGIC_SQUARE_4_MAGIC_SUM },
  { cells: [4, 7, 8, 11], sum: MAGIC_SQUARE_4_MAGIC_SUM },
  { cells: [5, 6, 9, 10], sum: MAGIC_SQUARE_4_MAGIC_SUM },
];
