import { type CSSProperties, type ReactNode, useMemo } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import type { LightUpFigureState } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { cn } from "@/lib/utils";

/**
 * 盤面の大きさの決め方。
 * - `goal`: ゴールの盤面。置き場所に合わせて決める。
 * - `example`: 触れる例と巡る順の図。マスを `--light-up-example-cell` の大きさにする。
 * - `inherited`: 数え方の流れのコマ。マスを、図を置く所が決める `--light-up-figure-cell` の大きさにする。
 */
type HowToPlayFigureSize = "goal" | "example" | "inherited";

type HowToPlayFigureProps = {
  figure: LightUpFigureState;
  size: HowToPlayFigureSize;
  /** 渡すと、押せない図として描き、読み上げではこの名前の1枚の絵として伝える。 */
  label?: string;
  /** 光を伸ばす、直前の操作。 */
  operation?: LightUpOperation | null;
  completed?: boolean;
  /** 押す所の手がかりを付けるマス。 */
  hintCell?: number | null;
  /** 手がかりのマスを押す向き。 */
  hintDirection?: LightUpCycleDirection;
  /** 押した所を無彩の枠で囲むマス。数え方の流れで、その前に押した床を示す。 */
  outlinedCell?: number;
  onCycleCell?: (cellIndex: number, direction: LightUpCycleDirection) => void;
  onPlaceCell?: (cellIndex: number, placement: LightUpPlacement) => void;
};

/** 例のマスの大きさ。狭い画面でも、3マスの盤面を2つ横に並べて面に収め、広い画面ではゴールの盤面のマスに近づける。 */
export const lightUpExampleCellClassName =
  "[--light-up-example-cell:44px] lg:[--light-up-example-cell:56px]";

const cellSizeVariables = {
  example: "var(--light-up-example-cell)",
  inherited: "var(--light-up-figure-cell)",
} as const satisfies Record<Exclude<HowToPlayFigureSize, "goal">, string>;

/** ゴールの盤面の両側に付く図面の枠の幅。 */
const GOAL_FRAME_WIDTH_PX = 16;

function getBoardWidth(size: number, cell: string): string {
  return `calc(${size} * ${cell})`;
}

/**
 * ゴールの盤面の幅。広い画面では、見せ直すボタンの段と遊び方の層が盤面の下に置くボタンの段を置き場所の高さから除き、
 * マスを例のマスと同じ物に見える大きさまでにとどめる。
 */
function getGoalBoardWidth(size: number): string {
  return `min(100cqw - ${GOAL_FRAME_WIDTH_PX}px, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${GOAL_FRAME_WIDTH_PX}px - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), ${getBoardWidth(size, "var(--light-up-goal-cell-max, 100cqw)")})`;
}

const goalCellMaxClassName = "lg:[--light-up-goal-cell-max:64px]";

const pressGestures = {
  forward: "press",
  backward: "secondary-press",
} as const;

function renderHint(view: LightUpCellView, direction: LightUpCycleDirection) {
  // 電球や印のある床では、中身を隠さないよう指を右下の角に半分外へ出して置く。床の明るさに合わせて、読める地の手がかりにする。
  return (
    <HowToPlayPressHint
      ground={view.lit ? "light" : "dark"}
      frame="inside"
      outline="square"
      pointer={view.placement === null ? "center" : "outside-corner"}
      gesture={pressGestures[direction]}
    />
  );
}

function renderOutline() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-[8%] border-2 border-(--blueprint-line)"
    />
  );
}

function ignorePress() {}

/**
 * 遊び方の盤面。本番の盤面部品に、本番の判定で求めたマスの見え方を渡して描く。
 * `label` を渡した押せない図は、操作を受け付けず、読み上げでは1枚の絵として伝える。
 * 触れる例では、押す所の手がかりを手がかりのマスに重ねる。
 */
export function HowToPlayFigure({
  figure,
  size,
  label,
  operation = null,
  completed = false,
  hintCell = null,
  hintDirection = "forward",
  outlinedCell,
  onCycleCell = ignorePress,
  onPlaceCell = ignorePress,
}: HowToPlayFigureProps) {
  // 盤面は見え方が変わるたびに直前の操作の動きを流すので、同じ姿で描き直したときに流し直さないよう、見え方を保つ。
  const cells = useMemo(
    () => createLightUpCellViews(figure.board, figure.placements),
    [figure.board, figure.placements],
  );
  const boardSize = figure.board.size;
  const overlays = new Map<number, ReactNode>();
  const hintView = hintCell === null ? undefined : cells[hintCell];
  if (hintCell !== null && hintView !== undefined) {
    overlays.set(hintCell, renderHint(hintView, hintDirection));
  }
  if (outlinedCell !== undefined) {
    overlays.set(outlinedCell, renderOutline());
  }
  const style: CSSProperties = {
    width:
      size === "goal"
        ? getGoalBoardWidth(boardSize)
        : getBoardWidth(boardSize, cellSizeVariables[size]),
  };
  const board = (
    <LightUpBoard
      size={boardSize}
      cells={cells}
      operation={operation}
      completed={completed}
      interactionDisabled={label !== undefined}
      cellOverlays={overlays}
      onCycleCell={onCycleCell}
      onPlaceCell={onPlaceCell}
    />
  );

  const boxClassName = cn(
    "aspect-square shrink-0",
    size === "goal" && goalCellMaxClassName,
  );
  if (label === undefined) {
    return (
      <div className={boxClassName} style={style}>
        {board}
      </div>
    );
  }
  return (
    <div role="img" aria-label={label} className={boxClassName} style={style}>
      <div aria-hidden="true" inert className="size-full">
        {board}
      </div>
    </div>
  );
}
