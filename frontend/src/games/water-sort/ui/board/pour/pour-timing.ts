export type PourTiming = {
  flowStartMs: number;
  flowEndMs: number;
  /** 注ぎ元が元の所に戻り、そろった試験管に栓が付く時刻。 */
  durationMs: number;
};

/** 注ぎ元が注ぎ先のそばにあると分かってから液を移し、移し終えたと分かってから戻す。 */
const BEFORE_FLOW_MS = 160;
const AFTER_FLOW_MS = 160;
const FLOW_BASE_MS = 240;
const FLOW_PER_SLOT_MS = 150;

export function getPourTiming(slotCount: number): PourTiming {
  const flowEndMs =
    BEFORE_FLOW_MS + FLOW_BASE_MS + FLOW_PER_SLOT_MS * slotCount;
  return {
    flowStartMs: BEFORE_FLOW_MS,
    flowEndMs,
    durationMs: flowEndMs + AFTER_FLOW_MS,
  };
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(value: number): number {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

/** 注いだ液のうち、注ぎ先へ移った割合。液面が急に動き出したり止まったりしないようにする。 */
export function getPouredRatio(timing: PourTiming, elapsedMs: number): number {
  return smoothstep(
    (elapsedMs - timing.flowStartMs) / (timing.flowEndMs - timing.flowStartMs),
  );
}
