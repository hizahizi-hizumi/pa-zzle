import type { HeightMask } from "@/games/skyscrapers/problem/generation/line-arrangements";
import {
  listPatternReadings,
  type PatternReading,
} from "@/games/skyscrapers/problem/generation/pattern-readings";
import {
  type Candidates,
  type CellCandidates,
  type ClueNumbers,
  createClueCandidates,
  createReadingBoard,
  hasArrangement,
  isDecided,
  isLineOpen,
  type LineReading,
  type ReadingBoard,
  type ReadingLine,
  readLine,
  reduceByDuplicates,
  settleDuplicates,
  summarizeLine,
} from "@/games/skyscrapers/problem/generation/reading-board";
import {
  listVisibleRangeReadings,
  type VisibleRangeReading,
} from "@/games/skyscrapers/problem/generation/visible-range-readings";

/**
 * 人が使う読みだけで解くモデル。
 *
 * - 基本の読み: 外の数字が k なら、高さ h は手前から k - 1 - (一辺 - h) マスより奥。候補が1つのマスと、
 *   その高さが入るマスが1つの行・列。
 * - 1本の読み: 行か列1本に、外の数字と今の候補に合う並びを全部思い浮かべ、どれにも出ない高さを消す。
 *   重さは思い浮かべる並びの数。
 * - 形の読み: 並びを数え上げずに、見える区間・高さの組・置き場所から高さを消す（`pattern-readings.ts`）。
 * - 見える数の範囲の読み: 並びを数え上げずに、見える数の最も多い場合と最も少ない場合から高さを消す
 *   （`visible-range-readings.ts`）。
 * - 突き合わせ: 1つのマスの高さを仮に決め、基本の読みを盤面全体に当てると、並びの入らない行か列ができる高さを消す。
 */

/**
 * 読み方。
 * - `patterns`: 形の読みを使い、両側の外の数字を一緒に読む。
 * - `patterns-and-range`: `patterns` に、見える数の範囲の読みを足す。
 * - `both-sides`: 形の読みを使わず、両側の外の数字を一緒に読む。
 * - `one-side`: 形の読みを使わず、両側に数字があっても片側ずつ読む。
 * - `clued-only`: 形の読みを使わず、外の数字の無い行・列は読まない。
 */
export type ReadingStyle =
  | "patterns"
  | "patterns-and-range"
  | "both-sides"
  | "one-side"
  | "clued-only";

type UncountedReading = PatternReading | VisibleRangeReading;

/** 基本の読みでは次が決まらず、ほかの読みを使った所。 */
export type ReadingStall = {
  /** 同じ重さの読みを一緒に当てたときは、1本の読みを先に、続けて形の読み、見える数の範囲の読みを並べた順の最初の種類。 */
  kind: "line" | UncountedReading["kind"] | "cross-check";
  /** 当てた読みの重さ。突き合わせでは 0。 */
  weight: number;
  /** 突き合わせで基本の読みを当てた回数。ほかの読みでは 0。 */
  rounds: number;
  openCellCount: number;
  /** 候補を消せる行・列（並びを数え上げない読みだけなら読み、突き合わせではマス）の数。 */
  effectiveCount: number;
  /** 未定のマスがある、外の数字の付いた行・列の数。 */
  openCluedLineCount: number;
  usesClue: boolean;
};

export type ReadingLimits = {
  weightLimit: number;
  crossCheckRounds: number;
};

export type SkyscrapersReading = {
  solved: boolean;
  candidates: readonly HeightMask[];
  stalls: readonly ReadingStall[];
};

function listCountedLines(
  { lines, clues, table }: ReadingBoard,
  style: ReadingStyle,
): readonly ReadingLine[] {
  switch (style) {
    case "patterns":
    case "patterns-and-range":
    case "both-sides":
      return lines;
    case "clued-only":
      return lines.filter(({ hasClue }) => hasClue);
    case "one-side":
      return lines.flatMap((line, index) => {
        const near = clues[index * 2]!;
        const far = clues[index * 2 + 1]!;
        return near > 0 && far > 0
          ? [
              { ...line, arrangements: table.getVisibleSet(near, 0) },
              { ...line, arrangements: table.getVisibleSet(0, far) },
            ]
          : [line];
      });
  }
}

/** 基本の読みを盤面全体に同時に1回当てる。 */
function applyBasicRound(
  { lines, table }: ReadingBoard,
  candidates: readonly HeightMask[],
): Candidates | "unchanged" | "contradiction" {
  const next = [...candidates];
  let changed = false;
  for (const { cells } of lines) {
    const summary = summarizeLine(cells, candidates, table.fullMask);
    if (!summary) {
      return "contradiction";
    }
    for (const cell of cells) {
      const mask = candidates[cell]!;
      if (isDecided(mask)) {
        continue;
      }
      const reduced = next[cell]! & reduceByDuplicates(mask, summary);
      if (reduced === 0) {
        return "contradiction";
      }
      changed ||= reduced !== next[cell];
      next[cell] = reduced;
    }
  }
  return changed ? next : "unchanged";
}

function contradictsWithin(
  board: ReadingBoard,
  assumed: Candidates,
  rounds: number,
): boolean {
  let current = assumed;
  for (let round = 0; round < rounds; round += 1) {
    const next = applyBasicRound(board, current);
    if (next === "unchanged") {
      return false;
    }
    if (next === "contradiction") {
      return true;
    }
    current = next;
    if (board.lines.some((line) => !hasArrangement(board, line, next))) {
      return true;
    }
  }
  return false;
}

function crossCheck(
  board: ReadingBoard,
  candidates: readonly HeightMask[],
  rounds: number,
): readonly CellCandidates[] {
  const { size, lines } = board;
  return candidates.flatMap((mask, cell): CellCandidates[] => {
    if (isDecided(mask)) {
      return [];
    }
    const crossingCells = [
      ...lines[Math.floor(cell / size)]!.cells,
      ...lines[size + (cell % size)]!.cells,
    ].filter((other) => other !== cell);
    let remaining = mask;
    for (let bit = 1; bit <= mask; bit <<= 1) {
      if ((mask & bit) === 0) {
        continue;
      }
      const assumed = [...candidates];
      assumed[cell] = bit;
      for (const other of crossingCells) {
        assumed[other]! &= ~bit;
      }
      if (contradictsWithin(board, assumed, rounds)) {
        remaining &= ~bit;
      }
    }
    return remaining === mask ? [] : [[cell, remaining]];
  });
}

function assertConsistent(consistent: boolean): asserts consistent {
  if (!consistent) {
    throw new RangeError("Skyscrapers clues have no solution");
  }
}

/** 同じ行・列を候補が変わらないまま読み直さないよう、直前の読みを覚える。 */
function createLineReader(board: ReadingBoard, lines: readonly ReadingLine[]) {
  const known = lines.map(() => ({
    key: "",
    reading: null as LineReading | null,
  }));
  return function readKnownLine(
    index: number,
    candidates: readonly HeightMask[],
  ): LineReading {
    const line = lines[index]!;
    const key = line.cells.map((cell) => candidates[cell]).join();
    const last = known[index]!;
    if (last.key !== key) {
      last.key = key;
      last.reading = readLine(board, line, candidates);
    }
    assertConsistent(last.reading !== null);
    return last.reading!;
  };
}

function listUncountedReadings(
  board: ReadingBoard,
  candidates: readonly HeightMask[],
  style: ReadingStyle,
): readonly UncountedReading[] {
  switch (style) {
    case "patterns":
      return listPatternReadings(board, candidates);
    case "patterns-and-range":
      return [
        ...listPatternReadings(board, candidates),
        ...listVisibleRangeReadings(board, candidates),
      ];
    default:
      return [];
  }
}

function applyEffects(
  candidates: Candidates,
  effects: readonly CellCandidates[],
): void {
  for (const [cell, remaining] of effects) {
    candidates[cell]! &= remaining;
  }
}

/**
 * 止まるたびに、いちばん軽い読みから当てる。
 * 同じ重さの読みは盤面全体に同時に当てるので、行・列の順に依らない。
 */
export function readSkyscrapers(
  clues: ClueNumbers,
  { weightLimit, crossCheckRounds }: ReadingLimits,
  style: ReadingStyle,
): SkyscrapersReading {
  const board = createReadingBoard(clues);
  const lines = listCountedLines(board, style);
  const readKnownLine = createLineReader(board, lines);
  const candidates = createClueCandidates(board);
  const stalls: ReadingStall[] = [];

  function findCrossCheck() {
    for (let rounds = 1; rounds <= crossCheckRounds; rounds += 1) {
      const effects = crossCheck(board, candidates, rounds);
      if (effects.length > 0) {
        return { rounds, effects };
      }
    }
    return null;
  }

  while (true) {
    assertConsistent(settleDuplicates(board, candidates));
    const openCellCount = candidates.filter((mask) => !isDecided(mask)).length;
    if (openCellCount === 0) {
      return { solved: true, candidates, stalls };
    }
    const openLines = lines.flatMap((line, index) =>
      isLineOpen(line, candidates)
        ? [{ line, reading: readKnownLine(index, candidates) }]
        : [],
    );
    const openCluedLineCount = openLines.filter(
      ({ line }) => line.hasClue,
    ).length;
    const effective = openLines.filter(
      ({ reading }) =>
        reading.effects.length > 0 && reading.weight <= weightLimit,
    );
    const uncounted = listUncountedReadings(board, candidates, style).filter(
      ({ weight }) => weight <= weightLimit,
    );
    if (effective.length > 0 || uncounted.length > 0) {
      const weight = Math.min(
        ...effective.map(({ reading }) => reading.weight),
        ...uncounted.map((reading) => reading.weight),
      );
      const lightestLines = effective.filter(
        ({ reading }) => reading.weight === weight,
      );
      const lightestUncounted = uncounted.filter(
        (reading) => reading.weight === weight,
      );
      for (const { effects } of [
        ...lightestLines.map(({ reading }) => reading),
        ...lightestUncounted,
      ]) {
        applyEffects(candidates, effects);
      }
      stalls.push({
        kind: lightestLines.length > 0 ? "line" : lightestUncounted[0]!.kind,
        weight,
        rounds: 0,
        openCellCount,
        effectiveCount: effective.length || uncounted.length,
        openCluedLineCount,
        usesClue:
          lightestLines.some(({ line }) => line.hasClue) ||
          lightestUncounted.some(
            ({ kind }) => kind === "segment" || kind === "range",
          ),
      });
      continue;
    }
    const checked = findCrossCheck();
    if (!checked) {
      return { solved: false, candidates, stalls };
    }
    applyEffects(candidates, checked.effects);
    stalls.push({
      kind: "cross-check",
      weight: 0,
      rounds: checked.rounds,
      openCellCount,
      effectiveCount: checked.effects.length,
      openCluedLineCount,
      usesClue: true,
    });
  }
}

/** 基本の読みだけで高さが決まるマスの数。 */
export function countEntryCells(clues: ClueNumbers): number {
  const board = createReadingBoard(clues);
  const candidates = createClueCandidates(board);
  assertConsistent(settleDuplicates(board, candidates));
  return candidates.filter(isDecided).length;
}

/**
 * 消した高さを覚えず、外の数字と建ったビルからだけ候補を作り直しながら解くときの、いちばん重い読みの重さ。
 * 解けなければ `null`。
 */
export function measureMemolessWeight(
  clues: ClueNumbers,
  style: ReadingStyle,
): number | null {
  const board = createReadingBoard(clues);
  const { size, lines } = board;
  const counted = listCountedLines(board, style);
  const initial = createClueCandidates(board);
  const built = new Map<number, HeightMask>();
  let heaviest = 0;

  function createCandidates(): Candidates {
    const candidates = [...initial];
    for (const [cell, mask] of built) {
      for (const other of [
        ...lines[Math.floor(cell / size)]!.cells,
        ...lines[size + (cell % size)]!.cells,
      ]) {
        candidates[other]! &= ~mask;
      }
    }
    for (const [cell, mask] of built) {
      candidates[cell] = mask;
    }
    return candidates;
  }

  function listBasicBuildings(candidates: Candidates): CellCandidates[] {
    const decided = candidates.flatMap((mask, cell): CellCandidates[] =>
      !built.has(cell) && isDecided(mask) ? [[cell, mask]] : [],
    );
    const onlyPlaces = lines.flatMap(({ cells }) =>
      Array.from({ length: size }, (_, index) => 1 << index).flatMap(
        (bit): CellCandidates[] => {
          const places = cells.filter((cell) => (candidates[cell]! & bit) > 0);
          return places.length === 1 && !built.has(places[0]!)
            ? [[places[0]!, bit]]
            : [];
        },
      ),
    );
    return [...decided, ...onlyPlaces];
  }

  function listReadBuildings(candidates: Candidates): CellCandidates[] {
    const lineReadings = counted.flatMap((line) => {
      if (!isLineOpen(line, candidates)) {
        return [];
      }
      const reading = readLine(board, line, candidates);
      assertConsistent(reading !== null);
      return [reading!];
    });
    const readings = [
      ...lineReadings,
      ...listUncountedReadings(board, candidates, style),
    ].flatMap(({ weight, effects }) => {
      const decided = effects.filter(([, mask]) => isDecided(mask));
      return decided.length > 0 ? [{ weight, decided }] : [];
    });
    if (readings.length === 0) {
      return [];
    }
    const lightest = Math.min(...readings.map(({ weight }) => weight));
    heaviest = Math.max(heaviest, lightest);
    return readings
      .filter(({ weight }) => weight === lightest)
      .flatMap(({ decided }) => decided);
  }

  while (built.size < initial.length) {
    const candidates = createCandidates();
    const basic = listBasicBuildings(candidates);
    const added = basic.length > 0 ? basic : listReadBuildings(candidates);
    if (added.length === 0) {
      return null;
    }
    for (const [cell, mask] of added) {
      built.set(cell, mask);
    }
  }
  return heaviest;
}

/**
 * 重さ `weightLimit` までの、突き合わせのほかの読みを、盤面全体に同時に当て、次の1棟が決まるまでに重ねる回数の最大。
 * 解けなければ `null`。
 */
export function measureEliminationDepth(
  clues: ClueNumbers,
  weightLimit: number,
  style: ReadingStyle,
): number | null {
  const board = createReadingBoard(clues);
  const counted = listCountedLines(board, style);
  const candidates = createClueCandidates(board);
  assertConsistent(settleDuplicates(board, candidates));
  let decidedCount = candidates.filter(isDecided).length;
  let deepest = 0;
  let depth = 0;
  while (decidedCount < candidates.length) {
    const lineEffects = counted.flatMap((line) => {
      if (!isLineOpen(line, candidates)) {
        return [];
      }
      const reading = readLine(board, line, candidates);
      assertConsistent(reading !== null);
      return reading!.weight <= weightLimit ? reading!.effects : [];
    });
    const effects = [
      ...lineEffects,
      ...listUncountedReadings(board, candidates, style)
        .filter(({ weight }) => weight <= weightLimit)
        .flatMap((reading) => reading.effects),
    ];
    if (effects.length === 0) {
      return null;
    }
    applyEffects(candidates, effects);
    assertConsistent(settleDuplicates(board, candidates));
    depth += 1;
    const nextDecidedCount = candidates.filter(isDecided).length;
    if (nextDecidedCount > decidedCount) {
      deepest = Math.max(deepest, depth);
      depth = 0;
      decidedCount = nextDecidedCount;
    }
  }
  return deepest;
}
