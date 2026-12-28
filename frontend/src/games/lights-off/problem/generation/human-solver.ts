import {
  type CellSet,
  countCells,
  emptyCellSet,
  hasCell,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

/** 1回の押しで入れ替わるマスの最大の数。 */
const LARGEST_FOOTPRINT_CELL_COUNT = 5;

/** 人が追える読みの深さ。頭の中で続けて押すマスの数で数える。 */
export const LIGHTS_OFF_DEEPEST_READING = 3;

/**
 * 読み方の違い。既定の値が、難易度を決める読み方。ほかの値は、数え方でレベルが変わるかを調べるために使う。
 * - `comparesGroupsWithRemaining`: 1回の押しでは一緒に消せない明かりの組の数を、残りの数と比べる。
 * - `recognizesPairs`: 残り2のときに、2か所を押した跡の形も見分ける。
 * - `pressesOneByOne`: 1段で1か所だけ押して、読み直す。
 * - `remembersRefuted`: 押すと無理だと分かったマスを覚えておく。
 * - `pressedAtLeastOnce`: それぞれの集まりのうち、少なくとも1マスは答えに入ると知っている。
 */
export type LightsOffReadingStyle = {
  deepestReading?: number;
  comparesGroupsWithRemaining?: boolean;
  recognizesPairs?: boolean;
  pressesOneByOne?: boolean;
  remembersRefuted?: boolean;
  pressedAtLeastOnce?: readonly CellSet[];
};

/**
 * いちばん浅い読みで必ず押すと分かるマスを、全部押すまでの1段。
 * - `cost`: 押すマスの1つを決めるのに、頭の中で押すマスの数の最小。
 * - `remainingPressCount`: この段で押す前の、残りの押す数。
 */
export type LightsOffReadingStep = {
  depth: number;
  cost: number;
  pressedCells: readonly number[];
  remainingPressCount: number;
};

/** `solved` は、答えを見ずに全部の押すマスが決まったこと。 */
export type LightsOffReadingTrace = {
  solved: boolean;
  steps: readonly LightsOffReadingStep[];
};

type Position = {
  lights: CellSet;
  remainingPressCount: number;
  pressedCells: CellSet;
};

function pressCell(
  { footprints }: LightsOffReadingBoard,
  { lights, remainingPressCount, pressedCells }: Position,
  cellIndex: number,
): Position {
  return {
    lights: lights ^ footprints[cellIndex]!,
    remainingPressCount: remainingPressCount - 1,
    pressedCells: pressedCells | (1n << BigInt(cellIndex)),
  };
}

/** 1回の押しでは一緒に消せないほど離れた明かりの、いちばん多い数。必要な押す数の下限になる。 */
export function createLightGroupCounter({
  footprints,
}: LightsOffReadingBoard): (lights: CellSet) => number {
  const pressedTogether = footprints.map((footprint) =>
    listCells(footprint).reduce(
      (cells, cellIndex) => cells | footprints[cellIndex]!,
      emptyCellSet,
    ),
  );
  const knownCounts = new Map<CellSet, number>();

  function countGroups(lights: CellSet): number {
    if (lights === emptyCellSet) {
      return 0;
    }
    const known = knownCounts.get(lights);
    if (known !== undefined) {
      return known;
    }
    let candidates = emptyCellSet;
    let candidateCount = Number.POSITIVE_INFINITY;
    for (const cellIndex of listCells(lights)) {
      const nearLights = pressedTogether[cellIndex]! & lights;
      const count = countCells(nearLights);
      if (count < candidateCount) {
        candidates = nearLights;
        candidateCount = count;
      }
    }
    const groupCount =
      1 +
      Math.max(
        ...listCells(candidates).map((cellIndex) =>
          countGroups(lights & ~pressedTogether[cellIndex]!),
        ),
      );
    knownCounts.set(lights, groupCount);
    return groupCount;
  }

  return countGroups;
}

type Decision = {
  /** 必ず押すと分かったマスと、それを決めるのに頭の中で押すマスの数。 */
  costByPressedCell: ReadonlyMap<number, number>;
  /** 押すとどうなるかを確かめたマスと、無理だと示すのに頭の中で押すマスの数。示せなければ無限大。 */
  refutationCostByCell: ReadonlyMap<number, number>;
};

/**
 * 明かり・残りの押す数・押したマスだけを見て、必ず押すマスを決めていく。答えは見ない。
 *
 * 点いているマスを変えられるマスのうち、1か所を残して全部「押すと無理」と分かれば、残った1か所は必ず押す。
 * 深さ1の読みは押した直後の形だけを見て、深さを1つ増すごとに、その先でもう1か所押した形まで確かめる。
 */
export function createLightsOffReader(
  board: LightsOffReadingBoard,
  {
    deepestReading = LIGHTS_OFF_DEEPEST_READING,
    comparesGroupsWithRemaining = true,
    recognizesPairs = false,
    pressesOneByOne = false,
    remembersRefuted = false,
    pressedAtLeastOnce = [],
  }: LightsOffReadingStyle = {},
) {
  const { footprints } = board;
  const countLightGroups = createLightGroupCounter(board);
  const pressableFootprints = listCells(board.pressableCells).map(
    (cellIndex) => footprints[cellIndex]!,
  );
  const singleFootprints = new Set(pressableFootprints);
  const pairFootprints = recognizesPairs
    ? new Set(
        pressableFootprints.flatMap((left) =>
          pressableFootprints.map((right) => left ^ right),
        ),
      )
    : null;

  function isHopelessAtGlance({
    lights,
    remainingPressCount,
  }: Position): boolean {
    if (lights === emptyCellSet) {
      return remainingPressCount > 0;
    }
    if (remainingPressCount <= 0) {
      return true;
    }
    if (remainingPressCount === 1) {
      return !singleFootprints.has(lights);
    }
    if (
      remainingPressCount === 2 &&
      pairFootprints !== null &&
      !pairFootprints.has(lights)
    ) {
      return true;
    }
    return (
      countCells(lights) > LARGEST_FOOTPRINT_CELL_COUNT * remainingPressCount ||
      (comparesGroupsWithRemaining &&
        countLightGroups(lights) > remainingPressCount)
    );
  }

  function trace(
    initialLights: CellSet,
    pressCount: number,
    depthLimit = deepestReading,
  ): LightsOffReadingTrace {
    // 始めの明かりが同じなら、押したマスの集まりだけで、明かりと残りの数も決まる。
    const knownCostsByDepth = Array.from(
      { length: depthLimit + 1 },
      () => new Map<CellSet, number>(),
    );

    /** 無理だと示すのに頭の中で押すマスの数の最小。`depth` までの読みで示せなければ無限大。 */
    function measureRefutation(position: Position, depth: number): number {
      if (isHopelessAtGlance(position)) {
        return 1;
      }
      if (depth === 1) {
        return Number.POSITIVE_INFINITY;
      }
      const knownCosts = knownCostsByDepth[depth]!;
      const known = knownCosts.get(position.pressedCells);
      if (known !== undefined) {
        return known;
      }
      const choices = listCells(position.lights)
        .map((litCell) =>
          listCells(footprints[litCell]! & ~position.pressedCells),
        )
        .sort((left, right) => left.length - right.length);
      let cost = Number.POSITIVE_INFINITY;
      for (const cellIndices of choices) {
        let total = 1;
        for (const cellIndex of cellIndices) {
          total += measureRefutation(
            pressCell(board, position, cellIndex),
            depth - 1,
          );
          if (total >= cost) {
            break;
          }
        }
        cost = Math.min(cost, total);
      }
      knownCosts.set(position.pressedCells, cost);
      return cost;
    }

    function decide(
      position: Position,
      depth: number,
      refutedCells: CellSet,
    ): Decision {
      const refutationCostByCell = new Map<number, number>();
      const costByPressedCell = new Map<number, number>();

      function measureCell(cellIndex: number): number {
        const cost =
          refutationCostByCell.get(cellIndex) ??
          measureRefutation(pressCell(board, position, cellIndex), depth);
        refutationCostByCell.set(cellIndex, cost);
        return cost;
      }

      /** 少なくとも1つは押すと分かっている集まりから、押すマスを1つに絞る。 */
      function narrowDown(cells: CellSet): void {
        let onlyCell: number | null = null;
        let total = 0;
        for (const cellIndex of listCells(cells)) {
          const cost = measureCell(cellIndex);
          if (cost !== Number.POSITIVE_INFINITY) {
            total += cost;
          } else if (onlyCell === null) {
            onlyCell = cellIndex;
          } else {
            return;
          }
        }
        if (onlyCell !== null) {
          costByPressedCell.set(
            onlyCell,
            Math.min(costByPressedCell.get(onlyCell) ?? total, total),
          );
        }
      }

      for (const litCell of listCells(position.lights)) {
        narrowDown(
          footprints[litCell]! & ~position.pressedCells & ~refutedCells,
        );
      }
      for (const cells of pressedAtLeastOnce) {
        if ((cells & position.pressedCells) === emptyCellSet) {
          narrowDown(cells);
        }
      }
      return { costByPressedCell, refutationCostByCell };
    }

    const steps: LightsOffReadingStep[] = [];
    let position: Position = {
      lights: initialLights,
      remainingPressCount: pressCount,
      pressedCells: emptyCellSet,
    };
    let refutedCells = emptyCellSet;

    function findStep(): LightsOffReadingStep | null {
      for (let depth = 1; depth <= depthLimit; depth += 1) {
        const { costByPressedCell, refutationCostByCell } = decide(
          position,
          depth,
          refutedCells,
        );
        const newlyRefuted = remembersRefuted
          ? [...refutationCostByCell].filter(
              ([cellIndex, cost]) =>
                cost !== Number.POSITIVE_INFINITY &&
                !hasCell(refutedCells, cellIndex),
            )
          : [];
        if (costByPressedCell.size === 0 && newlyRefuted.length === 0) {
          continue;
        }
        const step = {
          depth,
          remainingPressCount: position.remainingPressCount,
        };
        for (const [cellIndex] of newlyRefuted) {
          refutedCells |= 1n << BigInt(cellIndex);
        }
        if (costByPressedCell.size === 0) {
          return {
            ...step,
            cost: Math.min(
              ...[...refutationCostByCell.values()].filter(Number.isFinite),
            ),
            pressedCells: [],
          };
        }
        const decided = [...costByPressedCell].sort(
          ([leftCell, leftCost], [rightCell, rightCost]) =>
            leftCost - rightCost || leftCell - rightCell,
        );
        return {
          ...step,
          cost: decided[0]![1],
          pressedCells: decided
            .slice(0, pressesOneByOne ? 1 : undefined)
            .map(([cellIndex]) => cellIndex)
            .sort((left, right) => left - right),
        };
      }
      return null;
    }

    while (position.lights !== emptyCellSet) {
      const step = findStep();
      if (step === null) {
        return { solved: false, steps };
      }
      steps.push(step);
      for (const cellIndex of step.pressedCells) {
        position = pressCell(board, position, cellIndex);
      }
    }
    return { solved: true, steps };
  }

  return { trace, countLightGroups };
}
