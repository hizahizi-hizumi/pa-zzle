import {
  type CellSet,
  toCellSet,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  type LightsOffCloseness,
  lightsOffCloseness,
  listOrientations,
  measureLightsOffCloseness,
} from "@/games/lights-off/problem/generation/symmetry";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import {
  getLightsOffBoardKey,
  listFlaggedLightsOffCells,
} from "@/games/lights-off/puzzle/board";

/** 並べるときに、似た問題どうしの間に置く問題の数。 */
export const LIGHTS_OFF_SIMILAR_PROBLEM_GAP = 20;

/** 似た問題を除くときと、並べるときに見る、問題の姿。 */
export type LightsOffPoolCandidate = {
  encodedSolution: string;
  size: number;
  boardKey: string;
  /** 盤の形と押す数の組。 */
  groupKey: string;
  solution: CellSet;
  solutionOrientations: readonly CellSet[];
};

export function createLightsOffPoolCandidate(
  encodedSolution: string,
): LightsOffPoolCandidate {
  const { size, board, flags } = decodeLightsOffSolution(encodedSolution);
  const boardKey = getLightsOffBoardKey(board);
  const pressedCells = listFlaggedLightsOffCells(flags);
  const solution = toCellSet(pressedCells);
  return {
    encodedSolution,
    size,
    boardKey,
    groupKey: `${boardKey}-${pressedCells.length}`,
    solution,
    solutionOrientations: listOrientations(size, solution),
  };
}

function isAsCloseAs(
  candidate: LightsOffPoolCandidate,
  other: LightsOffPoolCandidate,
  limit: LightsOffCloseness,
): boolean {
  return (
    candidate.boardKey === other.boardKey &&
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
  return isAsCloseAs(candidate, other, lightsOffCloseness.oneShifted);
}

/** 続けて遊ぶと似ていると感じうるか。 */
export function areLightsOffProblemsSimilar(
  candidate: LightsOffPoolCandidate,
  other: LightsOffPoolCandidate,
): boolean {
  return isAsCloseAs(candidate, other, lightsOffCloseness.oneMoved);
}

/**
 * 組ごとの候補から、組を1問ずつ順に回って、もう採った問題と近くない最初の候補を採る。候補が尽きた組は飛ばすので、足りない分は
 * ほかの組が埋める。
 */
export function pickLightsOffPoolCandidates(
  groups: readonly (readonly LightsOffPoolCandidate[])[],
  limit: number,
): LightsOffPoolCandidate[] {
  const chosen: LightsOffPoolCandidate[] = [];
  let waitingGroups = groups.map((group) => [...group]);
  while (chosen.length < limit && waitingGroups.length > 0) {
    waitingGroups = waitingGroups.filter((waiting) => {
      const position = waiting.findIndex((candidate) =>
        chosen.every(
          (other) => !areLightsOffProblemsTooClose(candidate, other),
        ),
      );
      if (position === -1) {
        return false;
      }
      chosen.push(waiting[position]!);
      waiting.splice(0, position + 1);
      return true;
    });
  }
  return chosen.slice(0, limit);
}

/** 図鑑の番号の順に並べる。似た問題を近くに置かず、同じ組を続けない。どの問題も当たるなら、待っている順に採る。 */
export function arrangeLightsOffPool(
  candidates: readonly LightsOffPoolCandidate[],
): LightsOffPoolCandidate[] {
  const waiting = [...candidates];
  const arranged: LightsOffPoolCandidate[] = [];
  while (waiting.length > 0) {
    const recent = arranged.slice(-LIGHTS_OFF_SIMILAR_PROBLEM_GAP);
    const position = waiting.findIndex(
      (candidate) =>
        candidate.groupKey !== recent.at(-1)?.groupKey &&
        recent.every((other) => !areLightsOffProblemsSimilar(candidate, other)),
    );
    arranged.push(...waiting.splice(Math.max(position, 0), 1));
  }
  return arranged;
}
