export type PourTiming = {
  touchMs: number;
  flowEndMs: number;
  landStartMs: number;
  landEndMs: number;
  stopperStartMs: number;
  stopperSeatedMs: number;
  clampReleaseMs: number;
  durationMs: number;
};

const TRAVEL_MS = 300;
/** 口から液が出ている長さは、段の数に比例させ、出始めと出終わりの細い流れの分を足す。 */
const FLOW_BASE_MS = 60;
const POUR_FLOW_PER_SLOT_MS = 240;
export const POUR_FALL_MS = 70;
const RETURN_MS = 320;
const STOPPER_LEAD_MS = 30;
const STOPPER_INSERT_MS = 140;
const CLAMP_RELEASE_LEAD_MS = 60;

export function getPourTiming(slotCount: number): PourTiming {
  const touchMs = TRAVEL_MS;
  const flowEndMs = touchMs + FLOW_BASE_MS + POUR_FLOW_PER_SLOT_MS * slotCount;
  const landEndMs = flowEndMs + POUR_FALL_MS;
  const stopperStartMs = landEndMs + STOPPER_LEAD_MS;
  return {
    touchMs,
    flowEndMs,
    landStartMs: touchMs + POUR_FALL_MS,
    landEndMs,
    stopperStartMs,
    stopperSeatedMs: stopperStartMs + STOPPER_INSERT_MS,
    clampReleaseMs: flowEndMs + RETURN_MS - CLAMP_RELEASE_LEAD_MS,
    durationMs: flowEndMs + RETURN_MS,
  };
}

const LONGEST_POUR_DURATION_MS = getPourTiming(4).durationMs;

const FLOW_RAMP_IN = 0.18;
const FLOW_RAMP_OUT = 0.25;
const FLOW_AREA = 1 - FLOW_RAMP_IN / 2 - FLOW_RAMP_OUT / 2;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function getFlowRate(progress: number): number {
  if (progress <= 0 || progress >= 1) {
    return 0;
  }
  return Math.min(1, progress / FLOW_RAMP_IN, (1 - progress) / FLOW_RAMP_OUT);
}

/** 液が出ている間に、移る量のうち出終えた割合（0〜1）。流れの太さを積み上げたもの。 */
function getFlowedRatio(progress: number): number {
  const p = clamp01(progress);
  const rampOutStart = 1 - FLOW_RAMP_OUT;
  let area: number;
  if (p <= FLOW_RAMP_IN) {
    area = (p * p) / (2 * FLOW_RAMP_IN);
  } else if (p <= rampOutStart) {
    area = FLOW_RAMP_IN / 2 + (p - FLOW_RAMP_IN);
  } else {
    const remaining = 1 - p;
    area = FLOW_AREA - (remaining * remaining) / (2 * FLOW_RAMP_OUT);
  }
  return clamp01(area / FLOW_AREA);
}

export function getPouredRatio(timing: PourTiming, elapsedMs: number): number {
  return getFlowedRatio(
    (elapsedMs - timing.touchMs) / (timing.flowEndMs - timing.touchMs),
  );
}

export function getLandedRatio(timing: PourTiming, elapsedMs: number): number {
  return getPouredRatio(timing, elapsedMs - POUR_FALL_MS);
}

export const _private = { LONGEST_POUR_DURATION_MS, getFlowedRatio };
