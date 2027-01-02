import { useLayoutEffect, useRef } from "react";

import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type PlayMetricProps = {
  label: string;
  value: string;
  /** 値のすぐ後に付ける。`reservedDigits` の幅には含めない。 */
  unit?: string;
  /** 値がこの桁数に満たなくても、この桁数分の幅を取る。桁が増えたときに周りを動かさないため。 */
  reservedDigits?: number;
  /** 変わるたびに、値へ目を向けさせる動きを1度付ける。 */
  attentionId?: number;
};

const ATTENTION_MS = 400;

const attentionKeyframes = {
  grow: [
    { transform: "scale(1)" },
    { transform: "scale(1.35)", offset: 0.35 },
    { transform: "scale(1)" },
  ],
  blink: [{ opacity: 1 }, { opacity: 0.3, offset: 0.35 }, { opacity: 1 }],
} as const satisfies Record<string, readonly Keyframe[]>;

export function PlayMetric({
  label,
  value,
  unit,
  reservedDigits,
  attentionId,
}: PlayMetricProps) {
  const valueRef = useRef<HTMLSpanElement>(null);
  const shownAttentionIdRef = useRef(attentionId);

  useLayoutEffect(() => {
    if (shownAttentionIdRef.current === attentionId) {
      return;
    }
    shownAttentionIdRef.current = attentionId;
    if (attentionId !== undefined) {
      valueRef.current?.animate?.(
        [...attentionKeyframes[prefersReducedMotion() ? "blink" : "grow"]],
        { duration: ATTENTION_MS, easing: MOTION_EASING.standard },
      );
    }
  }, [attentionId]);

  return (
    <span className="flex items-baseline gap-1 whitespace-nowrap">
      <span>{label}</span>
      <span
        ref={valueRef}
        className="flex font-ui font-medium text-foreground/80"
      >
        {/* 等幅の数字なので、`ch`（「0」の幅）で桁の幅そのものを確保できる。 */}
        <span
          className="text-left tabular-nums"
          style={
            reservedDigits === undefined
              ? undefined
              : { minWidth: `${reservedDigits}ch` }
          }
        >
          {value}
        </span>
        {unit}
      </span>
    </span>
  );
}
