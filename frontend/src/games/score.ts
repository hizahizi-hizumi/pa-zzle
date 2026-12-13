export type ScoreItem = "accuracy" | "efficiency" | "speed" | "stability";

export type ScoreMaximums<Item extends ScoreItem> = Readonly<
  Record<Item, number>
>;

export type PlayScore<Item extends ScoreItem> = {
  total: number;
  breakdown: Record<Item, number>;
};

export type SpeedScoreRule = {
  fullScoreMs: number;
  zeroScoreMs: number;
  overtimeStepMs?: number;
};

function clampUnit(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function calculateLinearScore(maximum: number, ratio: number): number {
  return Math.round(maximum * clampUnit(ratio));
}

export function subtractWithFloor(maximum: number, penalty: number): number {
  return Math.max(0, maximum - penalty);
}

export function sumPlayScore<Item extends ScoreItem>(
  breakdown: Record<Item, number>,
): PlayScore<Item> {
  const points: number[] = Object.values(breakdown);
  return {
    total: points.reduce((total, point) => total + point, 0),
    breakdown,
  };
}

export function createSpeedScoreRule(
  fullScoreMs: number,
  zeroScoreRatio: number,
): SpeedScoreRule {
  return { fullScoreMs, zeroScoreMs: fullScoreMs * zeroScoreRatio };
}

export function calculateSpeedScore(
  maximum: number,
  elapsedMs: number,
  { fullScoreMs, zeroScoreMs, overtimeStepMs }: SpeedScoreRule,
): number {
  const overtimeMs = Math.max(0, elapsedMs - fullScoreMs);
  const countedOvertimeMs =
    overtimeStepMs === undefined
      ? overtimeMs
      : Math.ceil(overtimeMs / overtimeStepMs) * overtimeStepMs;
  return calculateLinearScore(
    maximum,
    1 - countedOvertimeMs / (zeroScoreMs - fullScoreMs),
  );
}

export function calculateTimeDeltaMs(
  elapsedMs: number,
  { fullScoreMs }: SpeedScoreRule,
): number {
  return elapsedMs - fullScoreMs;
}
