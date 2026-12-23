import { type ReactNode, useState } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  findLoopPuzzleTraceHintDot,
  findLoopPuzzleTraceReturnHintDot,
  listLoopPuzzleTraceStartDots,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import {
  traceDots,
  traceExample,
  traceReturnDot,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayBoard";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";

const startDot = traceDots[0];
const endDot = traceDots[4];

function renderDotHint(pointer: "outside-corner" | "none") {
  return (
    <HowToPlayPressHint
      ground="light"
      frame="edge"
      outline="round"
      pointer={pointer}
    />
  );
}

export function TouchableTraceExample() {
  const touchable = useTouchableExample(traceExample);
  const { session, changed, pressedEdge } = touchable;
  const tracedToEnd =
    session.activeStroke?.stroke.dots.length === traceDots.length &&
    findLoopPuzzleTraceReturnHintDot(session, traceDots, traceReturnDot) !==
      null;
  // 途中の点にいるだけでは、進んでいるのか戻っているのか分からないので、終わりに着いたことを覚える。
  const [returning, setReturning] = useState(false);
  if (tracedToEnd && !returning) {
    setReturning(true);
  } else if (returning && !changed && session.activeStroke === null) {
    setReturning(false);
  }

  function findHintDot(): number | null {
    if (returning) {
      return findLoopPuzzleTraceReturnHintDot(
        session,
        traceDots,
        traceReturnDot,
      );
    }
    // なぞる手の手がかりなので、押して立てた柵では先へ進めない。
    return pressedEdge !== null && changed
      ? null
      : findLoopPuzzleTraceHintDot(session, traceDots);
  }

  const hintDot = findHintDot();
  const dotOverlays = new Map<number, ReactNode>();
  if (hintDot !== null) {
    dotOverlays.set(returning ? traceReturnDot : endDot, renderDotHint("none"));
    dotOverlays.set(hintDot, renderDotHint("outside-corner"));
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayBoard
          touchable={touchable}
          dotOverlays={dotOverlays}
          touchLockDots={listLoopPuzzleTraceStartDots(
            traceExample.board,
            session.puzzleState,
            startDot,
          )}
        />
      }
    />
  );
}
