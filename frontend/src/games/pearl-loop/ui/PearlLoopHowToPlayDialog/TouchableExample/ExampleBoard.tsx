import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { listPearlLoopErasingEdges } from "@/games/pearl-loop/session/session";
import { BOARD_MARGIN } from "@/games/pearl-loop/ui/board/board-geometry";
import { PearlLoopBoard } from "@/games/pearl-loop/ui/board/PearlLoopBoard";
import {
  findPearlLoopExampleHint,
  getPearlLoopExampleStatus,
  listPearlLoopExampleScrollLockedCells,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/example-board";
import {
  getPearlLoopFigureBoxStyle,
  pearlLoopExampleCellClassName,
} from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/figure-size";
import { getPearlLoopHintPlacement } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/TouchableExample/hint-placement";
import type { PearlLoopTouchableExample } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type ExampleBoardProps = { touchable: PearlLoopTouchableExample };

function toFigureLength(cells: number): string {
  return `calc(var(--pearl-loop-figure-cell) * ${cells})`;
}

export function ExampleBoard({ touchable }: ExampleBoardProps) {
  const { example, stage } = touchable;
  const { board } = example.definition;
  const hint = findPearlLoopExampleHint(example);

  function renderHint() {
    if (hint === null) {
      return null;
    }
    const { center, width, height, outline, pointer, corner } =
      getPearlLoopHintPlacement(board, hint);
    return (
      <span
        aria-hidden="true"
        data-hint={hint.kind}
        className="pointer-events-none absolute -translate-1/2"
        style={
          {
            left: toFigureLength(center.x + BOARD_MARGIN),
            top: toFigureLength(center.y + BOARD_MARGIN),
            width: toFigureLength(width),
            height: toFigureLength(height),
            "--how-to-play-unit": "var(--pearl-loop-figure-cell)",
          } as CSSProperties
        }
      >
        <HowToPlayPressHint
          frame="edge"
          outline={outline}
          pointer={pointer}
          corner={corner}
          ground="light"
        />
      </span>
    );
  }

  return (
    <div
      className={cn("relative shrink-0", pearlLoopExampleCellClassName)}
      style={getPearlLoopFigureBoxStyle(board)}
    >
      {/* 盤の外まで広げた押せる範囲を、隣の例と元に戻すボタンに重ねないために切り取る。 */}
      <div className="size-full overflow-clip rounded-md">
        <PearlLoopBoard
          board={board}
          edgeStates={example.session.puzzleState}
          status={getPearlLoopExampleStatus(example)}
          stage={stage}
          erasingEdges={listPearlLoopErasingEdges(example.session)}
          animatesLooseThread={!example.looseThreadAtRest}
          scrollLockedCells={listPearlLoopExampleScrollLockedCells(example)}
          interactionDisabled={stage !== "playing"}
          onTapEdge={touchable.tapEdge}
          onCycleEdge={touchable.cycleEdge}
          onBeginStroke={touchable.beginStroke}
          onMoveStroke={touchable.moveStroke}
          onEndStroke={touchable.endStroke}
          onCancelStroke={touchable.cancelStroke}
          onClearAnimationComplete={touchable.completeClearAnimation}
        />
      </div>
      {renderHint()}
    </div>
  );
}
