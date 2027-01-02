import {
  allOpenings,
  countOpenings,
  DIRECTION_COUNT,
  getEveryOrientation,
  isSettled,
  listOpeningsInSet,
  listOrientations,
  type OpeningMask,
  type OrientationSet,
  oppositeDirections,
  orientationsByKnownOpenings,
  possibleOpenings,
  sharedOpenings,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import {
  getPipePuzzleReadingGrid,
  NO_NEIGHBOR,
  type PipePuzzleReadingGrid,
} from "@/games/pipe-puzzle/problem/generation/reading-grid";
import type { PipePuzzleBoard } from "@/games/pipe-puzzle/puzzle/board";

/**
 * 盤を読む途中で分かっていること。つながると分かったパイプは1つのまとまりにし、まとまりの残りの口の数も持つ。
 * 残りの口の数は、向きが決まる前でも種類を見れば数えられる。
 */
export class PipePuzzleReadingState {
  readonly grid: PipePuzzleReadingGrid;
  /** マスごとに残っている向き。 */
  readonly orientations: Uint16Array;
  /** マスごとの、開くと分かった口と、閉じると分かった口。 */
  readonly openedMasks: Uint8Array;
  readonly closedMasks: Uint8Array;
  /** マスが入っているまとまりの番号。番号は、そのまとまりのどれか1マス。 */
  readonly groups: Uint8Array;
  /** 同じまとまりのマスを輪につなぐ、次のマス。 */
  readonly nextMembers: Uint8Array;
  /** 添字はまとまりの番号。 */
  readonly groupSizes: Uint8Array;
  readonly groupOpenCounts: Int16Array;
  private readonly bytes: Uint8Array;

  constructor(grid: PipePuzzleReadingGrid) {
    const { cellCount } = grid;
    const buffer = new ArrayBuffer(cellCount * 9);
    this.grid = grid;
    this.bytes = new Uint8Array(buffer);
    this.orientations = new Uint16Array(buffer, 0, cellCount);
    this.groupOpenCounts = new Int16Array(buffer, cellCount * 2, cellCount);
    this.openedMasks = new Uint8Array(buffer, cellCount * 4, cellCount);
    this.closedMasks = new Uint8Array(buffer, cellCount * 5, cellCount);
    this.groups = new Uint8Array(buffer, cellCount * 6, cellCount);
    this.nextMembers = new Uint8Array(buffer, cellCount * 7, cellCount);
    this.groupSizes = new Uint8Array(buffer, cellCount * 8, cellCount);
  }

  copyFrom(source: PipePuzzleReadingState): void {
    this.bytes.set(source.bytes);
  }

  clone(): PipePuzzleReadingState {
    const copy = new PipePuzzleReadingState(this.grid);
    copy.copyFrom(this);
    return copy;
  }

  /** 開くと分かった境目の両側のまとまりを1つにし、残る番号を返す。 */
  joinGroups(left: number, right: number): number {
    const { groups, nextMembers, groupSizes, groupOpenCounts } = this;
    const isLeftLarger = groupSizes[left]! >= groupSizes[right]!;
    const kept = isLeftLarger ? left : right;
    const absorbed = isLeftLarger ? right : left;
    let member = absorbed;
    do {
      groups[member] = kept;
      member = nextMembers[member]!;
    } while (member !== absorbed);
    const next = nextMembers[kept]!;
    nextMembers[kept] = nextMembers[absorbed]!;
    nextMembers[absorbed] = next;
    groupSizes[kept] = groupSizes[kept]! + groupSizes[absorbed]!;
    groupOpenCounts[kept] =
      groupOpenCounts[kept]! + groupOpenCounts[absorbed]! - 2;
    return kept;
  }

  isShutGroup(group: number): boolean {
    return (
      this.groupOpenCounts[group] === 0 &&
      this.groupSizes[group]! < this.grid.cellCount
    );
  }

  /** 分かっている口と食い違わない向き。 */
  filterOrientations(cell: number): OrientationSet {
    return (
      this.orientations[cell]! &
      orientationsByKnownOpenings[
        this.openedMasks[cell]! | (this.closedMasks[cell]! << DIRECTION_COUNT)
      ]!
    );
  }

  /** その向きにすると、すぐに輪ができるか、ほかとつながらないまとまりができるか。 */
  isShapeBroken(cell: number, openings: OpeningMask): boolean {
    const { groups, groupSizes, groupOpenCounts } = this;
    const { neighbors, cellCount } = this.grid;
    const added = openings & ~this.openedMasks[cell]!;
    if (added === 0) {
      return false;
    }
    const home = groups[cell]!;
    let firstJoined = home;
    let secondJoined = home;
    let openCount = groupOpenCounts[home]!;
    let size = groupSizes[home]!;
    for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
      if (((added >> direction) & 1) === 0) {
        continue;
      }
      const joined = groups[neighbors[cell * DIRECTION_COUNT + direction]!]!;
      if (
        joined === home ||
        joined === firstJoined ||
        joined === secondJoined
      ) {
        return true;
      }
      // 口は多くて3つなので、3つ目とつながるまとまりは、比べた後で覚えなくてよい。
      if (firstJoined === home) {
        firstJoined = joined;
      } else {
        secondJoined = joined;
      }
      openCount += groupOpenCounts[joined]! - 2;
      size += groupSizes[joined]!;
    }
    return openCount === 0 && size < cellCount;
  }

  isSolved(): boolean {
    return this.orientations.every(isSettled);
  }
}

/** 盤の端の口だけが閉じると分かっている、読み始めの状態。 */
export function createPipePuzzleReadingState(
  board: PipePuzzleBoard,
): PipePuzzleReadingState {
  const grid = getPipePuzzleReadingGrid(board);
  const state = new PipePuzzleReadingState(grid);
  board.pipes.forEach((kind, cell) => {
    state.orientations[cell] = getEveryOrientation(kind);
    state.groupOpenCounts[cell] = countOpenings(listOrientations(kind)[0]!);
    state.groups[cell] = cell;
    state.nextMembers[cell] = cell;
    state.groupSizes[cell] = 1;
    for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
      if (grid.neighbors[cell * DIRECTION_COUNT + direction] === NO_NEIGHBOR) {
        state.closedMasks[cell] = state.closedMasks[cell]! | (1 << direction);
      }
    }
  });
  return state;
}

/** 読んだ段の数と、そこで向きが決まったパイプの数。同時に決まるパイプは1段に数える。 */
export type PipePuzzleReadingProgress = {
  stepCount: number;
  settledCount: number;
};

export function recordSettledPipes(
  progress: PipePuzzleReadingProgress,
  settledCount: number,
): void {
  if (settledCount > 0) {
    progress.stepCount += 1;
    progress.settledCount += settledCount;
  }
}

/** 境目を開く・閉じると決める。分かっていることと食い違うか、輪や閉じたまとまりができるなら `false`。 */
function decideBorder(
  state: PipePuzzleReadingState,
  cell: number,
  direction: number,
  isOpen: boolean,
): boolean {
  const { openedMasks, closedMasks, groups, grid } = state;
  const opening = 1 << direction;
  if (((openedMasks[cell]! | closedMasks[cell]!) & opening) !== 0) {
    return ((openedMasks[cell]! & opening) !== 0) === isOpen;
  }
  const neighbor = grid.neighbors[cell * DIRECTION_COUNT + direction]!;
  const facingOpening = 1 << oppositeDirections[direction]!;
  const masks = isOpen ? openedMasks : closedMasks;
  masks[cell] = masks[cell]! | opening;
  masks[neighbor] = masks[neighbor]! | facingOpening;
  if (!isOpen) {
    return true;
  }
  return (
    groups[cell] !== groups[neighbor] &&
    !state.isShutGroup(state.joinGroups(groups[cell]!, groups[neighbor]!))
  );
}

/**
 * 盤の端と、つながる・つながらないと分かった隣だけを見て、決まる所が無くなるまで決める。
 * 向きが決まる前でも、残った向きの全部で開く口・閉じる口は手がかりにする。答えが無いと分かれば `false`。
 */
export function readEdgesAndNeighbors(
  state: PipePuzzleReadingState,
  progress: PipePuzzleReadingProgress,
  startCells: readonly number[] = state.grid.cells,
): boolean {
  const { orientations, openedMasks, closedMasks, grid } = state;
  const { neighbors, cellCount } = grid;
  let cells = startCells;
  while (true) {
    // 値は `マスの番号 * DIRECTION_COUNT * 2 + 向きの番号 * 2 + 開くなら 1`。
    const impliedOpenings: number[] = [];
    let settledCount = 0;
    for (const cell of cells) {
      const kept = state.filterOrientations(cell);
      if (kept === 0) {
        return false;
      }
      if (kept !== orientations[cell]) {
        orientations[cell] = kept;
        settledCount += isSettled(kept) ? 1 : 0;
      }
      const unknown = allOpenings & ~(openedMasks[cell]! | closedMasks[cell]!);
      const opening = unknown & sharedOpenings[kept]!;
      const implied = opening | (unknown & ~possibleOpenings[kept]!);
      if (implied === 0) {
        continue;
      }
      for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
        if (((implied >> direction) & 1) === 1) {
          impliedOpenings.push(
            (cell * DIRECTION_COUNT + direction) * 2 +
              ((opening >> direction) & 1),
          );
        }
      }
    }
    recordSettledPipes(progress, settledCount);
    if (impliedOpenings.length === 0) {
      return true;
    }
    const touchedMarks = new Uint8Array(cellCount);
    const touchedCells: number[] = [];
    for (const packed of impliedOpenings) {
      const slot = packed >> 1;
      const cell = Math.floor(slot / DIRECTION_COUNT);
      if (
        !decideBorder(state, cell, slot % DIRECTION_COUNT, (packed & 1) === 1)
      ) {
        return false;
      }
      if (touchedMarks[cell] === 0) {
        touchedMarks[cell] = 1;
        touchedCells.push(cell);
      }
      const neighbor = neighbors[slot]!;
      if (touchedMarks[neighbor] === 0) {
        touchedMarks[neighbor] = 1;
        touchedCells.push(neighbor);
      }
    }
    cells = touchedCells;
  }
}

/** 輪や閉じたまとまりがすぐできる向きを、盤全体で一度に外す。外したマスを返し、答えが無いと分かれば `null`。 */
function excludeBrokenShapes(
  state: PipePuzzleReadingState,
): readonly number[] | null {
  const { orientations, grid } = state;
  const exclusions: [cell: number, kept: OrientationSet][] = [];
  for (const cell of grid.cells) {
    const current = orientations[cell]!;
    if (isSettled(current)) {
      continue;
    }
    let kept = current;
    for (const openings of listOpeningsInSet(current)) {
      if (state.isShapeBroken(cell, openings)) {
        kept &= ~(1 << openings);
      }
    }
    if (kept === 0) {
      return null;
    }
    if (kept !== current) {
      exclusions.push([cell, kept]);
    }
  }
  for (const [cell, kept] of exclusions) {
    orientations[cell] = kept;
  }
  return exclusions.map(([cell]) => cell);
}

/**
 * 端・隣・輪・閉じたまとまりだけを見て、決まる所が無くなるまで決める。
 * 返すのは、輪か閉じたまとまりを見る必要があった回数。答えが無いと分かれば `null`。
 */
export function readWithoutTrial(
  state: PipePuzzleReadingState,
  progress: PipePuzzleReadingProgress,
  startCells?: readonly number[],
): number | null {
  if (!readEdgesAndNeighbors(state, progress, startCells)) {
    return null;
  }
  for (let shapeReadingCount = 0; ; shapeReadingCount += 1) {
    const cells = excludeBrokenShapes(state);
    if (cells === null) {
      return null;
    }
    if (cells.length === 0) {
      return shapeReadingCount;
    }
    recordSettledPipes(
      progress,
      cells.filter((cell) => isSettled(state.orientations[cell]!)).length,
    );
    if (!readEdgesAndNeighbors(state, progress, cells)) {
      return null;
    }
  }
}
