import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  findLoopPuzzleTraceHintDot,
  listLoopPuzzleTraceStartDots,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/example-board";
import {
  traceDots,
  traceExample,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/HowToPlayFigure";
import { useTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";

const startDot = traceDots[0];
const endDot = traceDots[4];

function renderDotHint(pointer: "outside-corner" | "none") {
  return (
    <HowToPlayPressHint
      ground="dark"
      frame="edge"
      outline="round"
      pointer={pointer}
    />
  );
}

export function TouchableTraceExample() {
  const touchable = useTouchableExample(traceExample);
  const { session, changed, pressedEdge } = touchable;
  // なぞる手の手がかりなので、押して引いた線では先へ進めない。
  const hintDot =
    pressedEdge !== null && changed
      ? null
      : findLoopPuzzleTraceHintDot(session, traceDots);
  const dotOverlays = new Map<number, ReactNode>();
  if (hintDot !== null) {
    dotOverlays.set(endDot, renderDotHint("none"));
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
