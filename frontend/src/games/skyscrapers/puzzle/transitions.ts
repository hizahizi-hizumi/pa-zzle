import {
  isSkyscrapersCellIndex,
  isSkyscrapersHeight,
  type SkyscrapersCity,
  type SkyscrapersLotHeight,
  type SkyscrapersMemo,
} from "@/games/skyscrapers/puzzle/board";

function acceptsHeight(
  size: number,
  cellIndex: number,
  height: number,
): boolean {
  return (
    isSkyscrapersCellIndex(size, cellIndex) && isSkyscrapersHeight(size, height)
  );
}

function withLotHeight(
  city: SkyscrapersCity,
  cellIndex: number,
  height: SkyscrapersLotHeight,
): SkyscrapersCity {
  return { ...city, heights: city.heights.with(cellIndex, height) };
}

function withMemo(
  city: SkyscrapersCity,
  cellIndex: number,
  memo: SkyscrapersMemo,
): SkyscrapersCity {
  return { ...city, memos: city.memos.with(cellIndex, memo) };
}

/** 建っているビルと同じ高さなら、そのビルを消す。メモは、ビルを消したときに戻るよう残す。 */
export function toggleSkyscraper(
  size: number,
  city: SkyscrapersCity,
  cellIndex: number,
  height: number,
): SkyscrapersCity {
  if (!acceptsHeight(size, cellIndex, height)) {
    return city;
  }
  return withLotHeight(
    city,
    cellIndex,
    city.heights[cellIndex] === height ? null : height,
  );
}

export function toggleSkyscrapersMemo(
  size: number,
  city: SkyscrapersCity,
  cellIndex: number,
  height: number,
): SkyscrapersCity {
  if (
    !acceptsHeight(size, cellIndex, height) ||
    city.heights[cellIndex] !== null
  ) {
    return city;
  }
  const memo = city.memos[cellIndex] ?? [];
  return withMemo(
    city,
    cellIndex,
    memo.includes(height)
      ? memo.filter((noted) => noted !== height)
      : [...memo, height].sort((left, right) => left - right),
  );
}

/** ビルがあればビルだけを消し、空き地ならメモを全部消す。 */
export function clearSkyscrapersLot(
  city: SkyscrapersCity,
  cellIndex: number,
): SkyscrapersCity {
  if ((city.heights[cellIndex] ?? null) !== null) {
    return withLotHeight(city, cellIndex, null);
  }
  return (city.memos[cellIndex] ?? []).length > 0
    ? withMemo(city, cellIndex, [])
    : city;
}
