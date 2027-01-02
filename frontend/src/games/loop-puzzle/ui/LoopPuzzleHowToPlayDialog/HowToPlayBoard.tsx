import type { ReactNode } from "react";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { pressButtonGestures } from "@/components/how-to-play-press-button";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import { getBoardAspectRatio } from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import {
  getBoardWidth,
  spacingClassNames,
} from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-size";
import type { LoopPuzzleTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";
import { loopPuzzleGroundDesign } from "@/games/loop-puzzle/ui/loop-puzzle-ground-design";
import type { PressButton } from "@/games/press-button";
import { cn } from "@/lib/utils";

const playScene = getPlaySceneAttributes(loopPuzzleGroundDesign);

type HowToPlayBoardProps = {
  touchable: LoopPuzzleTouchableExample;
  hintEdge?: number | null;
  hintButton?: PressButton;
  dotOverlays?: ReadonlyMap<number, ReactNode>;
  /** 指で画面を送るのを止める、なぞり始めの点。押すだけの例では止めない。 */
  touchLockDots?: readonly number[];
};

const noDots: readonly number[] = [];

function ignoreClear() {}

export function HowToPlayBoard({
  touchable: { session, pressEdge, beginStroke, moveStroke, endStroke },
  hintEdge = null,
  hintButton = "primary",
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
      // 線と×を隠さないよう、押す所に物があるときは指を枠の外の角へ出す。
      <HowToPlayPressHint
        frame="edge"
        outline="round"
        pointer={puzzleState[hintEdge] === null ? "center" : "outside-corner"}
        gesture={pressButtonGestures[hintButton]}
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
        onPressEdge={pressEdge}
        onBeginStroke={beginStroke}
        onMoveStroke={moveStroke}
        onEndStroke={endStroke}
        onClearAnimationComplete={ignoreClear}
      />
    </div>
  );
}
