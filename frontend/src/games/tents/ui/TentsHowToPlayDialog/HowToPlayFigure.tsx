import { type CSSProperties, type ReactNode, useMemo } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { TentsOperation } from "@/games/tents/play/use-tents-play";
import type { TentsPlacement } from "@/games/tents/puzzle/board";
import type { TentsCycleDirection } from "@/games/tents/puzzle/transitions";
import {
  createTentsBoardView,
  type TentsBoardView,
} from "@/games/tents/session/session";
import {
  getTentsBoardLayout,
  type TentsLineNumbers,
} from "@/games/tents/ui/board/board-geometry";
import { TentsBoard } from "@/games/tents/ui/board/TentsBoard";
import { campColorStyle } from "@/games/tents/ui/camp-colors";
import type { TentsFigureState } from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";
import { tentsGroundDesign } from "@/games/tents/ui/tents-ground-design";
import { playTreeRustleSound } from "@/games/tents/ui/use-tents-sound-effects";
import { cn } from "@/lib/utils";

/** `inherited` のマスの大きさは、図を置く所が `--tents-figure-cell` で決める。 */
type HowToPlayFigureSize = "goal" | "example" | "inherited";

type HowToPlayFigureProps = {
  figure: TentsFigureState;
  size: HowToPlayFigureSize;
  lineNumbers?: TentsLineNumbers;
  /** 渡すと、押せない図として描き、読み上げではこの名前の1枚の絵として伝える。 */
  label?: string;
  completed?: boolean;
  /** 1マスだけの図では、木が無いために赤くなる印を出さない。 */
  violationsShown?: boolean;
  operation?: TentsOperation | null;
  sweepable?: boolean;
  interactionDisabled?: boolean;
  /** 盤面に重ねる物。盤面と同じ大きさの箱の中に描く。 */
  overlay?: ReactNode;
  onCycleCell?: (cellIndex: number, direction: TentsCycleDirection) => void;
  onPlaceCell?: (cellIndex: number, placement: TentsPlacement) => void;
  onSweepGrass?: (sweptCellIndices: readonly number[]) => void;
  onSweepEnd?: () => void;
  onSweepCancel?: () => void;
};

/** 狭い画面でも3マスの盤面を2つ横に並べて面に収め、広い画面ではゴールの盤面のマスに近づける。 */
const exampleCells = {
  hidden: "[--tents-figure-cell:44px] lg:[--tents-figure-cell:56px]",
  shown: "[--tents-figure-cell:34px] lg:[--tents-figure-cell:50px]",
} as const satisfies Record<TentsLineNumbers, string>;

const GOAL_CELL_MAXIMUM_PX = 64;

/** 外の数字の下に敷いた野原が、盤面のまわりに出る幅。 */
const GOAL_MEADOW_PADDING_PX = 10;
const EXAMPLE_MEADOW_PADDING_PX = 4;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
function getGoalBoardWidth(size: number): string {
  const { width, height } = getTentsBoardLayout(size);
  const padding = `${GOAL_MEADOW_PADDING_PX * 2}px`;
  const maxHeight = `min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;
  return `min(100cqw, (${maxHeight} - ${padding}) * ${width / height} + ${padding}, ${width * GOAL_CELL_MAXIMUM_PX}px + ${padding})`;
}

function hideViolations(view: TentsBoardView): TentsBoardView {
  return {
    ...view,
    cells: view.cells.map((cell) => ({ ...cell, violations: [] })),
  };
}

function ignoreInput() {}

export function HowToPlayFigure({
  figure,
  size,
  lineNumbers = "hidden",
  label,
  completed = false,
  violationsShown = true,
  operation = null,
  sweepable = false,
  interactionDisabled = false,
  overlay,
  onCycleCell = ignoreInput,
  onPlaceCell = ignoreInput,
  onSweepGrass = ignoreInput,
  onSweepEnd = ignoreInput,
  onSweepCancel = ignoreInput,
}: HowToPlayFigureProps) {
  const view = useMemo(() => {
    const boardView = createTentsBoardView(figure.board, figure.placements);
    return violationsShown ? boardView : hideViolations(boardView);
  }, [figure.board, figure.placements, violationsShown]);
  const boardSize = figure.board.size;
  const numbered = lineNumbers === "shown";
  const layout = getTentsBoardLayout(boardSize, lineNumbers);
  const meadowPaddingPx =
    size === "goal" ? GOAL_MEADOW_PADDING_PX : EXAMPLE_MEADOW_PADDING_PX;
  const { style: sceneStyle, ...sceneAttributes } =
    getPlaySceneAttributes(tentsGroundDesign);
  const style: CSSProperties = {
    ...sceneStyle,
    ...campColorStyle,
    width:
      size === "goal"
        ? getGoalBoardWidth(boardSize)
        : `calc(${layout.width} * var(--tents-figure-cell)${numbered ? ` + ${meadowPaddingPx * 2}px` : ""})`,
    padding: numbered ? meadowPaddingPx : undefined,
  };
  const boardStyle: CSSProperties = {
    aspectRatio: `${layout.width} / ${layout.height}`,
  };
  const className = cn(
    "relative shrink-0 rounded-lg bg-play-ground",
    size === "example" && exampleCells[lineNumbers],
  );
  const twilight = numbered && completed && (
    <span
      aria-hidden="true"
      data-clear-part="ground-dusk"
      className="absolute inset-0 rounded-lg bg-(--camp-twilight)"
    />
  );
  const board = (
    <TentsBoard
      board={view}
      operation={operation}
      completed={completed}
      lineNumbers={lineNumbers}
      sweepable={sweepable}
      interactionDisabled={interactionDisabled || label !== undefined}
      onCycleCell={onCycleCell}
      onPressTree={playTreeRustleSound}
      onPlaceCell={onPlaceCell}
      onSweepGrass={onSweepGrass}
      onSweepEnd={onSweepEnd}
      onSweepCancel={onSweepCancel}
    />
  );

  if (label === undefined) {
    return (
      <div {...sceneAttributes} className={className} style={style}>
        {twilight}
        <div className="relative" style={boardStyle}>
          {board}
          {overlay}
        </div>
      </div>
    );
  }
  return (
    <div
      {...sceneAttributes}
      role="img"
      aria-label={label}
      className={className}
      style={style}
    >
      {twilight}
      <div aria-hidden="true" inert className="relative" style={boardStyle}>
        {board}
        {overlay}
      </div>
    </div>
  );
}
