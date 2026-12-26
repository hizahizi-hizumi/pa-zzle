import { type CSSProperties, type ReactNode, useMemo } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { LightUpOperation } from "@/games/light-up/play/use-light-up-play";
import type { LightUpPlacement } from "@/games/light-up/puzzle/board";
import type { LightUpCycleDirection } from "@/games/light-up/puzzle/transitions";
import {
  createLightUpCellViews,
  type LightUpCellView,
} from "@/games/light-up/session/session";
import { LightUpBoard } from "@/games/light-up/ui/board/LightUpBoard";
import type { LightUpFigureState } from "@/games/light-up/ui/LightUpHowToPlayDialog/figure-boards";
import { lightUpGroundDesign } from "@/games/light-up/ui/light-up-ground-design";
import { cn } from "@/lib/utils";

/** `inherited` のマスの大きさは、図を置く所が `--light-up-figure-cell` で決める。 */
type HowToPlayFigureSize = "goal" | "example" | "inherited";

type HowToPlayFigureProps = {
  figure: LightUpFigureState;
  size: HowToPlayFigureSize;
  /** 渡すと、押せない図として描き、読み上げではこの名前の1枚の絵として伝える。 */
  label?: string;
  operation?: LightUpOperation | null;
  completed?: boolean;
  hintCell?: number | null;
  hintDirection?: LightUpCycleDirection;
  outlinedCell?: number;
  onCycleCell?: (cellIndex: number, direction: LightUpCycleDirection) => void;
  onPlaceCell?: (cellIndex: number, placement: LightUpPlacement) => void;
};

/** 狭い画面では3マスの盤面を2つ横に並べて面に収め、広い画面ではゴールの盤面のマスに近づける。 */
export const lightUpExampleCellClassName =
  "[--light-up-example-cell:44px] lg:[--light-up-example-cell:56px]";

const cellSizeVariables = {
  example: "var(--light-up-example-cell)",
  inherited: "var(--light-up-figure-cell)",
} as const satisfies Record<Exclude<HowToPlayFigureSize, "goal">, string>;

// Tailwind がクラス名を静的に読めるよう、地の `shadow-[…]` と、地の場所を空ける `p-2` には同じ幅を直に書く。
const GOAL_GROUND_MARGIN_PX = 8;

/** 盤面の両側に付く 8px の地の合計。 */
const GOAL_GROUND_WIDTH_PX = GOAL_GROUND_MARGIN_PX * 2;

const groundClassNames = {
  goal: "shadow-[0_0_0_8px_var(--play-ground-color)]",
  example: "shadow-[0_0_0_4px_var(--play-ground-color)]",
  inherited: "shadow-[0_0_0_4px_var(--play-ground-color)]",
} as const satisfies Record<HowToPlayFigureSize, string>;

function getBoardWidth(size: number, cell: string): string {
  return `calc(${size} * ${cell})`;
}

/**
 * 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。
 * 広い画面では、マスを例のマスと同じ物に見える大きさまでにとどめる。
 */
function getGoalBoardWidth(size: number): string {
  return `min(100cqw - ${GOAL_GROUND_WIDTH_PX}px, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${GOAL_GROUND_WIDTH_PX}px - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), ${getBoardWidth(size, "var(--light-up-goal-cell-max, 100cqw)")})`;
}

const goalCellMaxClassName = "lg:[--light-up-goal-cell-max:64px]";

const pressGestures = {
  forward: "press",
  backward: "secondary-press",
} as const;

function renderHint(view: LightUpCellView, direction: LightUpCycleDirection) {
  // カメラや印のある床では、中身を隠さないよう指を右下の角に半分外へ出して置く。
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
      className="pointer-events-none absolute inset-[8%] border-2 border-play-line border-dashed"
    />
  );
}

function ignorePress() {}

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
  const scene = getPlaySceneAttributes(lightUpGroundDesign);
  const style: CSSProperties = {
    ...scene.style,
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
    "aspect-square shrink-0 bg-play-ground",
    groundClassNames[size],
    size === "goal" && goalCellMaxClassName,
  );
  if (label === undefined) {
    return (
      <div {...scene} className={boxClassName} style={style}>
        {board}
      </div>
    );
  }
  return (
    <div
      {...scene}
      role="img"
      aria-label={label}
      className={boxClassName}
      style={style}
    >
      <div aria-hidden="true" inert className="size-full">
        {board}
      </div>
    </div>
  );
}
