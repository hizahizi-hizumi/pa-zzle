import type { City } from "@/games/skyscrapers/problem/generation/city";
import type { ClueNumbers } from "@/games/skyscrapers/problem/generation/reading-board";

/** 回転・裏返しの8通り。`transposed` で行と列を入れ替えてから、左右と上下を裏返す。 */
type Orientation = {
  transposed: boolean;
  mirrored: boolean;
  flipped: boolean;
};

export const orientations: readonly Orientation[] = [false, true].flatMap(
  (transposed) =>
    [false, true].flatMap((flipped) =>
      [false, true].map((mirrored) => ({ transposed, mirrored, flipped })),
    ),
);

function reverseIf<T>(values: readonly T[], reversed: boolean): readonly T[] {
  return reversed ? values.toReversed() : values;
}

function chunk(values: readonly number[], length: number): number[][] {
  return Array.from({ length: values.length / length }, (_, index) =>
    values.slice(index * length, (index + 1) * length),
  );
}

export function turnClues(
  clues: ClueNumbers,
  { transposed, mirrored, flipped }: Orientation,
): ClueNumbers {
  const pairs = chunk(clues, 2);
  const size = pairs.length / 2;
  const original = [pairs.slice(0, size), pairs.slice(size)] as const;
  const [rows, columns] = transposed
    ? [original[1], original[0]]
    : [original[0], original[1]];
  return [
    ...reverseIf(
      rows.map((pair) => reverseIf(pair, mirrored)),
      flipped,
    ),
    ...reverseIf(
      columns.map((pair) => reverseIf(pair, flipped)),
      mirrored,
    ),
  ].flat();
}

export function turnCity(
  city: City,
  { transposed, mirrored, flipped }: Orientation,
): City {
  const size = Math.sqrt(city.length);
  const rows = chunk(city, size);
  const turned = transposed
    ? rows.map((_, column) => rows.map((row) => row[column]!))
    : rows;
  return reverseIf(
    turned.map((row) => reverseIf(row, mirrored)),
    flipped,
  ).flat();
}

function getSmallestKey(turned: readonly (readonly number[])[]): string {
  return turned
    .map((values) => values.join(""))
    .reduce((smallest, key) => (key < smallest ? key : smallest));
}

/** 回転・裏返しで重なる街は同じキーになる。 */
export function getCityKey(city: City): string {
  return getSmallestKey(
    orientations.map((orientation) => turnCity(city, orientation)),
  );
}

/** 回転・裏返しで重なる問題は同じキーになる。 */
export function getCluesKey(clues: ClueNumbers): string {
  return getSmallestKey(
    orientations.map((orientation) => turnClues(clues, orientation)),
  );
}

/** 向きをいちばん似るようにそろえたときの、外の数字の違う所の数。数字の無い所も1つの値とみなす。 */
export function measureClueDifference(
  left: ClueNumbers,
  right: ClueNumbers,
): number {
  return Math.min(
    ...orientations.map(
      (orientation) =>
        turnClues(right, orientation).filter(
          (clue, place) => clue !== left[place],
        ).length,
    ),
  );
}
