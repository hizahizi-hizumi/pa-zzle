import { useEffect, useState } from "react";

import { VIOLATION_MARK_DELAY_MS } from "@/games/takuzu/ui/board/violation-mark-timing";
import type {
  TakuzuExampleBoard,
  TakuzuExampleVerdict,
} from "@/games/takuzu/ui/TakuzuHowToPlayDialog/example-board";

export type TakuzuShownVerdict = {
  example: TakuzuExampleBoard;
  verdict: TakuzuExampleVerdict;
};

export function useShownVerdict(
  example: TakuzuExampleBoard,
  verdict: TakuzuExampleVerdict,
): TakuzuShownVerdict {
  const [settled, setSettled] = useState<TakuzuShownVerdict>({
    example,
    verdict,
  });
  const waits = verdict === "disallowed" && settled.verdict !== "disallowed";

  if (!waits && settled.example !== example) {
    setSettled({ example, verdict });
  }

  useEffect(() => {
    if (!waits) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettled({ example, verdict }),
      VIOLATION_MARK_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [waits, example, verdict]);

  return waits ? settled : { example, verdict };
}
