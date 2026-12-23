import { type ReactNode, useEffect } from "react";

type PackingPuzzleClearAnimationProps = {
  active: boolean;
  onComplete: () => void;
  children: ReactNode;
};

/** 詰め終わった盤面をすぐ隠さず、見届けられるだけ見せる。 */
export const FILLED_FRAME_HOLD_MS = 900;

export function PackingPuzzleClearAnimation({
  active,
  onComplete,
  children,
}: PackingPuzzleClearAnimationProps) {
  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = window.setTimeout(onComplete, FILLED_FRAME_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [active, onComplete]);

  return <div className="size-full">{children}</div>;
}
