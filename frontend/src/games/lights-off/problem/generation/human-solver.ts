import {
  type CellSet,
  countCells,
  emptyCellSet,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import { measureLightsOffLeastChecks } from "@/games/lights-off/problem/generation/least-checks";
import { createLightGroupCounter } from "@/games/lights-off/problem/generation/light-groups";
import { followLightsOffParity } from "@/games/lights-off/problem/generation/parity";
import type { LightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";

/** 1回の押しで入れ替わるマスの最大の数。 */
const LARGEST_FOOTPRINT_CELL_COUNT = 5;

/** 人が追える読みの深さ。頭の中で続けて押すマスの数で数える。 */
export const LIGHTS_OFF_DEEPEST_READING = 3;

/**
 * 読み方の違い。既定の値が、難易度を決める読み方。
 * - `usesUnlitCells`: 消えているマスを変えられるマスは偶数か所押すことも、手がかりに使う。
 * - `remembersRefuted`: 押さないと分かったマスを、次の段でも覚えておく。
 * - `excludesIdlePresses`: 頭の中で押した先の形でも偶奇をたどり、残りの数が離れた明かりの組の数と同じなら、どの組も減らさない
 *   マスは押さないと分かる。
 * - `comparesGroupsWithRemaining`: 1回の押しでは一緒に消せない明かりの組の数を、残りの数と比べる。
 * - `recognizesPairs`: 残り2のときに、2か所を押した跡の形も見分ける。
 * - `pressesOneByOne`: 1段で1か所だけ押して、読み直す。
 * - `pressedAtLeastOnce`: それぞれの集まりのうち、少なくとも1マスは答えに入ると知っている。
 */
export type LightsOffReadingStyle = {
  usesUnlitCells?: boolean;
  remembersRefuted?: boolean;
  excludesIdlePresses?: boolean;
  comparesGroupsWithRemaining?: boolean;
  recognizesPairs?: boolean;
  pressesOneByOne?: boolean;
  pressedAtLeastOnce?: readonly CellSet[];
};

/**
 * いちばん浅い読みで必ず押すと分かるマスを、全部押すまでの1段。
 * - `cost`: 押すマスの1つを決めるのに、頭の中で押すマスの数（`measureLightsOffLeastChecks`）。
 * - `needsUnlitCells`: 消えているマスを手がかりに使わないと、この深さでは押すマスが決まらない。
 * - `remainingPressCount`: この段で押す前の、残りの押す数。
 */
export type LightsOffReadingStep = {
  depth: number;
  cost: number;
  needsUnlitCells: boolean;
  /** 押さないマスが分かっただけの段では空。 */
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
  /** まだ押すかもしれないマス。同じマスを2度押すと元に戻るので、押したマスは入らない。 */
  availableCells: CellSet;
};

function pressCell(
  { footprints }: LightsOffReadingBoard,
  { lights, remainingPressCount, availableCells }: Position,
  cellIndex: number,
): Position {
  return {
    lights: lights ^ footprints[cellIndex]!,
    remainingPressCount: remainingPressCount - 1,
    availableCells: availableCells & ~(1n << BigInt(cellIndex)),
  };
}

/**
 * 明かり・残りの押す数・押したマスだけを見て、必ず押すマスを決めていく。答えは見ない。
 *
 * 押すと無理だと分かったマスを除き、明かりの偶奇をたどって、残った1か所を必ず押すと決める。
 * 深さ1の読みは押した直後の形だけを見て、深さを1つ増すごとに、その先でもう1か所押した形まで確かめる。
 */
export function createLightsOffReader(
  board: LightsOffReadingBoard,
  {
    usesUnlitCells = true,
    remembersRefuted = false,
    excludesIdlePresses = false,
    comparesGroupsWithRemaining = true,
    recognizesPairs = false,
    pressesOneByOne = false,
    pressedAtLeastOnce = [],
  }: LightsOffReadingStyle = {},
) {
  const { footprints, pressableCells, cellCount } = board;
  const countLightGroups = createLightGroupCounter(board);
  const pressableFootprints = listCells(pressableCells).map(
    (cellIndex) => footprints[cellIndex]!,
  );
  const pairFootprints = recognizesPairs
    ? new Set(
        pressableFootprints.flatMap((left) =>
          pressableFootprints.map((right) => left ^ right),
        ),
      )
    : null;
  const parityAhead = { usesUnlitCells, pressedAtLeastOnce: [] };

  /** 残りの数と、離れた明かりの組の数が同じとき、押しても組が減らないマス。 */
  function listIdlePresses({
    lights,
    remainingPressCount,
    availableCells,
  }: Position): CellSet {
    return countLightGroups(lights, availableCells) === remainingPressCount
      ? listCells(availableCells)
          .filter(
            (cellIndex) =>
              countLightGroups(
                lights & ~footprints[cellIndex]!,
                availableCells,
              ) >= remainingPressCount,
          )
          .reduce(
            (cells, cellIndex) => cells | (1n << BigInt(cellIndex)),
            emptyCellSet,
          )
      : emptyCellSet;
  }

  /** 押さないマスを除いていくと、消せないと分かるか。 */
  function runsOutOfPresses(position: Position): boolean {
    let { availableCells } = position;
    while (true) {
      const idlePresses = listIdlePresses({ ...position, availableCells });
      if (idlePresses === emptyCellSet) {
        return false;
      }
      const parity = followLightsOffParity(
        board,
        position.lights,
        availableCells & ~idlePresses,
        parityAhead,
      );
      availableCells = parity.availableCells;
      if (
        parity.isContradictory ||
        countLightGroups(position.lights, availableCells) >
          position.remainingPressCount
      ) {
        return true;
      }
    }
  }

  function isHopelessAtGlance({
    lights,
    remainingPressCount,
    availableCells,
  }: Position): boolean {
    if (lights === emptyCellSet) {
      return remainingPressCount > 0;
    }
    if (remainingPressCount <= 0) {
      return true;
    }
    if (remainingPressCount === 1) {
      return listCells(availableCells).every(
        (cellIndex) => footprints[cellIndex] !== lights,
      );
    }
    return (
      countCells(lights) > LARGEST_FOOTPRINT_CELL_COUNT * remainingPressCount ||
      (remainingPressCount === 2 &&
        pairFootprints !== null &&
        !pairFootprints.has(lights)) ||
      listCells(lights).some(
        (litCell) => (footprints[litCell]! & availableCells) === emptyCellSet,
      ) ||
      (comparesGroupsWithRemaining &&
        countLightGroups(lights, availableCells) > remainingPressCount) ||
      (excludesIdlePresses &&
        runsOutOfPresses({ lights, remainingPressCount, availableCells }))
    );
  }

  /** 頭の中で押した先の形。偶奇をたどる読み方では、押さないと分かったマスも除く。 */
  function imaginePress(
    position: Position,
    cellIndex: number,
  ): Position | null {
    const pressed = pressCell(board, position, cellIndex);
    if (!excludesIdlePresses) {
      return pressed;
    }
    const { availableCells, isContradictory } = followLightsOffParity(
      board,
      pressed.lights,
      pressed.availableCells,
      parityAhead,
    );
    return isContradictory ? null : { ...pressed, availableCells };
  }

  function trace(
    initialLights: CellSet,
    pressCount: number,
    depthLimit = LIGHTS_OFF_DEEPEST_READING,
  ): LightsOffReadingTrace {
    const knownCostsByDepth = Array.from(
      { length: depthLimit + 1 },
      () => new Map<CellSet, number>(),
    );

    /** 押すと無理だと示すのに頭の中で押すマスの数の最小。`depth` までの読みで示せなければ無限大。 */
    function measureRefutation(
      before: Position,
      cellIndex: number,
      depth: number,
    ): number {
      const position = imaginePress(before, cellIndex);
      if (position === null || isHopelessAtGlance(position)) {
        return 1;
      }
      if (depth === 1) {
        return Number.POSITIVE_INFINITY;
      }
      const { lights, availableCells } = position;
      const knownCosts = knownCostsByDepth[depth]!;
      // 始めの明かりが同じなら、残りの数は、明かりとまだ押せるマスから決まる。
      const key = (lights << BigInt(cellCount)) | availableCells;
      const known = knownCosts.get(key);
      if (known !== undefined) {
        return known;
      }
      const choices = listCells(lights)
        .map((litCell) => listCells(footprints[litCell]! & availableCells))
        .sort((left, right) => left.length - right.length);
      let cost = Number.POSITIVE_INFINITY;
      for (const cellIndices of choices) {
        let total = 1;
        for (const next of cellIndices) {
          total += measureRefutation(position, next, depth - 1);
          if (total >= cost) {
            break;
          }
        }
        cost = Math.min(cost, total);
      }
      knownCosts.set(key, cost);
      return cost;
    }

    const steps: LightsOffReadingStep[] = [];
    let position: Position = {
      lights: initialLights,
      remainingPressCount: pressCount,
      availableCells: pressableCells,
    };
    let pressedCells = emptyCellSet;

    /** `depth` までの読みで決まる1段と、押さないと分かったマスを除いた後に残るマス。何も決まらなければ `null`。 */
    function readStep(
      depth: number,
    ): { step: LightsOffReadingStep; remainingCells: CellSet } | null {
      const { lights, remainingPressCount, availableCells } = position;
      const relevantCells = usesUnlitCells
        ? availableCells
        : listCells(lights).reduce(
            (cells, litCell) => cells | (footprints[litCell]! & availableCells),
            pressedAtLeastOnce.reduce(
              (cells, own) => cells | (own & availableCells),
              emptyCellSet,
            ),
          );
      const refutationCostByCell = new Map(
        listCells(relevantCells)
          .map(
            (cellIndex) =>
              [
                cellIndex,
                measureRefutation(position, cellIndex, depth),
              ] as const,
          )
          .filter(([, cost]) => cost !== Number.POSITIVE_INFINITY),
      );
      const refutedCells = [...refutationCostByCell.keys()].reduce(
        (cells, cellIndex) => cells | (1n << BigInt(cellIndex)),
        emptyCellSet,
      );
      const openClues = pressedAtLeastOnce.filter(
        (cells) => (cells & pressedCells) === emptyCellSet,
      );
      const parity = followLightsOffParity(
        board,
        lights,
        availableCells & ~refutedCells,
        { usesUnlitCells, pressedAtLeastOnce: openClues },
      );
      const remainingCells = parity.availableCells;
      if (parity.forcedCells === emptyCellSet) {
        return remembersRefuted && remainingCells !== availableCells
          ? {
              step: {
                depth,
                cost:
                  refutationCostByCell.size > 0
                    ? Math.min(...refutationCostByCell.values())
                    : 0,
                needsUnlitCells: false,
                pressedCells: [],
                remainingPressCount,
              },
              remainingCells,
            }
          : null;
      }
      const needsUnlitCells =
        followLightsOffParity(board, lights, availableCells & ~refutedCells, {
          usesUnlitCells: false,
          pressedAtLeastOnce: openClues,
        }).forcedCells === emptyCellSet;
      return {
        step: {
          depth,
          cost: measureLightsOffLeastChecks(board, {
            lights,
            availableCells,
            refutationCostByCell,
            remainingCells,
            usesUnlitCells,
            pressedAtLeastOnce: openClues,
          }),
          needsUnlitCells,
          pressedCells: listCells(parity.forcedCells).slice(
            0,
            pressesOneByOne ? 1 : undefined,
          ),
          remainingPressCount,
        },
        remainingCells,
      };
    }

    function findStep() {
      for (let depth = 1; depth <= depthLimit; depth += 1) {
        const reading = readStep(depth);
        if (reading !== null) {
          return reading;
        }
      }
      return null;
    }

    while (position.lights !== emptyCellSet) {
      const reading = findStep();
      if (reading === null) {
        return { solved: false, steps };
      }
      const { step, remainingCells } = reading;
      steps.push(step);
      if (remembersRefuted) {
        position = { ...position, availableCells: remainingCells };
      }
      for (const cellIndex of step.pressedCells) {
        position = pressCell(board, position, cellIndex);
        pressedCells |= 1n << BigInt(cellIndex);
      }
    }
    return { solved: true, steps };
  }

  return {
    trace,
    countLightGroups: (lights: CellSet) =>
      countLightGroups(lights, pressableCells),
  };
}
