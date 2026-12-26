import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
} from "@/games/tents/problem/generation/cell-set";
import {
  canPairTents,
  findTentsPairing,
} from "@/games/tents/problem/generation/pairing";
import {
  countRemainingTents,
  getCellsAt,
  getUndecidedCells,
  type TentsBand,
  type TentsReadingBoard,
  type TentsReadingState,
} from "@/games/tents/problem/generation/reading-board";

/**
 * 続く行・列（帯）を読んで決まったマス。
 * `matchedTentCounts` は、何かが決まった帯ごとの、数字と合わせたテントの数。
 */
export type TentsBandReading = TentsReadingState & {
  matchedTentCounts: readonly number[];
};

function getBands(
  board: TentsReadingBoard,
  width: number,
): readonly TentsBand[] {
  return board.bandsByWidth[width - 1] ?? [];
}

/**
 * 幅2までの帯に、くっつかずに張れる最大の数。`columns` は、張れるマスのある、帯に沿った番号のビット。
 * 番号の差が1以下のマスどうしは必ずくっつき、差が2以上なら決してくっつかないので、端から2つずつ取った数になる。
 */
function countRoom(columns: number): number {
  let count = 0;
  let rest = columns;
  while (rest !== 0) {
    const lowest = rest & -rest;
    count += 1;
    rest &= ~(lowest | (lowest << 1));
  }
  return count;
}

function getPositionAlong(
  size: number,
  { along }: TentsBand,
  cellIndex: number,
): number {
  return along === "row" ? cellIndex % size : Math.floor(cellIndex / size);
}

/** 1本か2本の帯の、くっつかずに張れる数の余裕。除くと足りなくなるマスはテント、張ると足りなくなるマスは張らない印。 */
export function readBandRoom(
  board: TentsReadingBoard,
  state: TentsReadingState,
  width: 1 | 2,
): TentsBandReading | null {
  const cellCount = board.cells.length;
  const undecided = getUndecidedCells(board, state);
  const matchedTentCounts: number[] = [];
  let tents = emptyCellSet;
  let grass = emptyCellSet;

  for (const band of getBands(board, width)) {
    const open = band.cells & undecided;
    const remaining = countRemainingTents(band, state.tents);
    if (remaining <= 0 || open === 0n) {
      continue;
    }
    const openIndices = listCells(open);
    const columnBits = openIndices.map(
      (cellIndex) => 1 << getPositionAlong(board.size, band, cellIndex),
    );

    function countRoomWithout(isRemoved: (cellIndex: number) => boolean) {
      let columns = 0;
      openIndices.forEach((cellIndex, position) => {
        if (!isRemoved(cellIndex)) {
          columns |= columnBits[position] ?? 0;
        }
      });
      return countRoom(columns);
    }

    const room = countRoomWithout(() => false);
    if (room < remaining) {
      return null;
    }
    let reachedCells = open;
    let bandTents = emptyCellSet;
    let bandGrass = emptyCellSet;
    for (const cellIndex of openIndices) {
      reachedCells |= getCellsAt(board.surroundingCells, cellIndex);
      if (
        room === remaining &&
        countRoomWithout((other) => other === cellIndex) < remaining
      ) {
        bandTents |= getCellsAt(board.cells, cellIndex);
      }
    }
    for (const cellIndex of listCells(reachedCells & undecided)) {
      const cell = getCellsAt(board.cells, cellIndex);
      const roomBeside = countRoomWithout(
        (other) => board.touches[cellIndex * cellCount + other] === 1,
      );
      if (roomBeside < remaining - ((band.cells & cell) === 0n ? 0 : 1)) {
        bandGrass |= cell;
      }
    }
    if ((bandTents | bandGrass) !== 0n) {
      matchedTentCounts.push(remaining);
      tents |= bandTents;
      grass |= bandGrass;
    }
  }
  return (tents & grass) === 0n ? { tents, grass, matchedTentCounts } : null;
}

/**
 * 帯の残りの数を、必ずそこに張る木と、そこに届く木の本数と比べる。組の決まったテントと木は除いて数える。
 * - 必ず張る木が残りの数と同じなら、帯の中で、その木のどれにも接しないマスは張らない印。
 * - 届く木が残りの数と同じなら、帯の外で、届く木とすんだ木にしか接しないマスは張らない印。
 */
export function readBandTrees(
  board: TentsReadingBoard,
  state: TentsReadingState,
  width: number,
): TentsBandReading | null {
  const pairing = findTentsPairing(board, state);
  if (!pairing) {
    return null;
  }
  const undecided = getUndecidedCells(board, state);
  const openTrees = board.treeIndices.flatMap((tree) => {
    if ((getCellsAt(board.cells, tree) & pairing.settledTrees) !== 0n) {
      return [];
    }
    const adjacent = getCellsAt(board.adjacentCells, tree);
    return [
      { adjacent, spots: adjacent & ~state.grass & ~pairing.pairedTents },
    ];
  });
  const matchedTentCounts: number[] = [];
  let grass = emptyCellSet;

  for (const { cells, tentCount } of getBands(board, width)) {
    const remaining = tentCount - countCells(cells & pairing.pairedTents);
    let confinedTreeCount = 0;
    let confinedTreeCells = emptyCellSet;
    let reachingTreeCount = 0;
    let reachingTreeSpots = emptyCellSet;
    let outsideTreeCells = emptyCellSet;
    for (const { adjacent, spots } of openTrees) {
      if ((spots & cells) === 0n) {
        outsideTreeCells |= adjacent;
        continue;
      }
      reachingTreeCount += 1;
      reachingTreeSpots |= spots;
      if ((spots & ~cells) === 0n) {
        confinedTreeCount += 1;
        confinedTreeCells |= adjacent;
      }
    }
    if (confinedTreeCount > remaining || reachingTreeCount < remaining) {
      return null;
    }
    let bandGrass = emptyCellSet;
    if (confinedTreeCount === remaining) {
      bandGrass |= cells & undecided & ~confinedTreeCells;
    }
    if (reachingTreeCount === remaining) {
      bandGrass |= reachingTreeSpots & undecided & ~cells & ~outsideTreeCells;
    }
    if (bandGrass !== 0n) {
      matchedTentCounts.push(remaining);
      grass |= bandGrass;
    }
  }
  return { tents: emptyCellSet, grass, matchedTentCounts };
}

/** 帯の残りのテントを、くっつかず、1本ずつの数字も守って置く方法をすべて挙げる。 */
function listBandArrangements(
  board: TentsReadingBoard,
  { tents }: TentsReadingState,
  undecided: CellSet,
  band: TentsBand,
): CellSet[] {
  const lines = band.lineIndices.map((line) => ({
    cells: getCellsAt(board.lines, line),
    remaining:
      (board.lineTentCounts[line] ?? 0) -
      countCells(getCellsAt(board.lines, line) & tents),
  }));
  const spots = listCells(band.cells & undecided).map((cellIndex) => ({
    cell: getCellsAt(board.cells, cellIndex),
    surrounding: getCellsAt(board.surroundingCells, cellIndex),
    lineOrder: lines.findIndex(
      ({ cells }) => (cells & getCellsAt(board.cells, cellIndex)) !== 0n,
    ),
  }));
  const remainingByLine = lines.map(({ remaining }) => remaining);
  const arrangements: CellSet[] = [];

  function place(position: number, placed: CellSet, blocked: CellSet): void {
    const remaining = remainingByLine.reduce((sum, count) => sum + count, 0);
    if (remaining === 0) {
      arrangements.push(placed);
      return;
    }
    const spot = spots[position];
    if (!spot || spots.length - position < remaining) {
      return;
    }
    const lineRemaining = remainingByLine[spot.lineOrder] ?? 0;
    if ((blocked & spot.cell) === 0n && lineRemaining > 0) {
      remainingByLine[spot.lineOrder] = lineRemaining - 1;
      place(position + 1, placed | spot.cell, blocked | spot.surrounding);
      remainingByLine[spot.lineOrder] = lineRemaining;
    }
    place(position + 1, placed, blocked);
  }

  place(0, emptyCellSet, emptyCellSet);
  return arrangements;
}

/**
 * 1本か2本の帯の置き方をすべて調べ、どれでも同じになるマスを決める。
 * `usesPairing` なら、帯の中のテントをまだの木と1つずつ組にでき、帯の中にしか張れない木が全部組になれる置き方だけを残す。
 */
export function readBandArrangements(
  board: TentsReadingBoard,
  state: TentsReadingState,
  width: 1 | 2,
  usesPairing: boolean,
): TentsBandReading | null {
  const pairing = usesPairing ? findTentsPairing(board, state) : undefined;
  if (pairing === null) {
    return null;
  }
  const undecided = getUndecidedCells(board, state);
  const matchedTentCounts: number[] = [];
  let tents = emptyCellSet;
  let grass = emptyCellSet;

  for (const band of getBands(board, width)) {
    const remaining = countRemainingTents(band, state.tents);
    if ((band.cells & undecided) === 0n || remaining === 0) {
      continue;
    }
    let arrangements = listBandArrangements(board, state, undecided, band);
    if (pairing) {
      const { settledTrees, pairedTents } = pairing;
      const openTrees = board.trees & ~settledTrees;
      const looseTents = band.cells & state.tents & ~pairedTents;
      const confinedTrees = listCells(openTrees)
        .filter(
          (tree) =>
            (getCellsAt(board.adjacentCells, tree) &
              ~state.grass &
              ~pairedTents &
              ~band.cells) ===
            0n,
        )
        .reduce(
          (trees, tree) => trees | getCellsAt(board.cells, tree),
          emptyCellSet,
        );
      arrangements = arrangements.filter((arrangement) =>
        canPairTents(board, arrangement | looseTents, confinedTrees, openTrees),
      );
    }
    if (arrangements.length === 0) {
      return null;
    }
    let alwaysTents = board.allCells;
    let sometimesTents = emptyCellSet;
    let alwaysTouched = board.allCells;
    for (const arrangement of arrangements) {
      alwaysTents &= arrangement;
      sometimesTents |= arrangement;
      alwaysTouched &= listCells(arrangement).reduce(
        (cells, tent) => cells | getCellsAt(board.surroundingCells, tent),
        emptyCellSet,
      );
    }
    const bandTents = alwaysTents & undecided;
    const bandGrass =
      ((band.cells & ~sometimesTents) | alwaysTouched) & undecided;
    if ((bandTents | bandGrass) !== 0n) {
      matchedTentCounts.push(remaining);
      tents |= bandTents;
      grass |= bandGrass;
    }
  }
  return { tents, grass: grass & ~tents, matchedTentCounts };
}
