import {
  DIRECTION_COUNT,
  isSettled,
  listOpeningsInSet,
  type OpeningMask,
  oppositeDirections,
  possibleOpenings,
  sharedOpenings,
} from "@/games/pipe-puzzle/problem/generation/opening-masks";
import type { PipePuzzleReadingGrid } from "@/games/pipe-puzzle/problem/generation/reading-grid";
import { PipePuzzleReadingState } from "@/games/pipe-puzzle/problem/generation/reading-state";

/**
 * 仮に向けた先で見つけた、行き場の無い所。
 * - `stepCount`: 仮に向けてから、続けて決まるパイプを何段たどったか。同時に決まるものは1段。
 * - `pipeCount`: 行き場が無い理由に要るパイプの数。仮に向けた1本と、行き場を無くした1本を含む。
 */
export type PipePuzzleTrialConflict = { stepCount: number; pipeCount: number };

/** 128マスの盤まで表せる。 */
const WORD_COUNT = 4;
const WORD_BITS = 32;

function countWordBits(word: number): number {
  let rest = word - ((word >>> 1) & 0x55555555);
  rest = (rest & 0x33333333) + ((rest >>> 2) & 0x33333333);
  return Math.imul((rest + (rest >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** マスの集まりを `WORD_COUNT` 個の数のビットで表し、いくつも並べた表。0番からの並びの意味は、使う側が決める。 */
class CellSetTable {
  readonly words: Int32Array;

  constructor(length: number) {
    this.words = new Int32Array(length * WORD_COUNT);
  }

  clear(): void {
    this.words.fill(0);
  }

  count(index: number): number {
    const at = index * WORD_COUNT;
    return (
      countWordBits(this.words[at]!) +
      countWordBits(this.words[at + 1]!) +
      countWordBits(this.words[at + 2]!) +
      countWordBits(this.words[at + 3]!)
    );
  }

  empty(index: number): void {
    const at = index * WORD_COUNT;
    this.words[at] = 0;
    this.words[at + 1] = 0;
    this.words[at + 2] = 0;
    this.words[at + 3] = 0;
  }

  set(index: number, source: CellSetTable, sourceIndex: number): void {
    const at = index * WORD_COUNT;
    const from = sourceIndex * WORD_COUNT;
    this.words[at] = source.words[from]!;
    this.words[at + 1] = source.words[from + 1]!;
    this.words[at + 2] = source.words[from + 2]!;
    this.words[at + 3] = source.words[from + 3]!;
  }

  merge(index: number, source: CellSetTable, sourceIndex: number): void {
    const at = index * WORD_COUNT;
    const from = sourceIndex * WORD_COUNT;
    this.words[at] = this.words[at]! | source.words[from]!;
    this.words[at + 1] = this.words[at + 1]! | source.words[from + 1]!;
    this.words[at + 2] = this.words[at + 2]! | source.words[from + 2]!;
    this.words[at + 3] = this.words[at + 3]! | source.words[from + 3]!;
  }

  addCell(index: number, cell: number): void {
    const at = index * WORD_COUNT + Math.floor(cell / WORD_BITS);
    this.words[at] = this.words[at]! | (1 << (cell % WORD_BITS));
  }
}

// `scratch` の添字。
const JOINED_REASON = 0;
const CELL_REASON = 1;
const BEST_REASON = 2;
const REASON = 3;
const SCRATCH_LENGTH = 4;

/** 1本を仮に向け、そこから決まるパイプを追って、行き場が無くなるかを調べる。同じ大きさの盤で使い回す。 */
export class PipePuzzleTrialReader {
  private readonly grid: PipePuzzleReadingGrid;
  private readonly state: PipePuzzleReadingState;
  /** 仮に向けてから分かったことの理由に要るパイプ。添字は順に、境目・マス・まとまりの番号。 */
  private readonly borderReasons: CellSetTable;
  private readonly cellReasons: CellSetTable;
  private readonly groupReasons: CellSetTable;
  private readonly scratch = new CellSetTable(SCRATCH_LENGTH);
  /** 次の段で決める境目。値は `マスの番号 * DIRECTION_COUNT * 2 + 向きの番号 * 2 + 開くなら 1`。 */
  private impliedOpenings: Int32Array;
  private impliedReasons: CellSetTable;
  private impliedCount = 0;
  private nextOpenings: Int32Array;
  private nextReasons: CellSetTable;
  private nextCount = 0;
  private readonly touchedMarks: Uint8Array;
  private readonly joinedGroups: number[] = [];
  private smallestPipeCount = Number.POSITIVE_INFINITY;

  constructor(grid: PipePuzzleReadingGrid) {
    const { cellCount, borderCount } = grid;
    const slotCount = cellCount * DIRECTION_COUNT;
    this.grid = grid;
    this.state = new PipePuzzleReadingState(grid);
    this.borderReasons = new CellSetTable(borderCount);
    this.cellReasons = new CellSetTable(cellCount);
    this.groupReasons = new CellSetTable(cellCount);
    this.impliedOpenings = new Int32Array(slotCount);
    this.impliedReasons = new CellSetTable(slotCount);
    this.nextOpenings = new Int32Array(slotCount);
    this.nextReasons = new CellSetTable(slotCount);
    this.touchedMarks = new Uint8Array(cellCount);
  }

  findConflict(
    start: PipePuzzleReadingState,
    cell: number,
    openings: OpeningMask,
    maximumStepCount: number,
  ): PipePuzzleTrialConflict | null {
    const { state, scratch } = this;
    state.copyFrom(start);
    this.borderReasons.clear();
    this.cellReasons.clear();
    this.groupReasons.clear();
    this.smallestPipeCount = Number.POSITIVE_INFINITY;
    this.nextCount = 0;
    state.orientations[cell] = 1 << openings;
    this.cellReasons.addCell(cell, cell);
    scratch.empty(REASON);
    scratch.addCell(REASON, cell);
    this.collectImpliedOpenings(cell);
    for (let stepCount = 1; stepCount <= maximumStepCount; stepCount += 1) {
      this.advance();
      this.decideBorders();
      if (this.smallestPipeCount === Number.POSITIVE_INFINITY) {
        this.touchJoinedGroups();
        this.narrowTouchedCells();
      }
      if (this.smallestPipeCount !== Number.POSITIVE_INFINITY) {
        this.touchedMarks.fill(0);
        return { stepCount, pipeCount: this.smallestPipeCount };
      }
      if (this.nextCount === 0) {
        return null;
      }
    }
    return null;
  }

  private advance(): void {
    const openings = this.impliedOpenings;
    const reasons = this.impliedReasons;
    this.impliedOpenings = this.nextOpenings;
    this.impliedReasons = this.nextReasons;
    this.impliedCount = this.nextCount;
    this.nextOpenings = openings;
    this.nextReasons = reasons;
    this.nextCount = 0;
    this.joinedGroups.length = 0;
  }

  /** `scratch` の `REASON` を理由に、残った向きの全部で開く口・閉じる口を、次の段で決める境目に足す。 */
  private collectImpliedOpenings(cell: number): void {
    const { orientations, openedMasks, closedMasks } = this.state;
    const kept = orientations[cell]!;
    const shared = sharedOpenings[kept]!;
    const possible = possibleOpenings[kept]!;
    const unknown = ~(openedMasks[cell]! | closedMasks[cell]!);
    for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
      if (((unknown >> direction) & 1) === 0) {
        continue;
      }
      const isOpen = (shared >> direction) & 1;
      if (isOpen === 1 || ((possible >> direction) & 1) === 0) {
        this.nextOpenings[this.nextCount] =
          (cell * DIRECTION_COUNT + direction) * 2 + isOpen;
        this.nextReasons.set(this.nextCount, this.scratch, REASON);
        this.nextCount += 1;
      }
    }
  }

  private reportConflict(table: CellSetTable, index: number): void {
    this.smallestPipeCount = Math.min(
      this.smallestPipeCount,
      table.count(index),
    );
  }

  private decideBorders(): void {
    const { state, scratch, borderReasons, groupReasons, impliedReasons } =
      this;
    const { openedMasks, closedMasks, groups } = state;
    const { neighbors, borders } = this.grid;
    for (let index = 0; index < this.impliedCount; index += 1) {
      const packed = this.impliedOpenings[index]!;
      const isOpen = (packed & 1) === 1;
      const slot = packed >> 1;
      const cell = Math.floor(slot / DIRECTION_COUNT);
      const direction = slot % DIRECTION_COUNT;
      const opening = 1 << direction;
      const border = borders[slot]!;
      if (((openedMasks[cell]! | closedMasks[cell]!) & opening) !== 0) {
        if (((openedMasks[cell]! & opening) !== 0) !== isOpen) {
          scratch.set(REASON, impliedReasons, index);
          scratch.merge(REASON, borderReasons, border);
          this.reportConflict(scratch, REASON);
        } else if (borderReasons.count(border) > impliedReasons.count(index)) {
          borderReasons.set(border, impliedReasons, index);
        }
        continue;
      }
      const neighbor = neighbors[slot]!;
      const facingOpening = 1 << oppositeDirections[direction]!;
      borderReasons.set(border, impliedReasons, index);
      this.touchedMarks[cell] = 1;
      this.touchedMarks[neighbor] = 1;
      const masks = isOpen ? openedMasks : closedMasks;
      masks[cell] = masks[cell]! | opening;
      masks[neighbor] = masks[neighbor]! | facingOpening;
      if (!isOpen) {
        continue;
      }
      const group = groups[cell]!;
      const facingGroup = groups[neighbor]!;
      scratch.set(JOINED_REASON, impliedReasons, index);
      scratch.merge(JOINED_REASON, groupReasons, group);
      scratch.merge(JOINED_REASON, groupReasons, facingGroup);
      if (group === facingGroup) {
        this.reportConflict(scratch, JOINED_REASON);
        continue;
      }
      const joined = state.joinGroups(group, facingGroup);
      groupReasons.set(joined, scratch, JOINED_REASON);
      this.joinedGroups.push(joined);
      if (state.isShutGroup(joined)) {
        this.reportConflict(scratch, JOINED_REASON);
      }
    }
  }

  /** つながりが変わったまとまりの、まだ分からない口のまわりを、向きを絞り直すマスに足す。 */
  private touchJoinedGroups(): void {
    const { openedMasks, closedMasks, groups, nextMembers } = this.state;
    const { neighbors } = this.grid;
    const seenGroups: number[] = [];
    for (const joined of this.joinedGroups) {
      const group = groups[joined]!;
      if (seenGroups.includes(group)) {
        continue;
      }
      seenGroups.push(group);
      let member = group;
      do {
        const unknown = ~(openedMasks[member]! | closedMasks[member]!);
        for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
          if (((unknown >> direction) & 1) === 1) {
            this.touchedMarks[member] = 1;
            this.touchedMarks[
              neighbors[member * DIRECTION_COUNT + direction]!
            ] = 1;
          }
        }
        member = nextMembers[member]!;
      } while (member !== group);
    }
  }

  private narrowTouchedCells(): void {
    const { touchedMarks } = this;
    for (let cell = 0; cell < touchedMarks.length; cell += 1) {
      if (touchedMarks[cell] === 1) {
        touchedMarks[cell] = 0;
        this.narrowCell(cell);
      }
    }
  }

  private narrowCell(cell: number): void {
    const { state, scratch, cellReasons } = this;
    const { orientations, openedMasks, closedMasks } = state;
    const current = orientations[cell]!;
    const isCurrentSettled = isSettled(current);
    let kept = current;
    scratch.set(CELL_REASON, cellReasons, cell);
    for (const openings of listOpeningsInSet(current)) {
      const clash =
        (openings & closedMasks[cell]!) | (openedMasks[cell]! & ~openings);
      if (clash !== 0) {
        this.findSmallestBorderReason(cell, clash);
      } else if (!isCurrentSettled && state.isShapeBroken(cell, openings)) {
        this.collectGroupReasons(cell, openings & ~openedMasks[cell]!);
      } else {
        continue;
      }
      kept &= ~(1 << openings);
      scratch.merge(CELL_REASON, scratch, BEST_REASON);
    }
    if (kept === 0) {
      scratch.addCell(CELL_REASON, cell);
      this.reportConflict(scratch, CELL_REASON);
      return;
    }
    orientations[cell] = kept;
    cellReasons.set(cell, scratch, CELL_REASON);
    scratch.set(REASON, scratch, CELL_REASON);
    scratch.addCell(REASON, cell);
    this.collectImpliedOpenings(cell);
  }

  /** 食い違う口のうち、理由に要るパイプがいちばん少ないものを `BEST_REASON` に置く。 */
  private findSmallestBorderReason(cell: number, clash: OpeningMask): void {
    const { borders } = this.grid;
    let smallestCount = Number.POSITIVE_INFINITY;
    this.scratch.empty(BEST_REASON);
    for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
      if (((clash >> direction) & 1) === 0) {
        continue;
      }
      const border = borders[cell * DIRECTION_COUNT + direction]!;
      const count = border < 0 ? 0 : this.borderReasons.count(border);
      if (count < smallestCount) {
        smallestCount = count;
        if (count === 0) {
          this.scratch.empty(BEST_REASON);
        } else {
          this.scratch.set(BEST_REASON, this.borderReasons, border);
        }
      }
    }
  }

  private collectGroupReasons(cell: number, added: OpeningMask): void {
    const { groups } = this.state;
    const { neighbors } = this.grid;
    this.scratch.set(BEST_REASON, this.groupReasons, groups[cell]!);
    for (let direction = 0; direction < DIRECTION_COUNT; direction += 1) {
      if (((added >> direction) & 1) === 1) {
        this.scratch.merge(
          BEST_REASON,
          this.groupReasons,
          groups[neighbors[cell * DIRECTION_COUNT + direction]!]!,
        );
      }
    }
  }
}
