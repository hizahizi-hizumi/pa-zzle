export const skyscrapersSides = ["left", "right", "top", "bottom"] as const;

export type SkyscrapersSide = (typeof skyscrapersSides)[number];

/** `index` は、左右からなら行、上下からなら列の番号。 */
export type SkyscrapersViewpoint = { side: SkyscrapersSide; index: number };

export type SkyscrapersClue = number | null;

export type SkyscrapersBoard = {
  size: number;
  clues: Readonly<Record<SkyscrapersSide, readonly SkyscrapersClue[]>>;
};

/** `null` は空き地。 */
export type SkyscrapersLotHeight = number | null;

/** 行優先で並べる。 */
export type SkyscrapersHeights = readonly SkyscrapersLotHeight[];

export type SkyscrapersMemo = readonly number[];

export type SkyscrapersCity = {
  heights: SkyscrapersHeights;
  memos: readonly SkyscrapersMemo[];
};

export type SkyscrapersCellPosition = { row: number; column: number };

const minimumBoardSize = 2;

export function isSkyscrapersHeight(size: number, height: number): boolean {
  return Number.isInteger(height) && height >= 1 && height <= size;
}

export function assertSkyscrapersBoard({
  size,
  clues,
}: SkyscrapersBoard): void {
  if (!Number.isInteger(size) || size < minimumBoardSize) {
    throw new RangeError(
      "Skyscrapers board size must be an integer of 2 or more",
    );
  }
  for (const side of skyscrapersSides) {
    if (clues[side].length !== size) {
      throw new RangeError("Skyscrapers clues must match the board size");
    }
    const inRange = clues[side].every(
      (clue) => clue === null || isSkyscrapersHeight(size, clue),
    );
    if (!inRange) {
      throw new RangeError(`Skyscrapers clues must be from 1 to ${size}`);
    }
  }
}

const noClueNotation = "0";

function parseClue(notation: string): SkyscrapersClue {
  if (!/^[0-9]$/.test(notation)) {
    throw new RangeError(`Unknown skyscrapers clue notation: ${notation}`);
  }
  return notation === noClueNotation ? null : Number(notation);
}

/**
 * 外の数字を1文字ずつ並べた記法。行ごとに左・右、続けて列ごとに上・下の順で、`0` は数字の無い所。
 */
export function parseSkyscrapersBoard(notation: string): SkyscrapersBoard {
  const size = notation.length / skyscrapersSides.length;
  const values = Array.from(notation, parseClue);
  const rowValues = values.slice(0, size * 2);
  const columnValues = values.slice(size * 2);
  const board: SkyscrapersBoard = {
    size,
    clues: {
      left: rowValues.filter((_, order) => order % 2 === 0),
      right: rowValues.filter((_, order) => order % 2 === 1),
      top: columnValues.filter((_, order) => order % 2 === 0),
      bottom: columnValues.filter((_, order) => order % 2 === 1),
    },
  };
  assertSkyscrapersBoard(board);
  return board;
}

export function createEmptySkyscrapersCity(size: number): SkyscrapersCity {
  return {
    heights: Array.from({ length: size * size }, () => null),
    memos: Array.from({ length: size * size }, () => []),
  };
}

export function isSkyscrapersCityEmpty({
  heights,
  memos,
}: SkyscrapersCity): boolean {
  return (
    heights.every((height) => height === null) &&
    memos.every((memo) => memo.length === 0)
  );
}

export function getSkyscrapersCellPosition(
  size: number,
  cellIndex: number,
): SkyscrapersCellPosition {
  return { row: Math.floor(cellIndex / size), column: cellIndex % size };
}

export function isSkyscrapersCellIndex(
  size: number,
  cellIndex: number,
): boolean {
  return (
    Number.isInteger(cellIndex) && cellIndex >= 0 && cellIndex < size * size
  );
}

export function listSkyscrapersViewpoints(
  size: number,
): SkyscrapersViewpoint[] {
  return skyscrapersSides.flatMap((side) =>
    Array.from({ length: size }, (_, index) => ({ side, index })),
  );
}

export function isSameSkyscrapersViewpoint(
  left: SkyscrapersViewpoint | null,
  right: SkyscrapersViewpoint | null,
): boolean {
  return left?.side === right?.side && left?.index === right?.index;
}

export function getSkyscrapersViewpointKey({
  side,
  index,
}: SkyscrapersViewpoint): string {
  return `${side}:${index}`;
}

export function getSkyscrapersClue(
  { clues }: SkyscrapersBoard,
  { side, index }: SkyscrapersViewpoint,
): SkyscrapersClue {
  return clues[side][index] ?? null;
}

function getSightlineCellIndex(
  size: number,
  { side, index }: SkyscrapersViewpoint,
  distance: number,
): number {
  switch (side) {
    case "left":
      return index * size + distance;
    case "right":
      return index * size + (size - 1 - distance);
    case "top":
      return distance * size + index;
    case "bottom":
      return (size - 1 - distance) * size + index;
  }
}

/** 手前から奥の順に返す。 */
export function listSkyscrapersSightline(
  size: number,
  viewpoint: SkyscrapersViewpoint,
): number[] {
  return Array.from({ length: size }, (_, distance) =>
    getSightlineCellIndex(size, viewpoint, distance),
  );
}
