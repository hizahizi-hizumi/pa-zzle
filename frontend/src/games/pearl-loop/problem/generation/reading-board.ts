import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import {
  countPearlLoopCells,
  countPearlLoopEdges,
  findPearlLoopEdgeToward,
  getPearlLoopEdgeCells,
  getPearlLoopNeighborCell,
  type PearlLoopGrid,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";

const DIRECTION_COUNT = pearlLoopDirections.length;

/**
 * 盤面の広さだけで決まる形。`-1` は盤の外。
 * 面は、4つのマスの中心で囲まれた四角。行優先の番号で、盤の外は最後の番号の1つの面とみなす。
 */
type ReadingGeometry = PearlLoopGrid & {
  cellCount: number;
  edgeCount: number;
  faceCount: number;
  /** マスごとに上・右・下・左の4つ。 */
  cellEdges: Int16Array;
  neighborCells: Int16Array;
  /** 境目ごとに2つ。小さい番号のマスから。 */
  edgeCells: Int16Array;
  /** 境目に引いた糸の両側の面。境目ごとに2つ。 */
  edgeFaces: Int16Array;
  /** マスを囲む左上・右上・右下・左下の4つ。 */
  cellFaces: Int16Array;
  cellReadings: Map<string, CellReading>;
  /** キーは、2つの真珠のマスと色。 */
  pearlPairings: Map<number, PearlPairing | null>;
};

/**
 * マス1つの読みの表。真珠では、すぐ前とすぐ次のマスの通り方まで含む。
 * 境目は、関わる境目（多くて16本）の中の桁で表し、通り方は、糸を下の16桁、×を上の16桁に持つ。
 */
type CellReading = {
  edges: readonly number[];
  passages: Int32Array;
  /** その桁の境目に糸を引いた（×を付けた）ときに残る通り方。 */
  passagesWithThread: Int32Array;
  passagesWithCross: Int32Array;
};

/** `cell` の真珠の通り方ごとに、同時に成り立つ `partnerCell` の真珠の通り方。 */
type PearlPairing = { partnerCell: number; compatible: Int32Array };

/** 読むモデルが使う盤面。`near` で始まる表は、境目ごとに、その境目が関わるマスを並べる。 */
export type ReadingBoard = {
  geometry: ReadingGeometry;
  pearls: PearlLoopBoard["pearls"];
  pearlCells: readonly number[];
  whitePearlCells: readonly number[];
  cells: readonly CellReading[];
  nearStarts: Int32Array;
  nearCells: Int16Array;
  nearBits: Int32Array;
  nearPassagesWithThread: Int32Array;
  nearPassagesWithCross: Int32Array;
  /** 真珠のマスごとの `listPearlPairings` の値。見比べを使うまで求めない。 */
  pairingsByCell: Map<number, readonly PearlPairing[]>;
};

function createFaceFinder({ columns, rows }: PearlLoopGrid) {
  const outerFace = (columns - 1) * (rows - 1);
  return function findFace(row: number, column: number): number {
    const inside =
      row >= 0 && row < rows - 1 && column >= 0 && column < columns - 1;
    return inside ? row * (columns - 1) + column : outerFace;
  };
}

function createGeometry(grid: PearlLoopGrid): ReadingGeometry {
  const { columns, rows } = grid;
  const cellCount = countPearlLoopCells(grid);
  const edgeCount = countPearlLoopEdges(grid);
  const findFace = createFaceFinder(grid);
  const cells = Array.from({ length: cellCount }, (_, cell) => cell);
  const edges = Array.from({ length: edgeCount }, (_, edge) => edge);
  return {
    columns,
    rows,
    cellCount,
    edgeCount,
    faceCount: (columns - 1) * (rows - 1) + 1,
    cellEdges: Int16Array.from(
      cells.flatMap((cell) =>
        pearlLoopDirections.map(
          (direction) => findPearlLoopEdgeToward(grid, cell, direction) ?? -1,
        ),
      ),
    ),
    neighborCells: Int16Array.from(
      cells.flatMap((cell) =>
        pearlLoopDirections.map(
          (direction) => getPearlLoopNeighborCell(grid, cell, direction) ?? -1,
        ),
      ),
    ),
    edgeCells: Int16Array.from(
      edges.flatMap((edge) => getPearlLoopEdgeCells(grid, edge)),
    ),
    edgeFaces: Int16Array.from(
      edges.flatMap(function listFaces(edge) {
        const [first, second] = getPearlLoopEdgeCells(grid, edge);
        const row = Math.floor(first / columns);
        const column = first % columns;
        return second === first + 1
          ? [findFace(row - 1, column), findFace(row, column)]
          : [findFace(row, column - 1), findFace(row, column)];
      }),
    ),
    cellFaces: Int16Array.from(
      cells.flatMap(function listFaces(cell) {
        const row = Math.floor(cell / columns);
        const column = cell % columns;
        return [
          findFace(row - 1, column - 1),
          findFace(row - 1, column),
          findFace(row, column),
          findFace(row, column - 1),
        ];
      }),
    ),
    cellReadings: new Map(),
    pearlPairings: new Map(),
  };
}

const geometries = new Map<string, ReadingGeometry>();

export function getReadingGeometry({
  columns,
  rows,
}: PearlLoopGrid): ReadingGeometry {
  const key = `${columns}x${rows}`;
  const known = geometries.get(key);
  if (known) {
    return known;
  }
  const geometry = createGeometry({ columns, rows });
  geometries.set(key, geometry);
  return geometry;
}

type Passage = {
  straight: boolean;
  threads: readonly number[];
  crosses: readonly number[];
};

/** マスを糸が2本で通る通り方。`through` の向きを渡すと、その向きを通るものだけ。 */
function listCellPassages(
  { cellEdges }: ReadingGeometry,
  cell: number,
  through?: number,
): Passage[] {
  const passages: Passage[] = [];
  const edges = cellEdges.subarray(
    cell * DIRECTION_COUNT,
    (cell + 1) * DIRECTION_COUNT,
  );
  for (let first = 0; first < DIRECTION_COUNT; first += 1) {
    for (let second = first + 1; second < DIRECTION_COUNT; second += 1) {
      const threads = [edges[first]!, edges[second]!];
      const passesThrough =
        through === undefined || first === through || second === through;
      if (passesThrough && threads.every((edge) => edge >= 0)) {
        passages.push({
          straight: second - first === 2,
          threads,
          crosses: [...edges].filter(
            (edge) => edge >= 0 && !threads.includes(edge),
          ),
        });
      }
    }
  }
  return passages;
}

/** 真珠と、すぐ前とすぐ次のマスの通り方を合わせた、色の決まりに合う通り方。 */
function listPearlPassages(
  geometry: ReadingGeometry,
  cell: number,
  pearl: PearlLoopPearl,
): Passage[] {
  const { cellEdges, neighborCells } = geometry;
  return listCellPassages(geometry, cell)
    .filter(({ straight }) => straight === (pearl === "white"))
    .flatMap(function extendToNeighbors(own) {
      const [before = [], after = []] = own.threads.map((edge) => {
        const direction = cellEdges
          .subarray(cell * DIRECTION_COUNT, (cell + 1) * DIRECTION_COUNT)
          .indexOf(edge);
        return listCellPassages(
          geometry,
          neighborCells[cell * DIRECTION_COUNT + direction]!,
          (direction + 2) % DIRECTION_COUNT,
        );
      });
      return before.flatMap((one) =>
        after.map((other) => ({
          straight: one.straight && other.straight,
          threads: [...own.threads, ...one.threads, ...other.threads],
          crosses: [...own.crosses, ...one.crosses, ...other.crosses],
        })),
      );
    })
    .filter(
      ({ straight, threads, crosses }) =>
        straight === (pearl === "black") &&
        !threads.some((edge) => crosses.includes(edge)),
    );
}

function createCellReading(
  geometry: ReadingGeometry,
  cell: number,
  pearl: PearlLoopPearl | null,
): CellReading {
  const ownEdges = [
    ...geometry.cellEdges.subarray(
      cell * DIRECTION_COUNT,
      (cell + 1) * DIRECTION_COUNT,
    ),
  ].filter((edge) => edge >= 0);
  const passages =
    pearl === null
      ? [
          { threads: [], crosses: ownEdges },
          ...listCellPassages(geometry, cell),
        ]
      : listPearlPassages(geometry, cell, pearl);
  const edges = [
    ...new Set([
      ...ownEdges,
      ...passages.flatMap(({ threads, crosses }) => [...threads, ...crosses]),
    ]),
  ].sort((left, right) => left - right);

  function toBits(members: readonly number[]): number {
    return members.reduce((bits, edge) => bits | (1 << edges.indexOf(edge)), 0);
  }

  function listPassagesWithout(
    pick: (passage: (typeof passages)[number]) => readonly number[],
  ): Int32Array {
    return Int32Array.from(edges, (edge) =>
      passages.reduce(
        (kept, passage, order) =>
          pick(passage).includes(edge) ? kept : kept | (1 << order),
        0,
      ),
    );
  }

  return {
    edges,
    passages: Int32Array.from(
      passages,
      ({ threads, crosses }) => toBits(threads) | (toBits(crosses) << 16),
    ),
    passagesWithThread: listPassagesWithout(({ crosses }) => crosses),
    passagesWithCross: listPassagesWithout(({ threads }) => threads),
  };
}

function getCellReading(
  geometry: ReadingGeometry,
  cell: number,
  pearl: PearlLoopPearl | null,
): CellReading {
  const key = `${cell}${pearl ?? ""}`;
  const known = geometry.cellReadings.get(key);
  if (known) {
    return known;
  }
  const reading = createCellReading(geometry, cell, pearl);
  geometry.cellReadings.set(key, reading);
  return reading;
}

export function createReadingBoard(board: PearlLoopBoard): ReadingBoard {
  const geometry = getReadingGeometry(board);
  const { pearls } = board;
  const cells = pearls.map((pearl, cell) =>
    getCellReading(geometry, cell, pearl),
  );
  const pearlCells = [...pearls.keys()].filter((cell) => pearls[cell] !== null);

  const nearStarts = new Int32Array(geometry.edgeCount + 1);
  for (const { edges } of cells) {
    for (const edge of edges) {
      nearStarts[edge + 1]! += 1;
    }
  }
  for (let edge = 0; edge < geometry.edgeCount; edge += 1) {
    nearStarts[edge + 1]! += nearStarts[edge]!;
  }
  const nearCount = nearStarts[geometry.edgeCount]!;
  const nearCells = new Int16Array(nearCount);
  const nearBits = new Int32Array(nearCount);
  const nearPassagesWithThread = new Int32Array(nearCount);
  const nearPassagesWithCross = new Int32Array(nearCount);
  const cursors = nearStarts.slice();
  cells.forEach(function indexEdges(reading, cell) {
    reading.edges.forEach(function indexEdge(edge, bit) {
      const position = cursors[edge]!;
      cursors[edge] = position + 1;
      nearCells[position] = cell;
      nearBits[position] = 1 << bit;
      nearPassagesWithThread[position] = reading.passagesWithThread[bit]!;
      nearPassagesWithCross[position] = reading.passagesWithCross[bit]!;
    });
  });

  return {
    geometry,
    pearls,
    pearlCells,
    whitePearlCells: pearlCells.filter((cell) => pearls[cell] === "white"),
    cells,
    nearStarts,
    nearCells,
    nearBits,
    nearPassagesWithThread,
    nearPassagesWithCross,
    pairingsByCell: new Map(),
  };
}

function createPairing(
  one: CellReading,
  other: CellReading,
  partnerCell: number,
): PearlPairing | null {
  const sharedBits = one.edges.flatMap((edge, bit) => {
    const otherBit = other.edges.indexOf(edge);
    return otherBit < 0 ? [] : [[bit, otherBit] as const];
  });
  if (sharedBits.length === 0) {
    return null;
  }

  function isCompatible(passage: number, otherPassage: number): boolean {
    return sharedBits.every(([bit, otherBit]) => {
      const threaded = (passage >>> bit) & 1;
      const crossed = (passage >>> (bit + 16)) & 1;
      const otherThreaded = (otherPassage >>> otherBit) & 1;
      const otherCrossed = (otherPassage >>> (otherBit + 16)) & 1;
      return !((threaded & otherCrossed) | (crossed & otherThreaded));
    });
  }

  return {
    partnerCell,
    compatible: one.passages.map((passage) =>
      other.passages.reduce(
        (bits, otherPassage, order) =>
          isCompatible(passage, otherPassage) ? bits | (1 << order) : bits,
        0,
      ),
    ),
  };
}

const pearlOrders = { white: 0, black: 1 } as const satisfies Record<
  PearlLoopPearl,
  number
>;

function findPairings(
  { geometry, pearls, pearlCells, cells }: ReadingBoard,
  cell: number,
): PearlPairing[] {
  const { pearlPairings, cellCount } = geometry;
  const ownKey = cell * 2 + pearlOrders[pearls[cell]!];
  return pearlCells.flatMap(function pairWith(partnerCell) {
    if (partnerCell === cell) {
      return [];
    }
    const key =
      ownKey * cellCount * 2 +
      partnerCell * 2 +
      pearlOrders[pearls[partnerCell]!];
    let pairing = pearlPairings.get(key);
    if (pairing === undefined) {
      pairing = createPairing(cells[cell]!, cells[partnerCell]!, partnerCell);
      pearlPairings.set(key, pairing);
    }
    return pairing === null ? [] : [pairing];
  });
}

/** 関わる境目が重なる、近くの真珠の全部。 */
export function listPearlPairings(
  board: ReadingBoard,
  cell: number,
): readonly PearlPairing[] {
  const known = board.pairingsByCell.get(cell);
  if (known) {
    return known;
  }
  const pairings = findPairings(board, cell);
  board.pairingsByCell.set(cell, pairings);
  return pairings;
}
