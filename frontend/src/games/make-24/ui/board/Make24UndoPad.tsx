import { useLayoutEffect, useRef } from "react";

import { UndoButton } from "@/components/UndoButton";
import type { Make24Operation } from "@/games/make-24/play/press";
import { workshopColorStyle } from "@/games/make-24/ui/workshop-colors";
import { playRejectionShake } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Make24UndoPadProps = {
  canUndo: boolean;
  /** 札が1枚になり、戻すほかに進めないか。 */
  onlyWayForward: boolean;
  operation: Make24Operation | null;
  onUndo: () => void;
};

const nudgeKeyframes: Keyframe[] = [
  { transform: "translateY(0)" },
  { transform: "translateY(-14%)", offset: 0.4 },
  { transform: "translateY(0)" },
];

export function Make24UndoPad({
  canUndo,
  onlyWayForward,
  operation,
  onUndo,
}: Make24UndoPadProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const nudgedOperationIdRef = useRef(operation?.id ?? null);

  useLayoutEffect(() => {
    if (!operation || nudgedOperationIdRef.current === operation.id) {
      return;
    }
    nudgedOperationIdRef.current = operation.id;
    if (operation.type === "last-card") {
      playRejectionShake(padRef.current, nudgeKeyframes, {
        durationMs: 360,
        easing: "ease-out",
      });
    }
  }, [operation]);

  return (
    <div
      ref={padRef}
      data-only-way-forward={onlyWayForward || undefined}
      style={workshopColorStyle}
      className={cn(
        "flex rounded-full",
        onlyWayForward &&
          "shadow-[0_0_0_4px_var(--workshop-hot-left),0_0_18px_8px_var(--workshop-ember)]",
      )}
    >
      <UndoButton disabled={!canUndo} onUndo={onUndo} />
    </div>
  );
}
