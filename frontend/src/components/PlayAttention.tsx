import { type ReactNode, useLayoutEffect, useRef } from "react";

import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";

type PlayAttentionProps = {
  /** 変わるたびに、中身へ目を向けさせる動きを1度付ける。 */
  attentionId: number | undefined;
  children: ReactNode;
};

/**
 * 盤の上で操作が弾かれた動きと同時に始め、両方を見比べられる長さにする。
 * 共通UIの状態の切り替えではなく、ゲームで起きたことのわけを知らせる動きなので、共通UIの遷移時間より長くする。
 */
const ATTENTION_MS = 320;

const attentionKeyframes = {
  grow: [
    { transform: "scale(1)" },
    { transform: "scale(1.25)", offset: 0.35 },
    { transform: "scale(1)" },
  ],
  blink: [{ opacity: 1 }, { opacity: 0.3, offset: 0.35 }, { opacity: 1 }],
} as const satisfies Record<string, readonly Keyframe[]>;

export function PlayAttention({ attentionId, children }: PlayAttentionProps) {
  const contentRef = useRef<HTMLSpanElement>(null);
  const shownAttentionIdRef = useRef(attentionId);

  useLayoutEffect(() => {
    if (shownAttentionIdRef.current === attentionId) {
      return;
    }
    shownAttentionIdRef.current = attentionId;
    if (attentionId !== undefined) {
      contentRef.current?.animate?.(
        [...attentionKeyframes[prefersReducedMotion() ? "blink" : "grow"]],
        { duration: ATTENTION_MS, easing: MOTION_EASING.standard },
      );
    }
  }, [attentionId]);

  return (
    <span ref={contentRef} className="inline-flex">
      {children}
    </span>
  );
}
