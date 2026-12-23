import { type ReactNode, useEffect, useState } from "react";

import type { LineConnectLines } from "@/games/line-connect/puzzle/state";
import { prefersReducedMotion } from "@/lib/motion";

type LineConnectTutorialRewindProps = {
  lines: LineConnectLines;
  active: boolean;
  onComplete: () => void;
  children: (lines: LineConnectLines | null) => ReactNode;
};

const REWIND_LINE_MS = 260;

/** ゴールの盤面から、線を後の番号から1本ずつ外して、始まりの盤面へ戻す。 */
export function LineConnectTutorialRewind({
  lines,
  active,
  onComplete,
  children,
}: LineConnectTutorialRewindProps) {
  const [shownCount, setShownCount] = useState(lines.length);

  useEffect(() => {
    if (!active) {
      return;
    }
    if (prefersReducedMotion()) {
      onComplete();
      return;
    }
    const timers = [
      ...lines.map((_, index) =>
        window.setTimeout(
          () => setShownCount(lines.length - 1 - index),
          (index + 1) * REWIND_LINE_MS,
        ),
      ),
      window.setTimeout(onComplete, (lines.length + 1) * REWIND_LINE_MS),
    ];
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
      setShownCount(lines.length);
    };
  }, [active, onComplete, lines]);

  return children(
    active
      ? lines.map((path, line) => (line < shownCount ? path : [[], []]))
      : null,
  );
}

export const _private = { REWIND_LINE_MS };
