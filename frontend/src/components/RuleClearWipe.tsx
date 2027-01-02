import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  playWipe,
  RULE_CLEAR_HOLD_MS,
  RULE_CLEAR_LEAD_MS,
  RULE_CLEAR_MS,
} from "@/games/rule-motion";
import { playAnimations, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type RuleClearWipeProps = {
  active: boolean;
  /** 完成の姿で見せるか。演出が終わった後も続ける。 */
  cleared: boolean;
  reducedMotionHoldMs?: number;
  className?: string;
  onComplete: () => void;
  /** 盤を、途中の姿か完成の姿で描く。演出の間は両方を重ねて描く。 */
  children: (cleared: boolean) => ReactNode;
};

/** 盤の外枠の線と、縁からはみ出す絵を切らないように広げる幅。 */
const BLEED_PX = 8;
/** 2つの姿の境目に、後ろの背景が細く透けないよう、前の姿を残して重ねる幅。 */
const SEAM_OVERLAP_PX = 1;

function getLayerBox({ offsetWidth, offsetHeight }: HTMLElement) {
  return {
    left: -BLEED_PX,
    top: -BLEED_PX,
    width: offsetWidth + BLEED_PX * 2,
    height: offsetHeight + BLEED_PX * 2,
  };
}

/** 盤の端から端まで境目が1回通り、通った所から完成の姿に替わる。 */
export function RuleClearWipe({
  active,
  cleared,
  reducedMotionHoldMs = 0,
  className,
  onComplete,
  children,
}: RuleClearWipeProps) {
  const beforeRef = useRef<HTMLDivElement>(null);
  const afterRef = useRef<HTMLDivElement>(null);
  const wiping = active && !prefersReducedMotion();
  const layers = wiping ? [false, true] : [active || cleared];

  useLayoutEffect(() => {
    if (!active) {
      return;
    }
    return playAnimations({
      animate() {
        const before = beforeRef.current;
        const after = afterRef.current;
        if (before === null || after === null) {
          return [];
        }
        const box = getLayerBox(before);
        const timing = {
          durationMs: RULE_CLEAR_MS,
          delayMs: RULE_CLEAR_LEAD_MS,
          fill: "both",
        } as const;
        return [
          playWipe(after, { ...timing, box }),
          playWipe(before, {
            ...timing,
            disappear: true,
            box: { ...box, left: box.left - SEAM_OVERLAP_PX },
          }),
        ].filter((animation) => animation !== null);
      },
      completion: { type: "after-animations", holdMs: RULE_CLEAR_HOLD_MS },
      reducedMotionHoldMs,
      unanimatedHoldMs: 0,
      onFinished: onComplete,
    });
  }, [active, reducedMotionHoldMs, onComplete]);

  return (
    <div className={cn("relative", className)}>
      {layers.map((showsCleared) => {
        const overlaid = wiping && showsCleared;
        return (
          // 演出の後は、重ねて描いた完成の姿をそのまま残す。描き直すと、替わった物がもう一度動く。
          <div
            key={showsCleared ? "after" : "before"}
            ref={showsCleared ? afterRef : beforeRef}
            data-clear-layer=""
            data-cleared={showsCleared || undefined}
            aria-hidden={overlaid || undefined}
            inert={overlaid}
            className={cn(
              "group/clear",
              overlaid ? "absolute inset-0" : "relative",
              className,
            )}
          >
            {children(showsCleared)}
          </div>
        );
      })}
    </div>
  );
}

/** 演出を最後の姿まで飛ばす。飛ばした後も、完成の姿を見せる間は置く。 */
export function skipRuleClearWipe(container: Element | null): void {
  for (const layer of container?.querySelectorAll("[data-clear-layer]") ?? []) {
    for (const animation of layer.getAnimations?.() ?? []) {
      animation.finish();
    }
  }
}
