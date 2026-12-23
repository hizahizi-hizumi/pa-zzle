import {
  getInterchangeableWindows,
  type InterchangeableWindows,
} from "@/games/line-connect/problem/generation/interchangeable-window";
import {
  CELL_EDGE_SLOTS,
  CLOCKWISE_DIRECTION_COUNT,
  type LineConnectReadingGrid,
  listClockwiseSteps,
  NO_EDGE,
} from "@/games/line-connect/problem/generation/reading-grid";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";

// 1問で何百万回も読む値。テストの実行では、import した値を読むたびに間接の参照が入って遅いので、手元に写す。
const edgeSlots = CELL_EDGE_SLOTS;
const noEdge = NO_EDGE;
const directionCount = CLOCKWISE_DIRECTION_COUNT;

/**
 * 盤面がつながらなくなると分かる理由。
 * - `dead-end`: 通り道が足りないマス、ちがう線どうし・輪になる所ができる。
 * - `cut-off`: 丸か空きが取り残される。
 * - `crossing`: 盤の縁や引いた線に沿って、2本の線の端が互い違いに並び、どう引いてもぶつかる。
 * - `bottleneck`: 1マス幅の所を2本以上が通ることになる、その先を埋める線が無い、など。
 */
export const lineConnectConflictReasons = [
  "dead-end",
  "cut-off",
  "crossing",
  "bottleneck",
] as const;

export type LineConnectConflictReason =
  (typeof lineConnectConflictReasons)[number];

export type LineConnectReadingOptions = {
  /** 仮に決めた後、通り道の決まった線を延ばす回数の上限。 */
  roundLimit: number;
  /** 切り離しを、延ばすたびに見る・延ばし終えてから見る・見ない。 */
  cutOffCheck: "every-round" | "at-end" | "none";
  checksCrossing: boolean;
  checksBottleneck: boolean;
  /** 「答えは1通り」と知っている人の近道で、引き替えられる窓ができたら除く。 */
  checksInterchangeable: boolean;
};

export const LINE_CONNECT_NO_CONFLICT = -1;

const UNDECIDED = -1;

const NOT_CONNECTED = -1;

/** 辺を通る・通らないに決めていく途中の盤面。{@link rewind} で決める前へ戻せる。 */
export class LineConnectReadingState {
  readonly grid: LineConnectReadingGrid;
  /** 辺が通る 1・通らない 0・未定 -1。 */
  readonly edgeStates: Int8Array;
  /** そのマスにあと何本の辺が要るか。 */
  readonly neededCounts: Uint8Array;
  /** そのマスの未定の辺の数。 */
  readonly undecidedCounts: Uint8Array;
  /** そのマスを端に持つ線の反対の端。どこともつながっていなければ自分。 */
  readonly oppositeEnds: Uint8Array;
  /** そのマスを端に持つ線の番号に 1 を足した値。丸につながっていなければ 0。 */
  readonly lineNumbers: Uint8Array;
  undecidedEdgeCount = 0;
  conflictReason: LineConnectConflictReason = "dead-end";

  private trailLength = 0;
  private readonly trailEdges: Int16Array;
  private readonly trailLeftEnds: Int16Array;
  private readonly trailRightEnds: Uint8Array;
  private readonly trailLeftLines: Uint8Array;
  private readonly trailRightLines: Uint8Array;

  private readonly touchedCells: Uint8Array;
  private readonly touchedMarks: Uint8Array;
  private touchedCount = 0;

  private readonly extendedEdgeMarks: Uint8Array;
  private readonly componentLabels: Uint8Array;
  private readonly queue: Uint8Array;
  private readonly lineFirstEnds: Int16Array;
  private readonly lineSecondEnds: Int16Array;
  private readonly servedComponents: Uint8Array;
  private readonly openCells: Uint8Array;
  private readonly regionLabels: Uint8Array;
  private readonly visitOrders: Uint8Array;
  private readonly lowestReaches: Uint8Array;
  private readonly splittingCells: Uint8Array;
  private readonly clockwiseSteps: readonly number[];
  private readonly walkedSides: Uint8Array;
  private readonly ownerLines: Uint8Array;
  private readonly borderLines: Uint8Array;
  private readonly enclosedLines: Uint8Array;
  private borderLineCount = 0;
  private visitCount = 0;
  private lineCount = 0;
  private pairs: readonly LineConnectPair[] = [];
  private windows: InterchangeableWindows | null = null;

  constructor(grid: LineConnectReadingGrid) {
    const { cellCount, edgeCount } = grid;
    this.grid = grid;
    this.edgeStates = new Int8Array(edgeCount);
    this.neededCounts = new Uint8Array(cellCount);
    this.undecidedCounts = new Uint8Array(cellCount);
    this.oppositeEnds = new Uint8Array(cellCount);
    this.lineNumbers = new Uint8Array(cellCount);
    this.trailEdges = new Int16Array(edgeCount);
    this.trailLeftEnds = new Int16Array(edgeCount);
    this.trailRightEnds = new Uint8Array(edgeCount);
    this.trailLeftLines = new Uint8Array(edgeCount);
    this.trailRightLines = new Uint8Array(edgeCount);
    this.touchedCells = new Uint8Array(cellCount);
    this.touchedMarks = new Uint8Array(cellCount);
    this.extendedEdgeMarks = new Uint8Array(edgeCount);
    this.componentLabels = new Uint8Array(cellCount);
    this.queue = new Uint8Array(cellCount);
    this.lineFirstEnds = new Int16Array(cellCount + 1);
    this.lineSecondEnds = new Int16Array(cellCount + 1);
    this.servedComponents = new Uint8Array(cellCount + 1);
    this.openCells = new Uint8Array(cellCount);
    this.regionLabels = new Uint8Array(cellCount);
    this.visitOrders = new Uint8Array(cellCount);
    this.lowestReaches = new Uint8Array(cellCount);
    this.splittingCells = new Uint8Array(cellCount);
    this.clockwiseSteps = listClockwiseSteps(grid.width);
    this.walkedSides = new Uint8Array(cellCount * directionCount);
    this.ownerLines = new Uint8Array(cellCount);
    this.borderLines = new Uint8Array(cellCount);
    this.enclosedLines = new Uint8Array(cellCount + 1);
  }

  /** 何も引いていない盤面にし、全部のマスを次の読みの対象にする。`hidesPairs` なら、どの丸どうしが組かを使わない。 */
  load(pairs: readonly LineConnectPair[], hidesPairs = false): void {
    const { cellCount, edgeCount, cellEdges } = this.grid;
    this.edgeStates.fill(UNDECIDED);
    this.neededCounts.fill(2);
    this.lineNumbers.fill(0);
    this.trailLength = 0;
    this.undecidedEdgeCount = edgeCount;
    this.pairs = hidesPairs ? [] : pairs;
    this.lineCount = this.pairs.length;
    for (let cell = 0; cell < cellCount; cell += 1) {
      this.oppositeEnds[cell] = cell;
      let edgeCountOfCell = 0;
      while (
        edgeCountOfCell < edgeSlots &&
        cellEdges[cell * edgeSlots + edgeCountOfCell] !== noEdge
      ) {
        edgeCountOfCell += 1;
      }
      this.undecidedCounts[cell] = edgeCountOfCell;
    }
    for (const [line, pair] of pairs.entries()) {
      for (const cell of pair) {
        this.neededCounts[cell] = 1;
        this.lineNumbers[cell] = hidesPairs ? 0 : line + 1;
      }
    }
    this.touchAll();
  }

  get mark(): number {
    return this.trailLength;
  }

  countOpenCells(): number {
    let count = 0;
    for (const undecidedCount of this.undecidedCounts) {
      if (undecidedCount > 0) {
        count += 1;
      }
    }
    return count;
  }

  touchAll(): void {
    this.clearTouched();
    for (let cell = 0; cell < this.grid.cellCount; cell += 1) {
      this.touch(cell);
    }
  }

  clearTouched(): void {
    for (let index = 0; index < this.touchedCount; index += 1) {
      this.touchedMarks[this.touchedCells[index]!] = 0;
    }
    this.touchedCount = 0;
  }

  private touch(cell: number): void {
    if (this.touchedMarks[cell] === 0) {
      this.touchedMarks[cell] = 1;
      this.touchedCells[this.touchedCount] = cell;
      this.touchedCount += 1;
    }
  }

  rewind(mark: number): void {
    const { edgeStarts, edgeEnds } = this.grid;
    while (this.trailLength > mark) {
      this.trailLength -= 1;
      const index = this.trailLength;
      const edge = this.trailEdges[index]!;
      const start = edgeStarts[edge]!;
      const end = edgeEnds[edge]!;
      this.undecidedCounts[start]! += 1;
      this.undecidedCounts[end]! += 1;
      this.edgeStates[edge] = UNDECIDED;
      this.undecidedEdgeCount += 1;
      const leftEnd = this.trailLeftEnds[index]!;
      if (leftEnd === NOT_CONNECTED) {
        continue;
      }
      const rightEnd = this.trailRightEnds[index]!;
      const leftLine = this.trailLeftLines[index]!;
      const rightLine = this.trailRightLines[index]!;
      this.neededCounts[start]! += 1;
      this.neededCounts[end]! += 1;
      this.oppositeEnds[leftEnd] = start;
      this.oppositeEnds[rightEnd] = end;
      this.oppositeEnds[start] = leftEnd;
      this.oppositeEnds[end] = rightEnd;
      this.lineNumbers[leftEnd] = leftLine;
      this.lineNumbers[start] = leftLine;
      this.lineNumbers[rightEnd] = rightLine;
      this.lineNumbers[end] = rightLine;
    }
  }

  /** 辺を通る・通らないに決め、変わったマスを次の読みの対象に足す。その場で決まりに反すれば false。 */
  decide(edge: number, passes: boolean): boolean {
    const decided = this.edgeStates[edge]!;
    if (decided !== UNDECIDED) {
      if (decided === (passes ? 1 : 0)) {
        return true;
      }
      this.conflictReason = "dead-end";
      return false;
    }
    const start = this.grid.edgeStarts[edge]!;
    const end = this.grid.edgeEnds[edge]!;
    const index = this.trailLength;
    if (passes) {
      const leftEnd = this.oppositeEnds[start]!;
      const rightEnd = this.oppositeEnds[end]!;
      const leftLine = this.lineNumbers[start]!;
      const rightLine = this.lineNumbers[end]!;
      if (
        this.neededCounts[start] === 0 ||
        this.neededCounts[end] === 0 ||
        leftEnd === end ||
        (leftLine !== 0 && rightLine !== 0 && leftLine !== rightLine)
      ) {
        this.conflictReason = "dead-end";
        return false;
      }
      this.neededCounts[start]! -= 1;
      this.neededCounts[end]! -= 1;
      const line = leftLine === 0 ? rightLine : leftLine;
      this.oppositeEnds[leftEnd] = rightEnd;
      this.oppositeEnds[rightEnd] = leftEnd;
      this.lineNumbers[leftEnd] = line;
      this.lineNumbers[rightEnd] = line;
      this.trailLeftEnds[index] = leftEnd;
      this.trailRightEnds[index] = rightEnd;
      this.trailLeftLines[index] = leftLine;
      this.trailRightLines[index] = rightLine;
      this.touch(leftEnd);
      this.touch(rightEnd);
    } else {
      this.trailLeftEnds[index] = NOT_CONNECTED;
    }
    this.edgeStates[edge] = passes ? 1 : 0;
    this.undecidedEdgeCount -= 1;
    this.undecidedCounts[start]! -= 1;
    this.undecidedCounts[end]! -= 1;
    this.trailEdges[index] = edge;
    this.trailLength = index + 1;
    this.touch(start);
    this.touch(end);
    if (
      this.undecidedCounts[start]! < this.neededCounts[start]! ||
      this.undecidedCounts[end]! < this.neededCounts[end]!
    ) {
      this.conflictReason = "dead-end";
      return false;
    }
    return true;
  }

  /**
   * 変わったマスから基本の読みを進める。通れなくなる所を閉じ、通り道の決まった線を盤面へ同時に1つずつ延ばすことを繰り返す。
   * つながらないと分かったら、それまでに延ばした回数を返す。分からなければ {@link LINE_CONNECT_NO_CONFLICT} を返す。
   */
  advance({
    roundLimit,
    cutOffCheck,
    checksCrossing,
    checksBottleneck,
    checksInterchangeable,
  }: LineConnectReadingOptions): number {
    let mark = 0;
    for (let round = 0; ; round += 1) {
      if (
        !this.closeUnusableEdges() ||
        (cutOffCheck === "every-round" && !this.isConnectable()) ||
        (checksCrossing && !this.canAvoidCrossing()) ||
        (checksBottleneck && !this.canPassBottlenecks()) ||
        (checksInterchangeable && !this.hasSingleDrawing(mark))
      ) {
        return round;
      }
      mark = this.trailLength;
      if (round >= roundLimit) {
        return LINE_CONNECT_NO_CONFLICT;
      }
      if (!this.markForcedEdges()) {
        return cutOffCheck === "at-end" && !this.isConnectable()
          ? round
          : LINE_CONNECT_NO_CONFLICT;
      }
      if (!this.passMarkedEdges()) {
        return round + 1;
      }
    }
  }

  /** 線の通り終えたマスの残りの辺、輪になる辺、ちがう線どうしがつながる辺を、通らないに決める。 */
  private closeUnusableEdges(): boolean {
    const { cellEdges, cellNeighbors } = this.grid;
    const count = this.touchedCount;
    for (let index = 0; index < count; index += 1) {
      const cell = this.touchedCells[index]!;
      if (this.undecidedCounts[cell] === 0) {
        continue;
      }
      const isFinished = this.neededCounts[cell] === 0;
      const line = this.lineNumbers[cell]!;
      const opposite = this.oppositeEnds[cell]!;
      if (!isFinished && line === 0 && opposite === cell) {
        continue;
      }
      const first = cell * edgeSlots;
      for (let slot = first; slot < first + edgeSlots; slot += 1) {
        const edge = cellEdges[slot]!;
        if (edge === noEdge) {
          break;
        }
        if (this.edgeStates[edge] !== UNDECIDED) {
          continue;
        }
        const neighbor = cellNeighbors[slot]!;
        const isUnusable =
          isFinished ||
          neighbor === opposite ||
          (line !== 0 &&
            this.lineNumbers[neighbor] !== 0 &&
            this.neededCounts[neighbor] !== 0 &&
            this.lineNumbers[neighbor] !== line);
        if (isUnusable && !this.decide(edge, false)) {
          return false;
        }
      }
    }
    return true;
  }

  /** 変わったマスのうち、通り道が要る数しか残っていないマスの辺に印を付ける。1つも無ければ false。 */
  private markForcedEdges(): boolean {
    const { cellEdges } = this.grid;
    let hasForced = false;
    for (let index = 0; index < this.touchedCount; index += 1) {
      const cell = this.touchedCells[index]!;
      const needed = this.neededCounts[cell]!;
      if (needed === 0 || this.undecidedCounts[cell] !== needed) {
        continue;
      }
      const first = cell * edgeSlots;
      for (let slot = first; slot < first + edgeSlots; slot += 1) {
        const edge = cellEdges[slot]!;
        if (edge === noEdge) {
          break;
        }
        if (this.edgeStates[edge] === UNDECIDED) {
          this.extendedEdgeMarks[edge] = 1;
          hasForced = true;
        }
      }
    }
    this.clearTouched();
    return hasForced;
  }

  private passMarkedEdges(): boolean {
    let isPassable = true;
    for (let edge = 0; edge < this.grid.edgeCount; edge += 1) {
      if (this.extendedEdgeMarks[edge] === 0) {
        continue;
      }
      this.extendedEdgeMarks[edge] = 0;
      isPassable = isPassable && this.decide(edge, true);
    }
    return isPassable;
  }

  /** 切り離しの読み。どの線も両端が残りのマスでつながり、残りのマスのどのまとまりにも、両端の届く線がある。 */
  private isConnectable(): boolean {
    const { cellCount, cellEdges, cellNeighbors } = this.grid;
    const labels = this.componentLabels.fill(0);
    this.collectLineEnds();
    let componentCount = 0;
    for (let origin = 0; origin < cellCount; origin += 1) {
      if (
        this.neededCounts[origin] === 0 ||
        this.lineNumbers[origin] !== 0 ||
        labels[origin] !== 0
      ) {
        continue;
      }
      componentCount += 1;
      labels[origin] = componentCount;
      this.queue[0] = origin;
      let queued = 1;
      for (let head = 0; head < queued; head += 1) {
        const cell = this.queue[head]!;
        const opposite = this.oppositeEnds[cell]!;
        if (labels[opposite] === 0) {
          labels[opposite] = componentCount;
          this.queue[queued] = opposite;
          queued += 1;
        }
        const first = cell * edgeSlots;
        for (let slot = first; slot < first + edgeSlots; slot += 1) {
          const edge = cellEdges[slot]!;
          if (edge === noEdge) {
            break;
          }
          const neighbor = cellNeighbors[slot]!;
          if (
            this.edgeStates[edge] === UNDECIDED &&
            labels[neighbor] === 0 &&
            this.lineNumbers[neighbor] === 0 &&
            this.neededCounts[neighbor] !== 0
          ) {
            labels[neighbor] = componentCount;
            this.queue[queued] = neighbor;
            queued += 1;
          }
        }
      }
    }
    const served = this.servedComponents.fill(0);
    let servedCount = 0;
    for (let line = 1; line <= this.lineCount; line += 1) {
      const firstEnd = this.lineFirstEnds[line]!;
      if (firstEnd === NOT_CONNECTED) {
        continue;
      }
      const secondEnd = this.lineSecondEnds[line]!;
      if (secondEnd === NOT_CONNECTED) {
        this.conflictReason = "cut-off";
        return false;
      }
      let isJoinable = false;
      for (let left = 0; left < edgeSlots; left += 1) {
        const leftSlot = firstEnd * edgeSlots + left;
        const leftEdge = cellEdges[leftSlot]!;
        if (leftEdge === noEdge) {
          break;
        }
        if (this.edgeStates[leftEdge] !== UNDECIDED) {
          continue;
        }
        const leftNeighbor = cellNeighbors[leftSlot]!;
        if (leftNeighbor === secondEnd) {
          isJoinable = true;
          continue;
        }
        const label = labels[leftNeighbor]!;
        if (label === 0) {
          continue;
        }
        for (let right = 0; right < edgeSlots; right += 1) {
          const rightSlot = secondEnd * edgeSlots + right;
          const rightEdge = cellEdges[rightSlot]!;
          if (rightEdge === noEdge) {
            break;
          }
          if (
            this.edgeStates[rightEdge] === UNDECIDED &&
            labels[cellNeighbors[rightSlot]!] === label
          ) {
            isJoinable = true;
            if (served[label] === 0) {
              served[label] = 1;
              servedCount += 1;
            }
          }
        }
      }
      if (!isJoinable) {
        this.conflictReason = "cut-off";
        return false;
      }
    }
    if (servedCount !== componentCount) {
      this.conflictReason = "cut-off";
      return false;
    }
    return true;
  }

  /** まだつながり切っていない線の、両端のマスを集める。 */
  private collectLineEnds(): void {
    this.lineFirstEnds.fill(NOT_CONNECTED, 0, this.lineCount + 1);
    this.lineSecondEnds.fill(NOT_CONNECTED, 0, this.lineCount + 1);
    for (let cell = 0; cell < this.grid.cellCount; cell += 1) {
      const line = this.lineNumbers[cell]!;
      if (line === 0 || this.neededCounts[cell] === 0) {
        continue;
      }
      if (this.lineFirstEnds[line] === NOT_CONNECTED) {
        this.lineFirstEnds[line] = cell;
      } else {
        this.lineSecondEnds[line] = cell;
      }
    }
  }

  /**
   * 横切りの読み。線を引ける所（空きのマスと、丸につながっていない線）の縁を1周ずつたどり、縁に出てくる線の端の順を見る。
   * 同じ縁に両端のある2本の線は、端が互い違いに並ぶなら、縁の内側でぶつかる。
   */
  private canAvoidCrossing(): boolean {
    this.markOwnerLines();
    this.walkedSides.fill(0);
    for (let cell = 0; cell < this.grid.cellCount; cell += 1) {
      if (this.lineNumbers[cell] === 0 || this.neededCounts[cell] === 0) {
        continue;
      }
      for (let direction = 0; direction < directionCount; direction += 1) {
        if (
          this.isDrawable(cell, direction) &&
          !this.hasSeparableBorder(cell, direction)
        ) {
          this.conflictReason = "crossing";
          return false;
        }
      }
    }
    return true;
  }

  /** そのマスからその向きに始まる縁を1周たどる。もうたどった縁なら調べず true。 */
  private hasSeparableBorder(origin: number, direction: number): boolean {
    if (this.walkedSides[origin * directionCount + direction] === 1) {
      return true;
    }
    this.borderLineCount = 0;
    this.enclosedLines.fill(0);
    let cell = origin;
    let heading = direction;
    while (this.walkedSides[cell * directionCount + heading] === 0) {
      this.walkedSides[cell * directionCount + heading] = 1;
      if (!this.passBorderCell(cell)) {
        return false;
      }
      cell += this.clockwiseSteps[heading]!;
      // 縁を右手に見て、右へ曲がる・直進・左へ曲がる・戻るの順に選ぶ。
      heading = (heading + 1) % directionCount;
      while (!this.isDrawable(cell, heading)) {
        heading = (heading + directionCount - 1) % directionCount;
      }
    }
    return true;
  }

  /** 縁のマスを通り、線の端なら順に積む。ほかの線の両端に挟まれた線の端が、挟まれた所の外にも出てきたら false。 */
  private passBorderCell(cell: number): boolean {
    const line = this.ownerLines[cell]!;
    if (line === 0) {
      return true;
    }
    if (this.enclosedLines[line] === 1) {
      return false;
    }
    let position = this.borderLineCount - 1;
    while (position >= 0 && this.borderLines[position] !== line) {
      position -= 1;
    }
    if (position < 0) {
      this.borderLines[this.borderLineCount] = line;
      this.borderLineCount += 1;
      return true;
    }
    for (let index = position + 1; index < this.borderLineCount; index += 1) {
      this.enclosedLines[this.borderLines[index]!] = 1;
    }
    this.borderLineCount = position + 1;
    return true;
  }

  /** そのマスからその向きへ、丸につながった線のほかに、線を引けるか。もう引いてある線は、丸につながっていなければ数える。 */
  private isDrawable(cell: number, direction: number): boolean {
    const edge = this.grid.clockwiseEdges[cell * directionCount + direction]!;
    return (
      edge !== noEdge &&
      (this.edgeStates[edge] === UNDECIDED ||
        (this.edgeStates[edge] === 1 && this.ownerLines[cell] === 0))
    );
  }

  /** 丸から、通ると決まった辺をたどれるマスに、線の番号に 1 を足した値を付ける。 */
  private markOwnerLines(): void {
    this.ownerLines.fill(0);
    for (const [line, pair] of this.pairs.entries()) {
      for (const terminal of pair) {
        for (
          let cell = terminal;
          cell !== NOT_CONNECTED;
          cell = this.findUnownedNeighbor(cell)
        ) {
          this.ownerLines[cell] = line + 1;
        }
      }
    }
  }

  private findUnownedNeighbor(cell: number): number {
    const { cellEdges, cellNeighbors } = this.grid;
    const first = cell * edgeSlots;
    for (let slot = first; slot < first + edgeSlots; slot += 1) {
      const edge = cellEdges[slot]!;
      if (edge === noEdge) {
        break;
      }
      const neighbor = cellNeighbors[slot]!;
      if (this.edgeStates[edge] === 1 && this.ownerLines[neighbor] === 0) {
        return neighbor;
      }
    }
    return NOT_CONNECTED;
  }

  /**
   * くびれの読み。空きの1マス（引きかけの線なら両端の2マス）を通れるのは1本だけなので、そこを除いて空きを分け、
   * そこを通らないとつながらない線が2本以上あるか、残るまとまりを埋められる線が無ければ false。
   */
  private canPassBottlenecks(): boolean {
    const { cellCount } = this.grid;
    for (let cell = 0; cell < cellCount; cell += 1) {
      this.openCells[cell] =
        this.neededCounts[cell] !== 0 && this.lineNumbers[cell] === 0 ? 1 : 0;
    }
    this.collectLineEnds();
    const wholeCount = this.labelRegions(NOT_CONNECTED);
    const wholeLabels = Uint8Array.from(this.regionLabels);
    const wholeSizes = new Uint8Array(wholeCount + 1);
    for (const label of wholeLabels) {
      wholeSizes[label]! += 1;
    }
    this.findSplittingCells();
    for (let cell = 0; cell < cellCount; cell += 1) {
      const opposite = this.oppositeEnds[cell]!;
      if (this.openCells[cell] === 0 || opposite < cell) {
        continue;
      }
      let regionCount: number;
      if (this.splittingCells[cell] === 1) {
        regionCount = this.labelRegions(cell);
      } else {
        const label = wholeLabels[cell]!;
        const removesRegion = wholeSizes[label] === (opposite === cell ? 1 : 2);
        this.regionLabels.set(wholeLabels);
        this.regionLabels[cell] = 0;
        this.regionLabels[opposite] = 0;
        regionCount = wholeCount;
        if (removesRegion) {
          // まとまりの番号を 1 から詰めておく。
          for (let index = 0; index < cellCount; index += 1) {
            if (this.regionLabels[index]! > label) {
              this.regionLabels[index]! -= 1;
            }
          }
          regionCount -= 1;
        }
      }
      if (!this.canServeRegions(regionCount)) {
        this.conflictReason = "bottleneck";
        return false;
      }
    }
    return true;
  }

  /** 空きを、`removedCell` を端に持つ引きかけの線を除いて、つながったまとまりに分け、その数を返す。 */
  private labelRegions(removedCell: number): number {
    const { cellCount, cellEdges, cellNeighbors } = this.grid;
    const labels = this.regionLabels.fill(0);
    const removedOpposite =
      removedCell === NOT_CONNECTED
        ? NOT_CONNECTED
        : this.oppositeEnds[removedCell]!;
    let regionCount = 0;
    for (let origin = 0; origin < cellCount; origin += 1) {
      if (
        this.openCells[origin] === 0 ||
        labels[origin] !== 0 ||
        origin === removedCell ||
        origin === removedOpposite
      ) {
        continue;
      }
      regionCount += 1;
      labels[origin] = regionCount;
      this.queue[0] = origin;
      let queued = 1;
      for (let head = 0; head < queued; head += 1) {
        const cell = this.queue[head]!;
        const opposite = this.oppositeEnds[cell]!;
        if (labels[opposite] === 0) {
          labels[opposite] = regionCount;
          this.queue[queued] = opposite;
          queued += 1;
        }
        const first = cell * edgeSlots;
        for (let slot = first; slot < first + edgeSlots; slot += 1) {
          const edge = cellEdges[slot]!;
          if (edge === noEdge) {
            break;
          }
          const neighbor = cellNeighbors[slot]!;
          if (
            this.edgeStates[edge] === UNDECIDED &&
            this.openCells[neighbor] === 1 &&
            labels[neighbor] === 0 &&
            neighbor !== removedCell &&
            neighbor !== removedOpposite
          ) {
            labels[neighbor] = regionCount;
            this.queue[queued] = neighbor;
            queued += 1;
          }
        }
      }
    }
    return regionCount;
  }

  /** 除くと空きのまとまりが分かれるマス（関節点）に印を付ける。引きかけの線の両端は1つのマスとして扱う。 */
  private findSplittingCells(): void {
    this.visitOrders.fill(0);
    this.splittingCells.fill(0);
    this.visitCount = 0;
    for (let cell = 0; cell < this.grid.cellCount; cell += 1) {
      if (this.openCells[cell] === 1 && this.visitOrders[cell] === 0) {
        this.visitForSplitting(cell, NOT_CONNECTED);
      }
    }
  }

  private visitForSplitting(cell: number, parent: number): void {
    const { cellEdges, cellNeighbors } = this.grid;
    const opposite = this.oppositeEnds[cell]!;
    this.visitCount += 1;
    const order = this.visitCount;
    this.visitOrders[cell] = order;
    this.visitOrders[opposite] = order;
    let lowest = order;
    let childCount = 0;
    let splits = false;
    for (let side = 0; side < (opposite === cell ? 1 : 2); side += 1) {
      const first = (side === 0 ? cell : opposite) * edgeSlots;
      for (let slot = first; slot < first + edgeSlots; slot += 1) {
        const edge = cellEdges[slot]!;
        if (edge === noEdge) {
          break;
        }
        const neighbor = cellNeighbors[slot]!;
        if (
          this.edgeStates[edge] !== UNDECIDED ||
          this.openCells[neighbor] === 0
        ) {
          continue;
        }
        const neighborOrder = this.visitOrders[neighbor]!;
        if (neighborOrder === 0) {
          childCount += 1;
          this.visitForSplitting(neighbor, order);
          const reach = this.lowestReaches[neighbor]!;
          lowest = Math.min(lowest, reach);
          splits ||= reach >= order;
        } else if (neighborOrder !== parent) {
          lowest = Math.min(lowest, neighborOrder);
        }
      }
    }
    this.lowestReaches[cell] = lowest;
    this.lowestReaches[opposite] = lowest;
    if (parent === NOT_CONNECTED ? childCount > 1 : splits) {
      this.splittingCells[cell] = 1;
      this.splittingCells[opposite] = 1;
    }
  }

  /** {@link regionLabels} のまとまりを、除いた所を通れる1本と、通らずにつながる線とで全部埋められるか。 */
  private canServeRegions(regionCount: number): boolean {
    let served = 0;
    let crossingCount = 0;
    let crossingReach = 0;
    for (let line = 1; line <= this.lineCount; line += 1) {
      const firstEnd = this.lineFirstEnds[line]!;
      if (firstEnd === NOT_CONNECTED) {
        continue;
      }
      const secondEnd = this.lineSecondEnds[line]!;
      const firstReach = this.getRegionReach(firstEnd);
      const secondReach = this.getRegionReach(secondEnd);
      served |= firstReach & secondReach;
      if (
        (firstReach & secondReach) === 0 &&
        !this.isUndecidedNeighbor(firstEnd, secondEnd)
      ) {
        crossingCount += 1;
        crossingReach = firstReach | secondReach;
      }
    }
    if (crossingCount > 1) {
      return false;
    }
    const unserved = ((1 << regionCount) - 1) & ~served;
    if (unserved === 0) {
      return true;
    }
    if (crossingCount === 1) {
      return (unserved & ~crossingReach) === 0;
    }
    for (let line = 1; line <= this.lineCount; line += 1) {
      const firstEnd = this.lineFirstEnds[line]!;
      if (firstEnd === NOT_CONNECTED) {
        continue;
      }
      const reach =
        this.getRegionReach(firstEnd) |
        this.getRegionReach(this.lineSecondEnds[line]!);
      if ((unserved & ~reach) === 0) {
        return true;
      }
    }
    return false;
  }

  /** そのマスから未定の辺で入れるまとまりを、番号のビットで表した値。 */
  private getRegionReach(cell: number): number {
    const { cellEdges, cellNeighbors } = this.grid;
    const first = cell * edgeSlots;
    let reach = 0;
    for (let slot = first; slot < first + edgeSlots; slot += 1) {
      const edge = cellEdges[slot]!;
      if (edge === noEdge) {
        break;
      }
      const label = this.regionLabels[cellNeighbors[slot]!]!;
      if (this.edgeStates[edge] === UNDECIDED && label > 0) {
        reach |= 1 << (label - 1);
      }
    }
    return reach;
  }

  private isUndecidedNeighbor(from: number, to: number): boolean {
    const { cellEdges, cellNeighbors } = this.grid;
    const first = from * edgeSlots;
    for (let slot = first; slot < first + edgeSlots; slot += 1) {
      if (cellNeighbors[slot] === to) {
        return this.edgeStates[cellEdges[slot]!] === UNDECIDED;
      }
    }
    return false;
  }

  /** `mark` の後に決めた辺を含む窓に、引き替えられる線の通り方ができていないか。 */
  private hasSingleDrawing(mark: number): boolean {
    this.windows ??= getInterchangeableWindows(this.grid);
    const { windows, windowIndexesByEdge } = this.windows;
    for (let index = mark; index < this.trailLength; index += 1) {
      for (const windowIndex of windowIndexesByEdge[this.trailEdges[index]!]!) {
        const { edges, interchangeable } = windows[windowIndex]!;
        let drawing = 0;
        let isDecided = true;
        for (let bit = 0; bit < edges.length; bit += 1) {
          const edgeState = this.edgeStates[edges[bit]!]!;
          if (edgeState === UNDECIDED) {
            isDecided = false;
            break;
          }
          drawing |= edgeState << bit;
        }
        if (isDecided && interchangeable[drawing] === 1) {
          this.conflictReason = "dead-end";
          return false;
        }
      }
    }
    return true;
  }
}
