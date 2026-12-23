import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { inspectLoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/rules";
import type { LoopPuzzleCycleDirection } from "@/games/loop-puzzle/puzzle/transitions";
import {
  BOARD_MARGIN,
  getBoardAspectRatio,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopPuzzleBoard } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard";
import type { LoopPuzzleFigureState } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/figure-boards";
import type { LoopPuzzleTouchableExample } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog/use-touchable-example";
import { cn } from "@/lib/utils";

type FigureSize = "goal" | "example" | "frame";

/**
 * 点の間隔。`goal` は上限で、置き場所に収まる大きさまで縮む。
 * `example` は、狭い画面で横2マスの盤面を2つ並べて面に収め、ゴールの盤面に近づけた値。
 * `frame` は、狭い画面で3つを矢印とともに1行に収める値。
 */
const spacingClassNames = {
  goal: "[--loop-puzzle-figure-spacing:60px] lg:[--loop-puzzle-figure-spacing:72px]",
  example:
    "[--loop-puzzle-figure-spacing:52px] lg:[--loop-puzzle-figure-spacing:60px]",
  frame:
    "[--loop-puzzle-figure-spacing:44px] lg:[--loop-puzzle-figure-spacing:60px]",
} as const satisfies Record<FigureSize, string>;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalHeightMax = `(100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

function getBoardWidth(columns: number): string {
  return `calc(${columns + BOARD_MARGIN * 2} * var(--loop-puzzle-figure-spacing))`;
}

type StaticFigureProps = {
  figure: LoopPuzzleFigureState;
  size: FigureSize;
  /** 読み上げでは、この名前の1枚の絵として伝える。 */
  label: string;
  solved?: boolean;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

function ignoreFigureOperation() {}

/** 上の辺の両端の点と、そのまわりの余白を収める縦横比。 */
const edgeFrameAspectRatio = (1 + BOARD_MARGIN * 2) / (BOARD_MARGIN * 2);

export function HowToPlayFigure({
  figure: { board, edgeStates },
  size,
  label,
  solved = false,
  clearing = false,
  onClearAnimationComplete = ignoreFigureOperation,
}: StaticFigureProps) {
  const style: CSSProperties = {
    width:
      size === "goal"
        ? `min(100cqw, var(--how-to-play-goal-board-max, 100cqw), ${goalHeightMax} * ${getBoardAspectRatio(board)}, ${getBoardWidth(board.columns)})`
        : getBoardWidth(board.columns),
    aspectRatio: getBoardAspectRatio(board),
  };
  return (
    <div
      role="img"
      aria-label={label}
      className={cn("shrink-0", spacingClassNames[size])}
      style={style}
    >
      <div aria-hidden="true" inert className="size-full">
        <LoopPuzzleBoard
          board={board}
          edgeStates={edgeStates}
          status={inspectLoopPuzzleBoard(board, edgeStates)}
          solved={solved}
          clearing={clearing}
          interactionDisabled
          onCycleEdge={ignoreFigureOperation}
          onBeginStroke={ignoreFigureOperation}
          onMoveStroke={ignoreFigureOperation}
          onEndStroke={ignoreFigureOperation}
          onClearAnimationComplete={onClearAnimationComplete}
        />
      </div>
    </div>
  );
}

/** 1マスの盤面から、上の辺とその両端の点だけを見せる。角の丸みは盤面の板に合わせる。 */
export function HowToPlayEdgeFrame({
  figure,
  label,
  current,
}: Pick<StaticFigureProps, "figure" | "label"> & { current: boolean }) {
  return (
    <span
      className={cn(
        "flex aspect-(--loop-puzzle-frame-ratio) items-start overflow-hidden rounded-[calc(0.12*var(--loop-puzzle-figure-spacing))] outline-2 outline-offset-2",
        spacingClassNames.frame,
        current ? "outline-foreground" : "outline-transparent",
      )}
      style={
        {
          "--loop-puzzle-frame-ratio": edgeFrameAspectRatio,
        } as CSSProperties
      }
    >
      <HowToPlayFigure figure={figure} size="frame" label={label} />
    </span>
  );
}

const pressGestures = {
  forward: "press",
  backward: "secondary-press",
} as const satisfies Record<LoopPuzzleCycleDirection, string>;

type HowToPlayBoardProps = {
  touchable: LoopPuzzleTouchableExample;
  hintEdge?: number | null;
  hintDirection?: LoopPuzzleCycleDirection;
  dotOverlays?: ReadonlyMap<number, ReactNode>;
  /** 指で画面を送るのを止める、なぞり始めの点。押すだけの例では止めない。 */
  touchLockDots?: readonly number[];
};

const noDots: readonly number[] = [];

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
      // 線と×を隠さないよう、押す所に物があるときは指を枠の外の角へ出す。
      <HowToPlayPressHint
        ground="dark"
        frame="edge"
        outline="round"
        pointer={puzzleState[hintEdge] === null ? "center" : "outside-corner"}
        gesture={pressGestures[hintDirection]}
      />,
    );
  }
  return (
    <div
      className={cn("shrink-0", spacingClassNames.example)}
      style={{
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
        onClearAnimationComplete={ignoreFigureOperation}
      />
    </div>
  );
}
