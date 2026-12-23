import {
  type LineConnectReadingGrid,
  listReadingGridNeighbors,
} from "@/games/line-connect/problem/generation/reading-grid";
import type { LineConnectPair } from "@/games/line-connect/puzzle/board";
import {
  type ProblemRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

/** 全部のマスを埋める線の並び。それぞれの線は、端から端までのマスの並び。 */
export type LineConnectLayout = readonly (readonly number[])[];

/** 丸が隣どうしに並んで1手でつながる2マスの線を作らない。 */
const MINIMUM_LINE_CELL_COUNT = 3;

const BACKBITE_SWEEP_COUNT = 30;

export function toLayoutPairs(layout: LineConnectLayout): LineConnectPair[] {
  return layout.map((line) => [line[0]!, line[line.length - 1]!] as const);
}

/** 行を折り返す路から、端のつなぎ替えをくり返して、全部のマスを1度ずつ通る路を作る。 */
function createFullPath(
  grid: LineConnectReadingGrid,
  random: ProblemRandom,
): number[] {
  const { width, height, cellCount } = grid;
  let path = Array.from({ length: height }, (_, row) => {
    const cells = Array.from(
      { length: width },
      (_, column) => row * width + column,
    );
    return row % 2 === 0 ? cells : cells.reverse();
  }).flat();
  const stepCount = Math.floor((cellCount * BACKBITE_SWEEP_COUNT) / 4);
  for (let step = 0; step < stepCount; step += 1) {
    if (random() < 0.5) {
      path.reverse();
    }
    const joinable = listReadingGridNeighbors(grid, path[0]!)
      .map((neighbor) => path.indexOf(neighbor))
      .filter((index) => index > 1);
    if (joinable.length > 0) {
      const joint = pickProblemValue(joinable, random);
      path = [...path.slice(0, joint).reverse(), ...path.slice(joint)];
    }
  }
  return path;
}

/** 全部のマスを通る路を、短すぎる線のできない所で切り分ける。 */
export function createLineLayout(
  grid: LineConnectReadingGrid,
  lineCount: number,
  random: ProblemRandom,
): LineConnectLayout {
  const path = createFullPath(grid, random);
  const cutPositions = Array.from(
    { length: grid.cellCount - 1 },
    (_, index) => index + 1,
  );
  while (true) {
    const cuts = shuffleProblemValues(cutPositions, random)
      .slice(0, lineCount - 1)
      .sort((left, right) => left - right);
    const starts = [0, ...cuts];
    const lines = starts.map((start, index) =>
      path.slice(start, starts[index + 1] ?? path.length),
    );
    if (lines.every((line) => line.length >= MINIMUM_LINE_CELL_COUNT)) {
      return lines;
    }
  }
}

/** 線の端を1か所つなぎ替える。線の本数と、全部のマスが埋まることは変わらない。選んだ所でつなぎ替えられなければ null。 */
export function reconnectLineEnd(
  grid: LineConnectReadingGrid,
  layout: LineConnectLayout,
  random: ProblemRandom,
): LineConnectLayout | null {
  function pickIndex(): number {
    return Math.floor(random() * layout.length);
  }
  function orient(line: readonly number[]): readonly number[] {
    return random() < 0.5 ? line.toReversed() : line;
  }
  const splitIndex = pickIndex();
  const extendedIndex = pickIndex();
  const split = orient(layout[splitIndex]!);
  if (splitIndex === extendedIndex) {
    const neighbors = listReadingGridNeighbors(grid, split[0]!);
    const joints = split.flatMap((cell, index) =>
      index >= 2 && neighbors.includes(cell) ? [index] : [],
    );
    if (joints.length === 0) {
      return null;
    }
    const joint = pickProblemValue(joints, random);
    return layout.with(splitIndex, [
      ...split.slice(0, joint).reverse(),
      ...split.slice(joint),
    ]);
  }
  const extended = orient(layout[extendedIndex]!);
  const neighbors = listReadingGridNeighbors(grid, extended[0]!);
  const joints = split.flatMap((cell, index) =>
    neighbors.includes(cell) &&
    split.length - index - 1 >= MINIMUM_LINE_CELL_COUNT
      ? [index]
      : [],
  );
  if (joints.length === 0) {
    return null;
  }
  const joint = pickProblemValue(joints, random);
  return layout
    .with(extendedIndex, [...split.slice(0, joint + 1), ...extended])
    .with(splitIndex, split.slice(joint + 1));
}
