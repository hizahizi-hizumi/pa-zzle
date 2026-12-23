import {
  addEdge,
  EDGE_SET_LENGTH,
  type EdgeSet,
  hasEdge,
  listEdges,
} from "@/games/pearl-loop/problem/generation/edge-set";
import {
  listPearlPairings,
  type ReadingBoard,
} from "@/games/pearl-loop/problem/generation/reading-board";
import {
  addPackedEdges,
  completesLoop,
  countThreadsAt,
  findCommonEdges,
  isDecided,
  type ReadingOutcome,
  type ReadingState,
} from "@/games/pearl-loop/problem/generation/reading-state";

/**
 * 今の状態から同時に言える境目を `threads`・`crosses` に足す読み。状態は変えない。
 * ただし `solved` を返すときは、輪を閉じる糸を状態に入れ、入れる前の状態を `closing` に残す。
 *
 * どの読みも、決まった境目が増えて言えることが減らない。だから、使う順で止まる所は変わらない。
 */
type Reading = (
  state: ReadingState,
  threads: EdgeSet,
  crosses: EdgeSet,
) => ReadingOutcome;

export function findEdgeBetween(
  { geometry }: ReadingBoard,
  cell: number,
  otherCell: number,
): number {
  const { cellEdges, neighborCells } = geometry;
  for (let index = cell * 4; index < cell * 4 + 4; index += 1) {
    if (neighborCells[index] === otherCell) {
      return cellEdges[index]!;
    }
  }
  return -1;
}

/** 真珠1つの通り方で新しく引く糸は、真珠から出る2本と、その先の2本まで。1本ごとに2つの端が動く。 */
const MAXIMUM_MOVED_END_COUNT = 8;

// 通り方を1つ見るたびに使うので、呼ぶたびに作らずに使い回す。
const extendedThreads = new Int32Array(EDGE_SET_LENGTH);
const movedCells = new Int16Array(MAXIMUM_MOVED_END_COUNT);
const movedFarEnds = new Int16Array(MAXIMUM_MOVED_END_COUNT);

function findMovedFarEnd(
  farEnds: Int16Array,
  movedCount: number,
  cell: number,
): number {
  for (let index = movedCount - 1; index >= 0; index -= 1) {
    if (movedCells[index] === cell) {
      return movedFarEnds[index]!;
    }
  }
  return farEnds[cell]!;
}

/** `passage` の糸を足すと、解き終わらないのに輪が閉じるか。 */
function closesEarly(
  { board, threads, threadCount, decidedBits, farEnds }: ReadingState,
  cell: number,
  passage: number,
): boolean {
  const { edges } = board.cells[cell]!;
  const { edgeCells } = board.geometry;
  const addedBits = passage & 0xffff & ~decidedBits[cell]!;
  let movedCount = 0;
  for (let rest = addedBits; rest !== 0; rest &= rest - 1) {
    const edge = edges[31 - Math.clz32(rest & -rest)]!;
    const first = edgeCells[edge * 2]!;
    const second = edgeCells[edge * 2 + 1]!;
    const firstEnd = findMovedFarEnd(farEnds, movedCount, first);
    const secondEnd = findMovedFarEnd(farEnds, movedCount, second);
    if (firstEnd === second) {
      extendedThreads.set(threads);
      let otherThreadCount = threadCount - 1;
      for (let added = addedBits; added !== 0; added &= added - 1) {
        addEdge(extendedThreads, edges[31 - Math.clz32(added & -added)]!);
        otherThreadCount += 1;
      }
      return !completesLoop(
        board,
        extendedThreads,
        otherThreadCount,
        edge,
        first,
        second,
      );
    }
    movedCells[movedCount] = firstEnd;
    movedFarEnds[movedCount] = secondEnd;
    movedCells[movedCount + 1] = secondEnd;
    movedFarEnds[movedCount + 1] = firstEnd;
    movedCount += 2;
  }
  return false;
}

/** 1本につながった糸の両端をつなぐ境目と、輪を閉じてしまう真珠の通り方を除く。 */
const readLoop: Reading = function readLoop(state, threads, crosses) {
  const { board, farEnds, passages } = state;
  const { cellCount } = board.geometry;
  for (let cell = 0; cell < cellCount; cell += 1) {
    const farEnd = farEnds[cell]!;
    if (farEnd <= cell || countThreadsAt(board, state.threads, cell) !== 1) {
      continue;
    }
    const edge = findEdgeBetween(board, cell, farEnd);
    if (edge < 0 || isDecided(state, edge)) {
      continue;
    }
    if (
      completesLoop(board, state.threads, state.threadCount, edge, cell, farEnd)
    ) {
      state.closing = {
        threads: state.threads.slice(),
        crosses: state.crosses.slice(),
        edge,
      };
      addEdge(state.threads, edge);
      state.threadCount += 1;
      return "solved";
    }
    addEdge(crosses, edge);
  }

  for (const cell of board.pearlCells) {
    const before = passages[cell]!;
    if ((before & (before - 1)) === 0) {
      continue;
    }
    let left = before;
    for (let rest = before; rest !== 0; rest &= rest - 1) {
      const order = 31 - Math.clz32(rest & -rest);
      if (closesEarly(state, cell, board.cells[cell]!.passages[order]!)) {
        left ^= 1 << order;
      }
    }
    if (left === 0) {
      return "contradiction";
    }
    if (left !== before) {
      addPackedEdges(
        board,
        cell,
        findCommonEdges(board, cell, left),
        threads,
        crosses,
      );
    }
  }
  return "open";
};

/** 近くの真珠のどれかが通れなくなる通り方を除く。`spreads` では、除いた通り方を、次の真珠を見るときにも使う。 */
function readPairs(
  { board, passages }: ReadingState,
  spreads: boolean,
  threads: EdgeSet,
  crosses: EdgeSet,
): ReadingOutcome {
  const left = passages.slice();
  const seen = spreads ? left : passages;
  let moved = true;
  while (moved) {
    moved = false;
    for (const cell of board.pearlCells) {
      const before = left[cell]!;
      if ((before & (before - 1)) === 0) {
        continue;
      }
      let kept = before;
      for (const { partnerCell, compatible } of listPearlPairings(
        board,
        cell,
      )) {
        const partnerPassages = seen[partnerCell]!;
        for (let rest = kept; rest !== 0; rest &= rest - 1) {
          const order = 31 - Math.clz32(rest & -rest);
          if ((compatible[order]! & partnerPassages) === 0) {
            kept ^= 1 << order;
          }
        }
      }
      if (kept === 0) {
        return "contradiction";
      }
      if (kept !== before) {
        left[cell] = kept;
        moved = spreads;
      }
    }
  }
  for (const cell of board.pearlCells) {
    if (left[cell] !== passages[cell]) {
      addPackedEdges(
        board,
        cell,
        findCommonEdges(board, cell, left[cell]!),
        threads,
        crosses,
      );
    }
  }
  return "open";
}

/**
 * 面どうしが、輪の同じ側にあるか反対側にあるかのつながり。
 * 糸をまたぐと側が入れ替わり、×をまたぐと同じ側のまま。
 */
type FaceSides = {
  /** 面の根の番号を2倍し、根と反対の側なら1を足した値。 */
  find: (face: number) => number;
};

/** `usesWhitePearls` では、白い真珠の斜めに向かい合う2面が、縦に通っても横に通っても反対側になることも使う。 */
function connectFaceSides(
  { board, threads, crosses }: ReadingState,
  usesWhitePearls: boolean,
): FaceSides | null {
  const { faceCount, edgeFaces, cellFaces, edgeCount } = board.geometry;
  const parents = Int16Array.from({ length: faceCount }, (_, face) => face);
  const flips = new Uint8Array(faceCount);

  function find(face: number): number {
    let flipped = 0;
    let root = face;
    while (parents[root] !== root) {
      flipped ^= flips[root]!;
      root = parents[root]!;
    }
    return root * 2 + flipped;
  }

  function connect(one: number, other: number, opposite: number): boolean {
    const oneSide = find(one);
    const otherSide = find(other);
    const flipped = (oneSide ^ otherSide ^ opposite) & 1;
    if (oneSide >> 1 === otherSide >> 1) {
      return flipped === 0;
    }
    parents[oneSide >> 1] = otherSide >> 1;
    flips[oneSide >> 1] = flipped;
    return true;
  }

  for (let edge = 0; edge < edgeCount; edge += 1) {
    const threaded = hasEdge(threads, edge);
    if (
      (threaded || hasEdge(crosses, edge)) &&
      !connect(edgeFaces[edge * 2]!, edgeFaces[edge * 2 + 1]!, threaded ? 1 : 0)
    ) {
      return null;
    }
  }
  if (usesWhitePearls) {
    for (const cell of board.whitePearlCells) {
      const [topLeft, topRight, bottomRight, bottomLeft] = cellFaces.subarray(
        cell * 4,
        cell * 4 + 4,
      );
      if (
        !connect(topLeft!, bottomRight!, 1) ||
        !connect(topRight!, bottomLeft!, 1)
      ) {
        return null;
      }
    }
  }
  return { find };
}

/** 両側の面の側が分かる、まだ決まっていない境目を足す。`toSide` は、面の側を同じ根どうしで比べられる値にする。 */
function addEdgesBetweenSides(
  state: ReadingState,
  toSide: (face: number) => number | null,
  threads: EdgeSet,
  crosses: EdgeSet,
): void {
  const { edgeCount, edgeFaces } = state.board.geometry;
  for (let edge = 0; edge < edgeCount; edge += 1) {
    if (isDecided(state, edge)) {
      continue;
    }
    const oneSide = toSide(edgeFaces[edge * 2]!);
    const otherSide = toSide(edgeFaces[edge * 2 + 1]!);
    if (
      oneSide !== null &&
      otherSide !== null &&
      oneSide >> 1 === otherSide >> 1
    ) {
      addEdge(oneSide === otherSide ? crosses : threads, edge);
    }
  }
}

function readSides(
  state: ReadingState,
  usesWhitePearls: boolean,
  threads: EdgeSet,
  crosses: EdgeSet,
): ReadingOutcome {
  const sides = connectFaceSides(state, usesWhitePearls);
  if (sides === null) {
    return "contradiction";
  }
  addEdgesBetweenSides(state, sides.find, threads, crosses);
  return "open";
}

type FaceSide = 0 | 1;

/**
 * `side` と分かっている面の全部を、反対側と分かっている面を通らずにつなぐときに分かる面。
 * - `cutFaces`: そこを通らないとつながらない、側の分からない面。
 * - `reached`: 行き着ける面。
 */
function connectSameSide(
  links: readonly (readonly number[])[],
  sides: readonly (FaceSide | null)[],
  side: FaceSide,
): { cutFaces: number[]; reached: boolean[] } {
  const visitOrders = new Int32Array(sides.length);
  const lowest = new Int32Array(sides.length);
  const knownBelow = new Int32Array(sides.length);
  const cutFaces: number[] = [];
  const start = sides.indexOf(side);
  let visitCount = 1;
  visitOrders[start] = 1;
  lowest[start] = 1;
  knownBelow[start] = 1;
  const path = [{ face: start, from: -1, next: 0 }];
  for (let top = path.at(-1); top; top = path.at(-1)) {
    const { face, from } = top;
    const neighbor = links[face]![top.next];
    if (neighbor !== undefined) {
      top.next += 1;
      if (neighbor === from || sides[neighbor] === 1 - side) {
        continue;
      }
      if (visitOrders[neighbor] !== 0) {
        lowest[face] = Math.min(lowest[face]!, visitOrders[neighbor]!);
        continue;
      }
      visitCount += 1;
      visitOrders[neighbor] = visitCount;
      lowest[neighbor] = visitCount;
      knownBelow[neighbor] = sides[neighbor] === side ? 1 : 0;
      path.push({ face: neighbor, from: face, next: 0 });
      continue;
    }
    path.pop();
    if (from < 0) {
      continue;
    }
    lowest[from] = Math.min(lowest[from]!, lowest[face]!);
    knownBelow[from]! += knownBelow[face]!;
    if (
      lowest[face]! >= visitOrders[from]! &&
      knownBelow[face]! > 0 &&
      sides[from] === null
    ) {
      cutFaces.push(from);
    }
  }
  return { cutFaces, reached: Array.from(visitOrders, (order) => order > 0) };
}

/** 輪の内側どうし、外側どうしは、糸をまたがずにつながっている。糸と×をたどって側が分かる面から、1回だけ塗り足す。 */
const readRegions: Reading = function readRegions(state, threads, crosses) {
  const { faceCount, edgeCount, edgeFaces } = state.board.geometry;
  const connection = connectFaceSides(state, false);
  if (connection === null) {
    return "contradiction";
  }
  const { find } = connection;
  const outerSide = find(faceCount - 1);
  const sides = Array.from({ length: faceCount }, (_, face) => {
    const side = find(face);
    return side >> 1 === outerSide >> 1
      ? (((side ^ outerSide) & 1) as FaceSide)
      : null;
  });
  const links = Array.from({ length: faceCount }, (): number[] => []);
  for (let edge = 0; edge < edgeCount; edge += 1) {
    const one = edgeFaces[edge * 2]!;
    const other = edgeFaces[edge * 2 + 1]!;
    if (one !== other && !hasEdge(state.threads, edge)) {
      links[one]!.push(other);
      links[other]!.push(one);
    }
  }

  const paintedSides = new Map<number, FaceSide>();
  function paint(face: number, side: FaceSide): boolean {
    const painted = paintedSides.get(face) ?? side;
    paintedSides.set(face, side);
    return painted === side;
  }

  for (const side of [0, 1] as const) {
    if (!sides.includes(side)) {
      continue;
    }
    const { cutFaces, reached } = connectSameSide(links, sides, side);
    if (!cutFaces.every((face) => paint(face, side))) {
      return "contradiction";
    }
    for (let face = 0; face < faceCount; face += 1) {
      if (reached[face]) {
        continue;
      }
      if (
        sides[face] === side ||
        (sides[face] === null && !paint(face, side === 0 ? 1 : 0))
      ) {
        return "contradiction";
      }
    }
  }
  if (paintedSides.size === 0) {
    return "open";
  }

  const rootSides = new Map([[outerSide >> 1, outerSide & 1]]);
  for (const [face, side] of paintedSides) {
    const found = find(face);
    const rootSide = side ^ (found & 1);
    if ((rootSides.get(found >> 1) ?? rootSide) !== rootSide) {
      return "contradiction";
    }
    rootSides.set(found >> 1, rootSide);
  }
  addEdgesBetweenSides(
    state,
    function toSide(face) {
      const found = find(face);
      const rootSide = rootSides.get(found >> 1);
      return rootSide === undefined ? null : rootSide ^ (found & 1);
    },
    threads,
    crosses,
  );
  return "open";
};

/** 同じマスを2度通らずに行き来できるまとまりごとの、×の付いていない境目。 */
function listOpenBlocks(
  { geometry }: ReadingBoard,
  crosses: EdgeSet,
): EdgeSet[] {
  const { cellCount, cellEdges, neighborCells } = geometry;
  const visitOrders = new Int32Array(cellCount);
  const lowest = new Int32Array(cellCount);
  const blocks: EdgeSet[] = [];
  const pendingEdges: number[] = [];
  let visitCount = 0;

  function visit(cell: number): void {
    visitCount += 1;
    visitOrders[cell] = visitCount;
    lowest[cell] = visitCount;
  }

  function collectBlock(lastEdge: number): EdgeSet {
    const block = new Int32Array(EDGE_SET_LENGTH);
    let edge: number;
    do {
      edge = pendingEdges.pop()!;
      addEdge(block, edge);
    } while (edge !== lastEdge);
    return block;
  }

  for (let root = 0; root < cellCount; root += 1) {
    if (visitOrders[root] !== 0) {
      continue;
    }
    visit(root);
    const path = [{ cell: root, viaEdge: -1, next: 0 }];
    for (let top = path.at(-1); top; top = path.at(-1)) {
      const { cell, viaEdge } = top;
      if (top.next < 4) {
        const index = cell * 4 + top.next;
        top.next += 1;
        const edge = cellEdges[index]!;
        if (edge < 0 || edge === viaEdge || hasEdge(crosses, edge)) {
          continue;
        }
        const neighbor = neighborCells[index]!;
        if (visitOrders[neighbor] === 0) {
          pendingEdges.push(edge);
          visit(neighbor);
          path.push({ cell: neighbor, viaEdge: edge, next: 0 });
        } else if (visitOrders[neighbor]! < visitOrders[cell]!) {
          pendingEdges.push(edge);
          lowest[cell] = Math.min(lowest[cell]!, visitOrders[neighbor]!);
        }
        continue;
      }
      path.pop();
      const parent = path.at(-1)?.cell;
      if (parent === undefined) {
        continue;
      }
      lowest[parent] = Math.min(lowest[parent]!, lowest[cell]!);
      if (lowest[cell]! >= visitOrders[parent]!) {
        blocks.push(collectBlock(viaEdge));
      }
    }
  }
  return blocks;
}

/** `edge` と `otherEdge` を除いた、×の付いていない境目だけで `start` から行き着けるマス。 */
function floodWithout(
  { geometry }: ReadingBoard,
  crosses: EdgeSet,
  start: number,
  edge: number,
  otherEdge: number,
): Uint8Array {
  const { cellCount, cellEdges, neighborCells } = geometry;
  const reached = new Uint8Array(cellCount);
  reached[start] = 1;
  const pending = [start];
  for (let cell = pending.pop(); cell !== undefined; cell = pending.pop()) {
    for (let index = cell * 4; index < cell * 4 + 4; index += 1) {
      const next = cellEdges[index]!;
      const neighbor = neighborCells[index]!;
      if (
        next >= 0 &&
        next !== edge &&
        next !== otherEdge &&
        reached[neighbor] === 0 &&
        !hasEdge(crosses, next)
      ) {
        reached[neighbor] = 1;
        pending.push(neighbor);
      }
    }
  }
  return reached;
}

/** ×でつながった面のかたまりの間ごとの、×の付いていない境目。2本を切ると盤面が分かれうる組は、同じ間にある。 */
function listOpenEdgesBetweenFaces({
  board,
  crosses,
}: ReadingState): number[][] {
  const { faceCount, edgeCount, edgeFaces } = board.geometry;
  const parents = Int16Array.from({ length: faceCount }, (_, face) => face);

  function find(face: number): number {
    let root = face;
    while (parents[root] !== root) {
      root = parents[root]!;
    }
    return root;
  }

  for (const edge of listEdges(crosses)) {
    parents[find(edgeFaces[edge * 2]!)] = find(edgeFaces[edge * 2 + 1]!);
  }
  const edgesByFaces = new Map<number, number[]>();
  for (let edge = 0; edge < edgeCount; edge += 1) {
    if (hasEdge(crosses, edge)) {
      continue;
    }
    const one = find(edgeFaces[edge * 2]!);
    const other = find(edgeFaces[edge * 2 + 1]!);
    const key = Math.min(one, other) * faceCount + Math.max(one, other);
    const edges = edgesByFaces.get(key);
    if (edges) {
      edges.push(edge);
    } else {
      edgesByFaces.set(key, [edge]);
    }
  }
  return [...edgesByFaces.values()];
}

/** 入って出てこられない所は通らない。両側に真珠か糸があり、出口が2本しか無ければ両方通る。 */
const readPockets: Reading = function readPockets(state, threads, crosses) {
  const { board } = state;
  const { cellCount, cellEdges, edgeCells, edgeCount } = board.geometry;
  const requiredCells: number[] = [];
  for (let cell = 0; cell < cellCount; cell += 1) {
    if (
      board.pearls[cell] !== null ||
      countThreadsAt(board, state.threads, cell) > 0
    ) {
      requiredCells.push(cell);
    }
  }

  function touches(block: EdgeSet, cell: number): boolean {
    for (let index = cell * 4; index < cell * 4 + 4; index += 1) {
      const edge = cellEdges[index]!;
      if (edge >= 0 && hasEdge(block, edge)) {
        return true;
      }
    }
    return false;
  }

  const passableBlocks = listOpenBlocks(board, state.crosses).filter(
    (block) =>
      state.threads.every((word, index) => (word & ~block[index]!) === 0) &&
      requiredCells.every((cell) => touches(block, cell)),
  );
  if (passableBlocks.length === 0) {
    return "contradiction";
  }
  for (let edge = 0; edge < edgeCount; edge += 1) {
    if (
      !hasEdge(state.crosses, edge) &&
      !passableBlocks.some((block) => hasEdge(block, edge))
    ) {
      addEdge(crosses, edge);
    }
  }

  for (const edges of listOpenEdgesBetweenFaces(state)) {
    for (let one = 0; one < edges.length; one += 1) {
      for (let other = one + 1; other < edges.length; other += 1) {
        const edge = edges[one]!;
        const otherEdge = edges[other]!;
        if (hasEdge(state.threads, edge) && hasEdge(state.threads, otherEdge)) {
          continue;
        }
        const reached = floodWithout(
          board,
          state.crosses,
          edgeCells[edge * 2]!,
          edge,
          otherEdge,
        );
        const reachedCount = requiredCells.filter(
          (cell) => reached[cell] === 1,
        ).length;
        if (reachedCount > 0 && reachedCount < requiredCells.length) {
          addEdge(threads, edge);
          addEdge(threads, otherEdge);
        }
      }
    }
  }
  return "open";
};

/**
 * 盤の上で使う読み。どれも、真珠1つとそのすぐ前・すぐ次のマスを見る基本の読みに足して使う。
 * - `loop`: 輪を早く閉じない。
 * - `pair`: 近くの真珠どうしを見比べる。
 * - `chain`: 見比べて除いた通り方を、その先の真珠へ次々に伝える。
 * - `pocket`: 入って出てこられない所と、出口が2本しか無い所。
 * - `side`: 糸をまたぐと、輪の内と外が入れ替わる。
 * - `white-diagonal`: `side` に、白い真珠の斜めの2面が必ず反対側になることを足す。
 * - `region`: 輪の内側どうし、外側どうしのつながり。
 */
export const readings = {
  loop: readLoop,
  pair: (state, threads, crosses) => readPairs(state, false, threads, crosses),
  chain: (state, threads, crosses) => readPairs(state, true, threads, crosses),
  pocket: readPockets,
  side: (state, threads, crosses) => readSides(state, false, threads, crosses),
  "white-diagonal": (state, threads, crosses) =>
    readSides(state, true, threads, crosses),
  region: readRegions,
} as const satisfies Record<string, Reading>;

export type ReadingName = keyof typeof readings;
