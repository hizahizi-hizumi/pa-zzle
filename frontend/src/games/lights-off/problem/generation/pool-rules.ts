import type { LightsOffDifficulty } from "@/games/lights-off/difficulty";
import {
  type CellSet,
  countCells,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import {
  getOrientationKey,
  type LightsOffCloseness,
  lightsOffCloseness,
  listOrientations,
  measureLightsOffCloseness,
} from "@/games/lights-off/problem/generation/symmetry";
import {
  areLightsOffCellsAdjacent,
  isLightsOffLayoutPlayable,
  listLightsOffGenerationConditions,
  listLightsOffHoleCandidates,
} from "@/games/lights-off/problem/generator";
import type { LightsOffGenerationConditions } from "@/games/lights-off/problem/problem";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

/** 同じレベルに一緒に入れない近さ。 */
const NEAREST_REJECTED_CLOSENESS = lightsOffCloseness.oneShifted;

/** 回転・裏返しで重なる同じ穴の形を使う問題の数の上限。 */
export const LIGHTS_OFF_LAYOUT_USE_LIMIT = 8;

/** 並べるときに、似た問題どうしと、同じ穴の形の問題どうしの間に置く問題の数。 */
const SIMILAR_PROBLEM_GAP = 20;
const SAME_LAYOUT_GAP = 10;

/** 作っても、そのレベルに当たる候補がほとんど出ない、盤の大きさと押す数の組。 */
const rareGroups: Partial<
  Record<
    LightsOffDifficulty,
    readonly { size: number; pressCounts: readonly number[] }[]
  >
> = {
  "2": [{ size: 5, pressCounts: [7] }],
  "3": [{ size: 6, pressCounts: [9] }],
  "4": [
    { size: 6, pressCounts: [10] },
    { size: 7, pressCounts: [7, 8] },
  ],
  "5": [
    { size: 6, pressCounts: [10, 11] },
    { size: 7, pressCounts: [7, 8] },
  ],
};

/** 問題集を割り当てる、盤の大きさ・穴の数・押す数の組。 */
export function listLightsOffPoolGroups(
  difficulty: LightsOffDifficulty,
): LightsOffGenerationConditions[] {
  const rare = rareGroups[difficulty] ?? [];
  return listLightsOffGenerationConditions(difficulty).filter(
    ({ size, pressCount }) =>
      !rare.some(
        (group) =>
          group.size === size && group.pressCounts.includes(pressCount),
      ),
  );
}

export function getLightsOffGroupKey({
  size,
  holeCount,
  pressCount,
}: LightsOffGenerationConditions): string {
  return `${size}-${holeCount}-${pressCount}`;
}

/** `total` を組へ同じ数ずつ割り当てる。上限に届く組は上限までにし、余りをほかの組へ回す。 */
export function shareOutLightsOffProblems(
  total: number,
  limits: readonly number[],
): number[] {
  const shares = limits.map(() => 0);
  let open = limits.map((_, index) => index);
  let rest = total;
  while (open.length > 0) {
    const even = rest / open.length;
    const full = open.filter((index) => limits[index]! <= even);
    if (full.length === 0) {
      open.forEach((index, order) => {
        shares[index] =
          Math.floor(rest / open.length) + (order < rest % open.length ? 1 : 0);
      });
      return shares;
    }
    for (const index of full) {
      shares[index] = limits[index]!;
      rest -= limits[index]!;
    }
    open = open.filter((index) => !full.includes(index));
  }
  return shares;
}

/** 回転・裏返しで重なるものを1つと数えた、穴の開け方の数。 */
export function countLightsOffLayouts(size: number, holeCount: number): number {
  const candidates = listLightsOffHoleCandidates(size);
  const layouts = new Set<CellSet>();

  function addHoles(start: number, holes: readonly number[]): void {
    if (holes.length === holeCount) {
      const board = createLightsOffReadingBoard({
        size,
        holeCellIndices: holes,
      });
      if (isLightsOffLayoutPlayable(board)) {
        layouts.add(getOrientationKey(size, toCellSet(holes)));
      }
      return;
    }
    for (let index = start; index < candidates.length; index += 1) {
      const cellIndex = candidates[index]!;
      if (
        !holes.some((hole) => areLightsOffCellsAdjacent(size, hole, cellIndex))
      ) {
        addHoles(index + 1, [...holes, cellIndex]);
      }
    }
  }

  addHoles(0, []);
  return layouts.size;
}

/** 似た問題を除くときと、並べるときに見る、問題の姿。 */
export type LightsOffPoolCandidate = {
  encodedSolution: string;
  size: number;
  groupKey: string;
  solution: CellSet;
  solutionOrientations: readonly CellSet[];
  /** 回転・裏返しで重なる穴の開け方に共通の値。穴が無ければ `null`。 */
  layoutKey: string | null;
  lightCount: number;
  totalCost: number;
};

export function createLightsOffPoolCandidate({
  encodedSolution,
  lightCount,
  totalCost,
}: Pick<
  LightsOffPoolCandidate,
  "encodedSolution" | "lightCount" | "totalCost"
>): LightsOffPoolCandidate {
  const { size, board, flags } = decodeLightsOffSolution(encodedSolution);
  const solution = toCellSet(listFlaggedLightsOffCells(flags));
  const holeCount = board.holeCellIndices.length;
  return {
    encodedSolution,
    size,
    groupKey: getLightsOffGroupKey({
      size,
      holeCount,
      pressCount: countCells(solution),
    }),
    solution,
    solutionOrientations: listOrientations(size, solution),
    layoutKey:
      holeCount === 0
        ? null
        : `${size}-${getOrientationKey(size, toCellSet(board.holeCellIndices))}`,
    lightCount,
    totalCost,
  };
}

function isCloserThan(
  candidate: LightsOffPoolCandidate,
  other: LightsOffPoolCandidate,
  limit: LightsOffCloseness,
): boolean {
  return (
    candidate.size === other.size &&
    measureLightsOffCloseness(
      candidate.size,
      candidate.solution,
      other.solutionOrientations,
    ) <= limit
  );
}

/** 同じレベルに一緒に入れないほど似ているか。 */
export function areLightsOffProblemsTooClose(
  candidate: LightsOffPoolCandidate,
  other: LightsOffPoolCandidate,
): boolean {
  return isCloserThan(candidate, other, NEAREST_REJECTED_CLOSENESS);
}

/** 続けて遊ぶと似ていると感じうるか。 */
export function areLightsOffProblemsSimilar(
  candidate: LightsOffPoolCandidate,
  other: LightsOffPoolCandidate,
): boolean {
  return isCloserThan(candidate, other, lightsOffCloseness.oneMoved);
}

/** 重い問題とみなす `totalCost`。レベルの中の、重いほうから4分の1の値。 */
export function getHeavyTotalCost(
  candidates: readonly LightsOffPoolCandidate[],
): number {
  const totalCosts = candidates
    .map(({ totalCost }) => totalCost)
    .sort((left, right) => left - right);
  return totalCosts[Math.floor((3 * totalCosts.length) / 4)]!;
}

function looksAlikeAtStart(
  left: LightsOffPoolCandidate,
  right: LightsOffPoolCandidate,
): boolean {
  return (
    left.size === right.size &&
    Math.abs(left.lightCount - right.lightCount) <= 1
  );
}

/** 組の並び。大きさ・穴の数・押す数の小さい順。 */
function compareGroupKeys(left: string, right: string): number {
  return left.localeCompare(right, "en", { numeric: true });
}

/**
 * 図鑑の番号の順に並べる。
 * 1. 重い問題を等間隔に置く。
 * 2. その重さの中で、残りの割合がいちばん多い組から順に採る。
 * 3. 似た問題・同じ組・同じ穴の形・始めの見た目が近い問題が続くなら、その組の後ろの問題か次の組を見る。
 *    どれを採っても続くなら、この順に重くみて、当たるものがいちばん軽い最初の問題を採る。
 */
export function arrangeLightsOffPool(
  candidates: readonly LightsOffPoolCandidate[],
): LightsOffPoolCandidate[] {
  const heavyTotalCost = getHeavyTotalCost(candidates);

  function createLane(isInLane: (totalCost: number) => boolean) {
    const waiting = Map.groupBy(
      candidates.filter(({ totalCost }) => isInLane(totalCost)),
      ({ groupKey }) => groupKey,
    );
    const groupSizes = new Map(
      [...waiting].map(([groupKey, group]) => [groupKey, group.length]),
    );
    return { waiting, groupSizes };
  }

  const heavyLane = createLane((totalCost) => totalCost >= heavyTotalCost);
  const lightLane = createLane((totalCost) => totalCost < heavyTotalCost);
  const count = candidates.length;
  const heavyCount = candidates.filter(
    ({ totalCost }) => totalCost >= heavyTotalCost,
  ).length;
  const arranged: LightsOffPoolCandidate[] = [];

  function measureFault(candidate: LightsOffPoolCandidate): number {
    const last = arranged.at(-1);
    const isNearSimilar = arranged
      .slice(-SIMILAR_PROBLEM_GAP)
      .some((other) => areLightsOffProblemsSimilar(candidate, other));
    const isNearSameLayout =
      candidate.layoutKey !== null &&
      arranged
        .slice(-SAME_LAYOUT_GAP)
        .some(({ layoutKey }) => layoutKey === candidate.layoutKey);
    return (
      (isNearSimilar ? 8 : 0) +
      (last?.groupKey === candidate.groupKey ? 4 : 0) +
      (isNearSameLayout ? 2 : 0) +
      (last !== undefined && looksAlikeAtStart(last, candidate) ? 1 : 0)
    );
  }

  function takeNext({ waiting, groupSizes }: typeof heavyLane) {
    const groups = [...waiting]
      .filter(([, group]) => group.length > 0)
      .map(([groupKey, group]) => ({
        groupKey,
        group,
        remainingRatio: group.length / groupSizes.get(groupKey)!,
      }))
      .sort(
        (left, right) =>
          right.remainingRatio - left.remainingRatio ||
          compareGroupKeys(left.groupKey, right.groupKey),
      );
    let best: {
      fault: number;
      group: LightsOffPoolCandidate[];
      position: number;
    } | null = null;
    for (const { group } of groups) {
      for (const [position, candidate] of group.entries()) {
        const fault = measureFault(candidate);
        if (best === null || fault < best.fault) {
          best = { fault, group, position };
        }
        if (fault === 0) {
          return group.splice(position, 1)[0]!;
        }
      }
    }
    return best!.group.splice(best!.position, 1)[0]!;
  }

  for (let index = 0; index < count; index += 1) {
    const isHeavyTurn =
      Math.floor(((index + 1) * heavyCount) / count) >
      Math.floor((index * heavyCount) / count);
    arranged.push(takeNext(isHeavyTurn ? heavyLane : lightLane));
  }
  return arranged;
}
