import {
  getMake24IngotRect,
  getMake24MoveTransform,
  type Make24BoardRect,
} from "@/games/make-24/ui/board/board-geometry";
import { MERGE_DURATION_MS } from "@/games/make-24/ui/board/motion/merge-motion";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";

const REPEL_DURATION_MS = 320;
const REPEL_CONTACT_OFFSET = 0.3;
/** 弾かれる地金どうしが当たるまでの時間。不成立の音はここに合わせる。 */
export const REPEL_CONTACT_MS = REPEL_DURATION_MS * REPEL_CONTACT_OFFSET;
const HINT_DURATION_MS = 420;
const HINT_INTERVAL_MS = 50;
const FIT_DURATION_MS = 420;
const BLINK_DURATION_MS = 500;

const repelledKeyframesRatio = { approach: 0.12, recoil: 0.05 } as const;

function findBody(ingot: Element | null): Element | null {
  return ingot?.querySelector("[data-ingot-body]") ?? null;
}

/** 0の地金に当たって弾き返される。動きを減らす設定では、0の地金を一度暗くして示す。 */
export function animateRepelledIngots(
  first: Element | null,
  second: Element | null,
  firstIndex: number,
  secondIndex: number,
): void {
  const firstRect = getMake24IngotRect(firstIndex);
  const secondRect = getMake24IngotRect(secondIndex);
  const timing = { durationMs: REPEL_DURATION_MS, easing: "ease-out" };
  if (prefersReducedMotion()) {
    findBody(second)?.animate?.(
      [{ opacity: 0.35 }, { opacity: 0.35, offset: 0.7 }, { opacity: 1 }],
      { duration: BLINK_DURATION_MS },
    );
    return;
  }
  playRejectionShake(
    findBody(first),
    [
      { transform: "translate(0, 0)" },
      {
        transform: getMake24MoveTransform(
          firstRect,
          secondRect,
          repelledKeyframesRatio.approach,
        ),
        offset: REPEL_CONTACT_OFFSET,
      },
      {
        transform: getMake24MoveTransform(
          firstRect,
          secondRect,
          -repelledKeyframesRatio.recoil,
        ),
        offset: 0.6,
      },
      { transform: "translate(0, 0)" },
    ],
    timing,
  );
  playRejectionShake(
    findBody(second),
    [
      { transform: "translate(0, 0)" },
      { transform: "translate(0, 0)", offset: REPEL_CONTACT_OFFSET },
      {
        transform: getMake24MoveTransform(
          secondRect,
          firstRect,
          -repelledKeyframesRatio.recoil,
        ),
        offset: 0.5,
      },
      { transform: "translate(0, 0)" },
    ],
    timing,
  );
}

/** 記号より先に選ぶものを、地金が順に浮いて縁を焼くことで示す。 */
export function animateSelectableIngots(ingots: readonly Element[]): void {
  for (const [order, ingot] of ingots.entries()) {
    playRejectionShake(
      findBody(ingot),
      [
        { transform: "translateY(0)" },
        { transform: "translateY(-9%)", offset: 0.4 },
        { transform: "translateY(0)" },
      ],
      {
        durationMs: HINT_DURATION_MS,
        easing: "ease-out",
        delayMs: order * HINT_INTERVAL_MS,
      },
    );
    ingot
      .querySelector("[data-ingot-heat]")
      ?.animate?.(
        [{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }],
        { duration: HINT_DURATION_MS },
      );
  }
}

/** 最後の1つが鋳型へ寄り、はまらずに戻る。 */
export function animateUnfitIngot(
  ingot: Element | null,
  rect: Make24BoardRect,
  moldRect: Make24BoardRect,
  { afterMerge }: { afterMerge: boolean },
): void {
  playRejectionShake(
    findBody(ingot),
    [
      { transform: "translate(0, 0)" },
      {
        transform: getMake24MoveTransform(rect, moldRect, 0.16),
        offset: 0.35,
      },
      {
        transform: getMake24MoveTransform(rect, moldRect, 0.13),
        offset: 0.5,
      },
      { transform: "translate(0, 0)" },
    ],
    {
      durationMs: FIT_DURATION_MS,
      easing: MOTION_EASING.standard,
      ...(afterMerge ? { delayMs: MERGE_DURATION_MS } : {}),
    },
  );
}
