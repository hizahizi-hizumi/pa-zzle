const figureGap =
  "calc(var(--water-sort-figure-bottle) * var(--water-sort-figure-gap-ratio, 0.24))";

/** ボトルの幅を保ったまま、最も近いコンテナの幅に収める。 */
export function getBottleRowGap(bottleCount: number): string {
  if (bottleCount <= 1) {
    return "0px";
  }
  return `max(0px, min(${figureGap}, calc((100cqw - var(--water-sort-figure-bottle) * ${bottleCount}) / ${bottleCount - 1})))`;
}

export function getBottleRowWidth(bottleCount: number): string {
  return `calc(var(--water-sort-figure-bottle) * ${bottleCount} + ${getBottleRowGap(bottleCount)} * ${Math.max(0, bottleCount - 1)})`;
}

export function getBottleRowWidthRatio(bottleCount: number): string {
  return `(${bottleCount} + var(--water-sort-figure-gap-ratio, 0.24) * ${Math.max(0, bottleCount - 1)})`;
}
