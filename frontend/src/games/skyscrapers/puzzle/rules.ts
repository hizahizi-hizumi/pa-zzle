import {
  getSkyscrapersClue,
  listSkyscrapersSightline,
  listSkyscrapersViewpoints,
  type SkyscrapersBoard,
  type SkyscrapersHeights,
  type SkyscrapersViewpoint,
} from "@/games/skyscrapers/puzzle/board";

export type SkyscrapersClueState = "open" | "matched" | "unmatched";

/** 空き地は視界を遮らない。 */
export function listVisibleSkyscrapers(
  size: number,
  heights: SkyscrapersHeights,
  viewpoint: SkyscrapersViewpoint,
): number[] {
  let tallest = 0;
  return listSkyscrapersSightline(size, viewpoint).filter(
    function risesAboveNearer(cellIndex) {
      const height = heights[cellIndex] ?? 0;
      if (height <= tallest) {
        return false;
      }
      tallest = height;
      return true;
    },
  );
}

function listLineDuplicates(
  heights: SkyscrapersHeights,
  cellIndices: readonly number[],
): number[] {
  return cellIndices.filter(function hasSameHeight(cellIndex) {
    const height = heights[cellIndex] ?? null;
    return (
      height !== null &&
      cellIndices.some(
        (other) => other !== cellIndex && heights[other] === height,
      )
    );
  });
}

export function listDuplicatedSkyscrapers(
  size: number,
  heights: SkyscrapersHeights,
): number[] {
  const duplicated = new Set(
    (["left", "top"] as const).flatMap((side) =>
      Array.from({ length: size }, (_, index) =>
        listLineDuplicates(
          heights,
          listSkyscrapersSightline(size, { side, index }),
        ),
      ).flat(),
    ),
  );
  return [...duplicated].sort((left, right) => left - right);
}

export function getSkyscrapersClueState(
  board: SkyscrapersBoard,
  heights: SkyscrapersHeights,
  viewpoint: SkyscrapersViewpoint,
): SkyscrapersClueState | null {
  const clue = getSkyscrapersClue(board, viewpoint);
  if (clue === null) {
    return null;
  }
  const sightline = listSkyscrapersSightline(board.size, viewpoint);
  if (sightline.some((cellIndex) => (heights[cellIndex] ?? null) === null)) {
    return "open";
  }
  const visibleCount = listVisibleSkyscrapers(
    board.size,
    heights,
    viewpoint,
  ).length;
  if (visibleCount !== clue) {
    return "unmatched";
  }
  return listLineDuplicates(heights, sightline).length === 0
    ? "matched"
    : "open";
}

export function isSkyscrapersSolved(
  board: SkyscrapersBoard,
  heights: SkyscrapersHeights,
): boolean {
  return (
    heights.every((height) => height !== null) &&
    listDuplicatedSkyscrapers(board.size, heights).length === 0 &&
    listSkyscrapersViewpoints(board.size).every(
      (viewpoint) =>
        getSkyscrapersClueState(board, heights, viewpoint) !== "unmatched",
    )
  );
}
