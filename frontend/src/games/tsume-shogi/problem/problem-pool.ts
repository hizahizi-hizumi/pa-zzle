import type { ProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import {
  createCountFeatureValue,
  type ProblemFeatureAxis,
} from "@/games/problem-feature";
import { createProblemPoolIndex } from "@/games/problem-pool-index";
import type { TsumeShogiDifficulty } from "@/games/tsume-shogi/difficulty";
import {
  createTsumeShogiProblemIdentity,
  isSameTsumeShogiGenerationConditions,
  isTsumeShogiGenerationPlies,
  isTsumeShogiSolveWorkload,
  isTsumeShogiWorkloadOfIdentity,
  parseTsumeShogiBaseKingAreaSeedLabel,
  parseTsumeShogiBaseMateSeedLabel,
  type TSUME_SHOGI_GENERATOR_VERSION,
  type TsumeShogiIdentifiedProblem,
  type TsumeShogiProblem,
  type TsumeShogiProblemIdentity,
  type TsumeShogiSolveWorkload,
} from "@/games/tsume-shogi/problem/problem";
import problemPoolUrl from "@/games/tsume-shogi/problem/problem-pool.json?url";
import problemPoolIndexJson from "@/games/tsume-shogi/problem/problem-pool-index.json";
import { parseTsumeShogiMoveUsi } from "@/games/tsume-shogi/puzzle/moves";
import {
  createTsumeShogiPosition,
  formatTsumeShogiPosition,
  getTsumeShogiHand,
  listTsumeShogiBoardPieces,
  type TsumeShogiHandPieceType,
  type TsumeShogiPosition,
} from "@/games/tsume-shogi/puzzle/position";

/** 実行時に生成・探索・難易度分析を行わず復元できるよう、生成結果を保存する。 */
export type TsumeShogiProblemPoolEntry = readonly [
  seed: string,
  position: string,
  mainLine: string,
  rootChecks: number,
  plausibleWrong: number,
  deepDecoyCount: number,
];

export type TsumeShogiProblemPoolReference = {
  poolVersion: string;
  problemId: string;
};

export type TsumeShogiPooledProblem = TsumeShogiIdentifiedProblem & {
  workload: TsumeShogiSolveWorkload;
  poolReference: TsumeShogiProblemPoolReference;
};

export type TsumeShogiProblemPool = {
  poolVersion: string;
  generatorVersion: typeof TSUME_SHOGI_GENERATOR_VERSION;
  levels: Record<TsumeShogiDifficulty, readonly TsumeShogiProblemPoolEntry[]>;
};

export type TsumeShogiProblemPoolIndexEntry = readonly [
  seed: string,
  attackerHandPieceCount: number,
  boardPieceCount: number,
];

/** 問題集本体を遅延読込しても、記録や図鑑から同期的に問題を照会できるよう索引を分ける。 */
export type TsumeShogiProblemPoolIndex = {
  poolVersion: string;
  generatorVersion: typeof TSUME_SHOGI_GENERATOR_VERSION;
  levels: Record<
    TsumeShogiDifficulty,
    readonly TsumeShogiProblemPoolIndexEntry[]
  >;
};

const problemPoolIndex =
  problemPoolIndexJson as unknown as TsumeShogiProblemPoolIndex;

// 応答が来ないまま待たせ続けないための上限。本体は圧縮して約110KBなので、100kbps ほどの遅い回線でも読み終わる。
const PROBLEM_POOL_LOADING_LIMIT_MS = 15_000;

let loadedProblemPool: TsumeShogiProblemPool | undefined;
let problemPoolLoading: Promise<void> | undefined;

/** 読み込み失敗後も再取得できるよう、動的importではなくfetchを使う。 */
export function loadTsumeShogiProblemPool(): Promise<void> {
  problemPoolLoading ??= fetchProblemPool().then(
    storeTsumeShogiProblemPool,
    function forgetFailedLoading(error: unknown) {
      problemPoolLoading = undefined;
      throw error;
    },
  );
  return problemPoolLoading;
}

async function fetchProblemPool(): Promise<unknown> {
  const response = await fetch(problemPoolUrl, {
    signal: AbortSignal.timeout(PROBLEM_POOL_LOADING_LIMIT_MS),
  });
  if (!response.ok) {
    throw new Error(
      `Failed to load the Tsume Shogi problem pool: ${response.status}`,
    );
  }
  return response.json();
}

export function storeTsumeShogiProblemPool(json: unknown): void {
  loadedProblemPool = json as TsumeShogiProblemPool;
}

export function isTsumeShogiProblemPoolLoaded(): boolean {
  return loadedProblemPool !== undefined;
}

function getProblemPool(): TsumeShogiProblemPool {
  if (!loadedProblemPool) {
    throw new Error("Tsume Shogi problem pool is not loaded");
  }
  return loadedProblemPool;
}

export function formatTsumeShogiPoolPosition(
  position: TsumeShogiPosition,
): string {
  const [board, , hands] = formatTsumeShogiPosition(position).split(" ");
  // SFEN の持駒は先手（攻方）を大文字、後手（玉方）を小文字で書く。
  const attackerHand = [...hands!.matchAll(/\d*[A-Z]/g)]
    .map(([piece]) => piece)
    .join("");
  return `${board} ${attackerHand === "" ? "-" : attackerHand}`;
}

export function parseTsumeShogiPoolPosition(text: string): TsumeShogiPosition {
  const [board, hand, ...rest] = text.split(" ");
  if (
    board === undefined ||
    hand === undefined ||
    rest.length > 0 ||
    !/^(-|(\d*[RBGSNLP])+)$/.test(hand)
  ) {
    throw new RangeError(`Invalid Tsume Shogi pool position: ${text}`);
  }
  const attackerHand: Partial<Record<TsumeShogiHandPieceType, number>> = {};
  for (const [, count, letter] of hand.matchAll(/(\d*)([RBGSNLP])/g)) {
    const type = handPieceTypeByLetter[letter!]!;
    attackerHand[type] =
      (attackerHand[type] ?? 0) + (count === "" ? 1 : Number(count));
  }
  return createTsumeShogiPosition(board, attackerHand);
}

const handPieceTypeByLetter: Record<string, TsumeShogiHandPieceType> = {
  R: "rook",
  B: "bishop",
  G: "gold",
  S: "silver",
  N: "knight",
  L: "lance",
  P: "pawn",
};

export function parseTsumeShogiPoolSeed(
  seed: string,
): TsumeShogiProblemIdentity {
  const match = seed.match(
    /^ts-(\d+)-c(\d+)-(\d+)-(?:([a-z]+)-)?(?:([a-z]+)-)?(\d+)$/,
  );
  const plies = Number(match?.[1]);
  const labels = [match?.[4], match?.[5]].filter(
    (label) => label !== undefined,
  );
  const baseMate =
    labels[0] === undefined
      ? undefined
      : parseTsumeShogiBaseMateSeedLabel(labels[0]);
  const kingAreaLabels = baseMate === undefined ? labels : labels.slice(1);
  const baseKingArea =
    kingAreaLabels[0] === undefined
      ? undefined
      : parseTsumeShogiBaseKingAreaSeedLabel(kingAreaLabels[0]);
  if (
    !match ||
    !isTsumeShogiGenerationPlies(plies) ||
    kingAreaLabels.length > 1 ||
    (kingAreaLabels.length === 1 && baseKingArea === undefined)
  ) {
    throw new RangeError(`Invalid Tsume Shogi pool seed: ${seed}`);
  }
  return createTsumeShogiProblemIdentity(
    plies,
    Number(match[6]),
    { minimum: Number(match[2]), maximum: Number(match[3]) },
    baseMate,
    baseKingArea,
  );
}

function toProblem(position: string, mainLine: string): TsumeShogiProblem {
  const moves = mainLine.split(" ").map(parseTsumeShogiMoveUsi);
  return {
    initialPosition: parseTsumeShogiPoolPosition(position),
    plies: moves.length,
    mainLine: moves,
  };
}

export function toTsumeShogiPoolIdentity([
  seed,
]: TsumeShogiProblemPoolEntry): TsumeShogiProblemIdentity {
  return parseTsumeShogiPoolSeed(seed);
}

export function formatTsumeShogiPoolProblemId(
  difficulty: TsumeShogiDifficulty,
  entryIndex: number,
): string {
  return `${difficulty}-${entryIndex + 1}`;
}

export function restoreTsumeShogiPoolEntry(
  [
    seed,
    position,
    mainLine,
    rootChecks,
    plausibleWrong,
    deepDecoyCount,
  ]: TsumeShogiProblemPoolEntry,
  poolReference: TsumeShogiProblemPoolReference,
): TsumeShogiPooledProblem {
  const identity = parseTsumeShogiPoolSeed(seed);
  const problem = toProblem(position, mainLine);
  if (problem.plies !== identity.conditions.plies) {
    throw new RangeError(
      `Tsume Shogi pool problem ${poolReference.problemId} has ${problem.plies} plies but seed ${seed}`,
    );
  }
  const workload = {
    plies: problem.plies,
    rootChecks,
    plausibleWrong,
    deepDecoyCount,
  };
  if (
    !isTsumeShogiSolveWorkload(workload) ||
    !isTsumeShogiWorkloadOfIdentity(workload, identity)
  ) {
    throw new RangeError(
      `Tsume Shogi pool problem ${poolReference.problemId} has an invalid workload`,
    );
  }
  return { problem, identity, workload, poolReference };
}

export function toTsumeShogiPooledProblem(
  difficulty: TsumeShogiDifficulty,
  entryIndex: number,
): TsumeShogiPooledProblem {
  const problemId = formatTsumeShogiPoolProblemId(difficulty, entryIndex);
  const problemPool = getProblemPool();
  const entry = problemPool.levels[difficulty][entryIndex];
  if (!entry) {
    throw new RangeError(`No Tsume Shogi pool problem ${problemId}`);
  }
  return restoreTsumeShogiPoolEntry(entry, {
    poolVersion: problemPool.poolVersion,
    problemId,
  });
}

export function listTsumeShogiPoolEntries(
  difficulty: TsumeShogiDifficulty,
): readonly TsumeShogiProblemPoolEntry[] {
  return getProblemPool().levels[difficulty];
}

export function toTsumeShogiPoolIndexEntry([
  seed,
  position,
]: TsumeShogiProblemPoolEntry): TsumeShogiProblemPoolIndexEntry {
  const initialPosition = parseTsumeShogiPoolPosition(position);
  const attackerHandPieceCount = Object.values(
    getTsumeShogiHand(initialPosition, "attacker"),
  ).reduce((sum, count) => sum + count, 0);
  return [
    seed,
    attackerHandPieceCount,
    listTsumeShogiBoardPieces(initialPosition).length,
  ];
}

export function listTsumeShogiPoolIndexEntries(
  difficulty: TsumeShogiDifficulty,
): readonly TsumeShogiProblemPoolIndexEntry[] {
  return problemPoolIndex.levels[difficulty];
}

export function listTsumeShogiPoolSeeds(
  difficulty: TsumeShogiDifficulty,
): readonly string[] {
  return problemPoolIndex.levels[difficulty].map(([seed]) => seed);
}

const problemIdIndex = createProblemPoolIndex(
  problemPoolIndex.levels,
  ([seed]) => parseTsumeShogiPoolSeed(seed),
);

export function listTsumeShogiPoolProblemIds(
  difficulty: TsumeShogiDifficulty,
): readonly ProblemId[] {
  return problemIdIndex.listProblemIds(difficulty);
}

export function hasTsumeShogiPoolProblemId(
  difficulty: TsumeShogiDifficulty,
  problemId: string,
): boolean {
  return problemIdIndex.findPositionById(difficulty, problemId) !== null;
}

export function findTsumeShogiPooledProblemByProblemId(
  difficulty: TsumeShogiDifficulty,
  problemId: string,
): TsumeShogiPooledProblem | null {
  const position = problemIdIndex.findPositionById(difficulty, problemId);
  return position
    ? toTsumeShogiPooledProblem(difficulty, position.entryIndex)
    : null;
}

type PoolPosition = { difficulty: TsumeShogiDifficulty; entryIndex: number };

let positionsBySeed: ReadonlyMap<string, PoolPosition> | undefined;

function getPositionsBySeed(): ReadonlyMap<string, PoolPosition> {
  positionsBySeed ??= new Map(
    difficultyLevels.flatMap(({ id: difficulty }) =>
      problemPoolIndex.levels[difficulty].map(
        ([seed], entryIndex) => [seed, { difficulty, entryIndex }] as const,
      ),
    ),
  );
  return positionsBySeed;
}

export function findTsumeShogiPooledProblem(
  identity: TsumeShogiProblemIdentity,
): TsumeShogiPooledProblem | null {
  if (identity.generatorVersion !== problemPoolIndex.generatorVersion) {
    return null;
  }
  const position = getPositionsBySeed().get(identity.seed);
  if (!position) {
    return null;
  }
  const pooled = toTsumeShogiPooledProblem(
    position.difficulty,
    position.entryIndex,
  );
  return isSameTsumeShogiGenerationConditions(
    pooled.identity.conditions,
    identity.conditions,
  )
    ? pooled
    : null;
}

export type TsumeShogiProblemFeatures = {
  plies: number;
  attackerHandPieceCount: number;
  boardPieceCount: number;
};

export function findTsumeShogiPoolProblemFeatures(
  difficulty: TsumeShogiDifficulty,
  problemId: string,
): TsumeShogiProblemFeatures | null {
  const entry = problemIdIndex.findPositionById(difficulty, problemId)?.entry;
  if (!entry) {
    return null;
  }
  const [seed, attackerHandPieceCount, boardPieceCount] = entry;
  return {
    plies: parseTsumeShogiPoolSeed(seed).conditions.plies,
    attackerHandPieceCount,
    boardPieceCount,
  };
}

export const tsumeShogiProblemFeatureAxes = [
  {
    id: "plies",
    getValue({ plies }) {
      return createCountFeatureValue(plies);
    },
  },
  {
    id: "attacker-hand-piece-count",
    getValue({ attackerHandPieceCount }) {
      return createCountFeatureValue(attackerHandPieceCount);
    },
  },
  {
    id: "board-piece-count",
    getValue({ boardPieceCount }) {
      return createCountFeatureValue(boardPieceCount);
    },
  },
] as const satisfies readonly ProblemFeatureAxis<TsumeShogiProblemFeatures>[];

export type TsumeShogiProblemFeatureAxisId =
  (typeof tsumeShogiProblemFeatureAxes)[number]["id"];
