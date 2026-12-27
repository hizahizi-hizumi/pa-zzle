import type { ProblemId } from "@pa-zzle/shared/problem-id";
import {
  getZukanProblemStatus,
  type ZukanProblem,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";
import type { ZukanProblemChange } from "@/features/zukan/zukan-last-viewed";
import {
  type GameResultLevel,
  gameResultLevelsAscending,
} from "@/games/result";

export type ZukanChangeAppearance = "animated" | "marked";

export type ZukanChangeStage = "waiting" | "stamping" | "landed" | "marked";

export type ZukanStamp = {
  level: GameResultLevel;
  isRaised: boolean;
};

export function getZukanStamp(
  problem: ZukanProblem,
  change: ZukanProblemChange,
): ZukanStamp | null {
  const status = getZukanProblemStatus(problem);
  return status === "attempted" || status === "untouched"
    ? null
    : { level: status, isRaised: change.kind === "raised" };
}

export function readZukanStamp(square: Element): ZukanStamp | null {
  const level = square.getAttribute("data-change-level");
  const solvedLevel = gameResultLevelsAscending.find(
    (value) => value === level,
  );
  return solvedLevel === undefined
    ? null
    : {
        level: solvedLevel,
        isRaised: square.hasAttribute("data-change-raised"),
      };
}

export function getZukanStampWeight({ level, isRaised }: ZukanStamp): number {
  const levelWeight = gameResultLevelsAscending.indexOf(level);
  return level === "perfect"
    ? gameResultLevelsAscending.length + 1
    : isRaised
      ? gameResultLevelsAscending.length
      : levelWeight;
}

export function findZukanHeaviestStamp(
  stamps: readonly ZukanStamp[],
): number | null {
  let heaviest: number | null = null;
  stamps.forEach((stamp, index) => {
    const current = heaviest === null ? undefined : stamps[heaviest];
    if (
      current === undefined ||
      getZukanStampWeight(stamp) > getZukanStampWeight(current)
    ) {
      heaviest = index;
    }
  });
  return heaviest;
}

export const ZUKAN_STAMP_DURATION_MS = {
  drop: 200,
  perfectDrop: 300,
  settle: 200,
  impactTail: 380,
  perfectImpactTail: 520,
} as const;

export function getZukanStampDurationMs({ level }: ZukanStamp): number {
  return level === "perfect"
    ? ZUKAN_STAMP_DURATION_MS.perfectDrop +
        ZUKAN_STAMP_DURATION_MS.perfectImpactTail
    : ZUKAN_STAMP_DURATION_MS.drop + ZUKAN_STAMP_DURATION_MS.impactTail;
}

const PREVIOUS_STATE_HOLD_MS = 300;
const STAMP_INTERVAL_MAX_MS = 160;
const STAMP_INTERVAL_MIN_MS = 50;
const REVEAL_DURATION_MAX_MS = 1700;
const PERFECT_PAUSE_MS = 180;
const PAUSED_SLOT_LIMIT = 2;
const INDIVIDUAL_STAMP_LIMIT = 12;
/** 浮いたマスや衝撃波のために、台紙の見える範囲の端に余裕を取る。 */
const REVEAL_SCROLL_MARGIN_PX = 32;

export function getZukanStampSlot(order: number): number {
  return Math.min(order, INDIVIDUAL_STAMP_LIMIT);
}

export function countZukanStampSlots(changeCount: number): number {
  return changeCount === 0 ? 0 : getZukanStampSlot(changeCount - 1) + 1;
}

export function groupZukanStampSlots<Item>(items: readonly Item[]): Item[][] {
  const slots: Item[][] = [];
  items.forEach((item, order) => {
    const slot = getZukanStampSlot(order);
    slots[slot] = [...(slots[slot] ?? []), item];
  });
  return slots;
}

export type ZukanStampPlan = {
  slotStartMs: readonly number[];
  endMs: number;
};

const typicalStampDurationMs = getZukanStampDurationMs({
  level: "clear",
  isRaised: false,
});

export function planZukanStamps(
  slots: readonly (readonly ZukanStamp[])[],
): ZukanStampPlan {
  let pausedSlotCount = 0;
  const pauses = slots.map((stamps, slot): number => {
    const hasPerfect = stamps.some(({ level }) => level === "perfect");
    if (!hasPerfect || slot === 0 || pausedSlotCount >= PAUSED_SLOT_LIMIT) {
      return 0;
    }
    pausedSlotCount += 1;
    return PERFECT_PAUSE_MS;
  });
  const totalPauseMs = pauses.reduce((total, pause) => total + pause, 0);
  const intervalMs =
    slots.length > 1
      ? Math.max(
          STAMP_INTERVAL_MIN_MS,
          Math.min(
            STAMP_INTERVAL_MAX_MS,
            (REVEAL_DURATION_MAX_MS -
              typicalStampDurationMs -
              PREVIOUS_STATE_HOLD_MS -
              totalPauseMs) /
              (slots.length - 1),
          ),
        )
      : 0;
  let pausedMs = 0;
  const slotStartMs = slots.map((_, slot) => {
    pausedMs += pauses[slot] ?? 0;
    return Math.round(PREVIOUS_STATE_HOLD_MS + slot * intervalMs + pausedMs);
  });
  const endMs = Math.max(
    0,
    ...slots.flatMap((stamps, slot) =>
      stamps.map(
        (stamp) => (slotStartMs[slot] ?? 0) + getZukanStampDurationMs(stamp),
      ),
    ),
  );
  return { slotStartMs, endMs };
}

export type ZukanVerticalSpan = { top: number; bottom: number };

export function joinZukanVerticalSpans(
  spans: readonly ZukanVerticalSpan[],
): ZukanVerticalSpan | null {
  if (spans.length === 0) {
    return null;
  }
  return {
    top: Math.min(...spans.map(({ top }) => top)),
    bottom: Math.max(...spans.map(({ bottom }) => bottom)),
  };
}

export function isZukanSpanInView(
  view: ZukanVerticalSpan,
  target: ZukanVerticalSpan,
  margin = 0,
): boolean {
  return (
    target.top >= view.top + margin && target.bottom <= view.bottom - margin
  );
}

export function isZukanStampTargetVisible(
  view: ZukanVerticalSpan,
  target: ZukanVerticalSpan,
): boolean {
  return isZukanSpanInView(view, target, REVEAL_SCROLL_MARGIN_PX);
}

export function findZukanRevealScrollTop(
  view: ZukanVerticalSpan,
  scrollTop: number,
  target: ZukanVerticalSpan,
): number | null {
  const margin = REVEAL_SCROLL_MARGIN_PX;
  if (isZukanStampTargetVisible(view, target)) {
    return null;
  }
  const fits =
    target.bottom - target.top + margin * 2 <= view.bottom - view.top;
  const offset =
    fits && target.bottom > view.bottom - margin
      ? target.bottom - (view.bottom - margin)
      : target.top - (view.top + margin);
  return Math.max(0, scrollTop + offset);
}

/**
 * 押し始める前に台紙に見せるマスを返す。
 * 開いた問題を番号の順によらず先に押すときは、ほかの変化まで見せようと送ると、最初に押すマスが見えなくなることがあるので、そのマスだけを見せる。
 */
export function listZukanFirstShownIndices(
  indices: readonly number[],
): readonly number[] {
  return indices[0] === Math.min(...indices) ? indices : indices.slice(0, 1);
}

export function findZukanFollowScrollTop(
  view: ZukanVerticalSpan,
  scrollTop: number,
  next: ZukanVerticalSpan,
  rest: ZukanVerticalSpan,
): number | null {
  return isZukanStampTargetVisible(view, next)
    ? null
    : findZukanRevealScrollTop(view, scrollTop, rest);
}

export function getZukanShownProblemStatus(
  problem: ZukanProblem,
  pendingChange: ZukanProblemChange | undefined,
): ZukanProblemStatus {
  return pendingChange === undefined
    ? getZukanProblemStatus(problem)
    : pendingChange.previousStatus;
}

export function countZukanNewlySolved(
  changes: ReadonlyMap<ProblemId, ZukanProblemChange> | undefined,
): number {
  let count = 0;
  for (const { kind } of changes?.values() ?? []) {
    if (kind === "newly-solved") {
      count += 1;
    }
  }
  return count;
}
