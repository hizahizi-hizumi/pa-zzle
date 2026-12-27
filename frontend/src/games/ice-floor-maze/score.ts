import {
  countIceFloorMazeRecordedDrawnCells,
  countIceFloorMazeRecordedElements,
  type IceFloorMazeRecordedProblemIdentity,
} from "@/games/ice-floor-maze/problem/problem";
import {
  calculateLinearScore,
  calculateSpeedScore,
  calculateTimeDeltaMs,
  createSpeedScoreRule,
  type PlayScore,
  type ScoreMaximums,
  type SpeedScoreRule,
  sumPlayScore,
} from "@/games/score";

export const ICE_FLOOR_MAZE_SCORE_MAXIMUMS = {
  efficiency: 60,
  speed: 40,
} as const satisfies ScoreMaximums<"efficiency" | "speed">;

export const ICE_FLOOR_MAZE_EFFICIENCY_SLACK_MOVES = 10;

export const ICE_FLOOR_MAZE_SPEED_PER_CELL_MS = 200;
export const ICE_FLOOR_MAZE_SPEED_PER_OPTIMAL_MOVE_MS = 2_500;
export const ICE_FLOOR_MAZE_SPEED_PER_ELEMENT_MS = 8_000;
export const ICE_FLOOR_MAZE_SPEED_ZERO_SCORE_RATIO = 2;

export type IceFloorMazePlayScore = PlayScore<
  keyof typeof ICE_FLOOR_MAZE_SCORE_MAXIMUMS
>;

export type IceFloorMazeSpeedReference = {
  drawnCellCount: number;
  elementCount: number;
};

type IceFloorMazeSpeedFullScoreInput = {
  speedReference: IceFloorMazeSpeedReference;
  optimalMoveCount: number;
};

type IceFloorMazeTimeDeltaInput = IceFloorMazeSpeedFullScoreInput & {
  elapsedMs: number;
};

type IceFloorMazeMoveDeltaInput = {
  moveCount: number;
  optimalMoveCount: number;
};

type IceFloorMazePlayScoreInput = IceFloorMazeTimeDeltaInput &
  IceFloorMazeMoveDeltaInput;

export function getIceFloorMazeSpeedReference(
  identity: IceFloorMazeRecordedProblemIdentity,
): IceFloorMazeSpeedReference {
  return {
    drawnCellCount: countIceFloorMazeRecordedDrawnCells(identity),
    elementCount: countIceFloorMazeRecordedElements(identity),
  };
}

export function calculateIceFloorMazeSpeedFullScoreMs({
  speedReference: { drawnCellCount, elementCount },
  optimalMoveCount,
}: IceFloorMazeSpeedFullScoreInput): number {
  return (
    Math.max(0, drawnCellCount) * ICE_FLOOR_MAZE_SPEED_PER_CELL_MS +
    Math.max(0, optimalMoveCount) * ICE_FLOOR_MAZE_SPEED_PER_OPTIMAL_MOVE_MS +
    Math.max(0, elementCount) * ICE_FLOOR_MAZE_SPEED_PER_ELEMENT_MS
  );
}

export function calculateIceFloorMazeSpeedScoreRule(
  input: IceFloorMazeSpeedFullScoreInput,
): SpeedScoreRule {
  return createSpeedScoreRule(
    calculateIceFloorMazeSpeedFullScoreMs(input),
    ICE_FLOOR_MAZE_SPEED_ZERO_SCORE_RATIO,
  );
}

export function calculateIceFloorMazeTimeDeltaMs({
  elapsedMs,
  ...input
}: IceFloorMazeTimeDeltaInput): number {
  return calculateTimeDeltaMs(
    elapsedMs,
    calculateIceFloorMazeSpeedScoreRule(input),
  );
}

export function calculateIceFloorMazeMoveDelta({
  moveCount,
  optimalMoveCount,
}: IceFloorMazeMoveDeltaInput): number {
  return moveCount - optimalMoveCount;
}

function calculateIceFloorMazeEfficiencyScore({
  moveCount,
  optimalMoveCount,
}: IceFloorMazeMoveDeltaInput): number {
  if (optimalMoveCount <= 0 || moveCount <= optimalMoveCount) {
    return ICE_FLOOR_MAZE_SCORE_MAXIMUMS.efficiency;
  }

  return calculateLinearScore(
    ICE_FLOOR_MAZE_SCORE_MAXIMUMS.efficiency,
    (optimalMoveCount + ICE_FLOOR_MAZE_EFFICIENCY_SLACK_MOVES) /
      (moveCount + ICE_FLOOR_MAZE_EFFICIENCY_SLACK_MOVES),
  );
}

export function calculateIceFloorMazePlayScore({
  elapsedMs,
  moveCount,
  speedReference,
  optimalMoveCount,
}: IceFloorMazePlayScoreInput): IceFloorMazePlayScore {
  const efficiency = calculateIceFloorMazeEfficiencyScore({
    moveCount,
    optimalMoveCount,
  });
  const speed = calculateSpeedScore(
    ICE_FLOOR_MAZE_SCORE_MAXIMUMS.speed,
    elapsedMs,
    calculateIceFloorMazeSpeedScoreRule({ speedReference, optimalMoveCount }),
  );

  return sumPlayScore({ efficiency, speed });
}
