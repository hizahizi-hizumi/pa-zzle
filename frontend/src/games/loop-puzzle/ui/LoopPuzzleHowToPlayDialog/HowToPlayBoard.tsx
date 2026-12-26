import type { ReactNode } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import { getBoardAspectRatio } from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import {
  getBoardWidth,
  spacingClassNames,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import type { LoopPuzzleTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import { cn } from "@/lib/utils";

const playScene = getPlaySceneAttributes(loopPuzzleGroundDesign);

const pressGestures = {
  forward: "press",
  backward: "secondary-press",
} as const satisfies Record<LoopPuzzleCycleDirection, string>;

type HowToPlayBoardProps = {
  touchable: LoopPuzzleTouchableExample;
  hintEdge?: number | null;
  hintDirection?: LoopPuzzleCycleDirection;
  dotOverlays?: ReadonlyMap<number, ReactNode>;
  /** 指で画面を送るのを止める、なぞり始めの杭。押すだけの例では止めない。 */
  touchLockDots?: readonly number[];
};

const noDots: readonly number[] = [];

function ignoreClear() {}

export function HowToPlayBoard({
  touchable: { session, cycleEdge, beginStroke, moveStroke, endStroke },
  hintEdge = null,
  hintDirection = "forward",
  dotOverlays,
  touchLockDots = noDots,
}: HowToPlayBoardProps) {
  const {
    problem: { board },
    puzzleState,
  } = session;
  const edgeOverlays = new Map<number, ReactNode>();
  if (hintEdge !== null) {
    edgeOverlays.set(
      hintEdge,
      // 柵と×を隠さないよう、押す所に物があるときは指を枠の外の角へ出す。
      <HowToPlayPressHint
        ground="light"
        frame="edge"
        outline="round"
        pointer={puzzleState[hintEdge] === null ? "center" : "outside-corner"}
        gesture={pressGestures[hintDirection]}
      />,
    );
  }
  return (
    <div
      {...playScene}
      className={cn("shrink-0", spacingClassNames.example)}
      style={{
        ...playScene.style,
        width: getBoardWidth(board.columns),
        aspectRatio: getBoardAspectRatio(board),
      }}
    >
      <LoopPuzzleBoard
        board={board}
        edgeStates={puzzleState}
        status={inspectLoopPuzzleBoard(board, puzzleState)}
        solved={false}
        clearing={false}
        interactionDisabled={false}
        edgeOverlays={edgeOverlays}
        dotOverlays={dotOverlays}
        touchLockDots={touchLockDots}
        onCycleEdge={cycleEdge}
        onBeginStroke={beginStroke}
        onMoveStroke={moveStroke}
        onEndStroke={endStroke}
        onClearAnimationComplete={ignoreClear}
      />
    </div>
  );
}
