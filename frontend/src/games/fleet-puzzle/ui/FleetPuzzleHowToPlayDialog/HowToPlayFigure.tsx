import type { ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type {
  FleetPuzzleLine,
  FleetPuzzlePlacedMark,
} from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import type { FleetPuzzleStroke } from "@/games/fleet-puzzle/puzzle/transitions";
import { CLUE_BAND_WIDTH } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { FleetPuzzleBoard } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard";
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";
import { fleetPuzzleGroundDesign } from "@/games/fleet-puzzle/ui/fleet-puzzle-ground-design";
import { cn } from "@/lib/utils";

/** `inherited` のマスの大きさは、図を置く所が `--fleet-puzzle-figure-cell` で決める。 */
type HowToPlayFigureSize = "goal" | "example" | "inherited";

export type HowToPlayFigureInput = {
  onTraceStroke: (stroke: FleetPuzzleStroke) => void;
  onEndStroke: (stroke: FleetPuzzleStroke) => void;
  onCancelStroke: () => void;
  onPressClue: (line: FleetPuzzleLine) => void;
};

type HowToPlayFigureProps = {
  view: FleetPuzzleBoardView;
  size: HowToPlayFigureSize;
  clueBandShown: boolean;
  fleetListShown?: boolean;
  operation?: FleetPuzzleOperation | null;
  completion?: FleetPuzzleCompletion | null;
  selectedMark?: FleetPuzzlePlacedMark;
  cellOverlays?: ReadonlyMap<number, ReactNode>;
  clueOverlay?: { line: FleetPuzzleLine; overlay: ReactNode } | null;
  touchTraceCells?: readonly number[];
} & (
  | {
      /** 渡すと、押せない図として描き、読み上げではこの名前の1枚の絵として伝える。 */
      label: string;
      input?: undefined;
    }
  | { label?: undefined; input: HowToPlayFigureInput }
);

/** 狭い画面では3マスの盤面を2つ横に並べて面に収め、広い画面ではゴールの盤面のマスに近づける。 */
const exampleCellClassNames = {
  // 7.6 は、3マスと数字の帯の盤面2つ分の幅。
  withClues:
    "[--fleet-puzzle-figure-cell:min(44px,calc((100cqw-32px)/7.6))] lg:[--fleet-puzzle-figure-cell:56px]",
  withoutClues:
    "[--fleet-puzzle-figure-cell:min(48px,calc((100cqw-32px)/6))] lg:[--fleet-puzzle-figure-cell:56px]",
} as const;

const GOAL_GROUND_PADDING_PX = 16;
const GOAL_FLEET_LIST_HEIGHT_PX = 56;
const GOAL_CELL_MAX_PX = 64;

function ignoreInput() {}

const inertInput: HowToPlayFigureInput = {
  onTraceStroke: ignoreInput,
  onEndStroke: ignoreInput,
  onCancelStroke: ignoreInput,
  onPressClue: ignoreInput,
};

/** 見せ直すボタンの段・船の一覧と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
function getGoalWidth(columnCount: number): string {
  return `min(100cqw - ${GOAL_GROUND_PADDING_PX}px, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${GOAL_GROUND_PADDING_PX + GOAL_FLEET_LIST_HEIGHT_PX + HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px), ${columnCount * GOAL_CELL_MAX_PX}px)`;
}

export function HowToPlayFigure({
  view,
  size,
  clueBandShown,
  fleetListShown = false,
  operation = null,
  completion = null,
  selectedMark = "ship",
  cellOverlays,
  clueOverlay = null,
  touchTraceCells = [],
  label,
  input = inertInput,
}: HowToPlayFigureProps) {
  const columnCount = view.size + (clueBandShown ? CLUE_BAND_WIDTH : 0);
  const content = (
    <>
      <div className="aspect-square w-full">
        <FleetPuzzleBoard
          view={view}
          operation={operation}
          completion={completion}
          selectedMark={selectedMark}
          interactionDisabled={label !== undefined}
          cellOverlays={cellOverlays}
          clueOverlay={clueOverlay}
          clueBandHidden={!clueBandShown}
          touchTraceCells={touchTraceCells}
          {...input}
        />
      </div>
      {fleetListShown ? <FleetPuzzleFleetList fleet={view.fleet} /> : null}
    </>
  );
  const boxClassName = cn(
    "shrink-0 [--fleet-puzzle-board-margin:0px]",
    size === "example" &&
      exampleCellClassNames[clueBandShown ? "withClues" : "withoutClues"],
  );
  const playScene = getPlaySceneAttributes(fleetPuzzleGroundDesign);
  const style = {
    ...playScene.style,
    width:
      size === "goal"
        ? getGoalWidth(columnCount)
        : `calc(var(--fleet-puzzle-figure-cell) * ${columnCount})`,
  };
  if (label === undefined) {
    return (
      <div {...playScene} className={boxClassName} style={style}>
        {content}
      </div>
    );
  }
  return (
    <div
      {...playScene}
      role="img"
      aria-label={label}
      className={boxClassName}
      style={style}
    >
      <div aria-hidden="true" inert>
        {content}
      </div>
    </div>
  );
}
