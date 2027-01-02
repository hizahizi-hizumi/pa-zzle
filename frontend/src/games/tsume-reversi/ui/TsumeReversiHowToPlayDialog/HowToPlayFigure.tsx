import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { TsumeReversiOperation } from "@/games/tsume-reversi/play/use-tsume-reversi-play";
import {
  TSUME_REVERSI_BOARD_SIZE,
  type TsumeReversiBoard as TsumeReversiBoardStones,
  type TsumeReversiSide,
} from "@/games/tsume-reversi/puzzle/board";
import { TsumeReversiBoard } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard";
import { TsumeReversiTurnStone } from "@/games/tsume-reversi/ui/TsumeReversiTurnStone";
import { tsumeReversiGroundDesign } from "@/games/tsume-reversi/ui/tsume-reversi-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

type HowToPlayFigureProps = {
  board: TsumeReversiBoardStones;
  size: HowToPlayFigureSize;
  lastPlacedCellIndex?: number | null;
  hintCellIndex?: number | null;
  /** マスに付ける ✓ / ✕。キーはマスの番号。 */
  cellVerdicts?: ReadonlyMap<number, boolean>;
  operation?: TsumeReversiOperation | null;
  passedSide?: TsumeReversiSide | null;
  /** 盤の上に見せる、次に打つ石。渡さなければ、石の置き場所も取らない。 */
  turnSide?: TsumeReversiSide | null;
  remainingWhitesShown?: boolean;
  inputPaused?: boolean;
  /** 渡さなければ、押せない図として描く。 */
  onPressCell?: (cellIndex: number) => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureClassNames = {
  example:
    "[--tsume-reversi-figure-cell:44px] lg:[--tsume-reversi-figure-cell:56px]",
  goal: "box-content lg:[--tsume-reversi-goal-cell-max:72px]",
} as const satisfies Record<HowToPlayFigureSize, string>;

const figureStyles = {
  example: {
    width: `calc(${TSUME_REVERSI_BOARD_SIZE} * var(--tsume-reversi-figure-cell))`,
  },
  goal: {
    width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px, ${TSUME_REVERSI_BOARD_SIZE} * var(--tsume-reversi-goal-cell-max, 100cqw))`,
    padding: GOAL_GROUND_PADDING_PX,
  },
} as const satisfies Record<HowToPlayFigureSize, CSSProperties>;

function ignorePress() {}

function renderOverlay(
  hinted: boolean,
  verdict: boolean | undefined,
): ReactNode {
  return (
    <>
      {hinted && (
        <HowToPlayPressHint
          frame="inside"
          outline="square"
          // 角の内側では、マスの中央の ✓ / ✕ に重なる。
          pointer={verdict === undefined ? "inside-corner" : "outside-corner"}
        />
      )}
      {verdict !== undefined && (
        <span className="pointer-events-none absolute inset-[30%]">
          <HowToPlayVerdictMark
            verdict={verdict ? "allowed" : "disallowed"}
            placement="board-tag"
          />
        </span>
      )}
    </>
  );
}

function listCellOverlays(
  hintCellIndex: number | null,
  cellVerdicts: ReadonlyMap<number, boolean> | undefined,
): ReadonlyMap<number, ReactNode> {
  const cellIndices = new Set(cellVerdicts?.keys());
  if (hintCellIndex !== null) cellIndices.add(hintCellIndex);
  return new Map(
    Array.from(cellIndices, (cellIndex) => [
      cellIndex,
      renderOverlay(cellIndex === hintCellIndex, cellVerdicts?.get(cellIndex)),
    ]),
  );
}

export function HowToPlayFigure({
  board,
  size,
  lastPlacedCellIndex = null,
  hintCellIndex = null,
  cellVerdicts,
  operation = null,
  passedSide = null,
  turnSide,
  remainingWhitesShown = false,
  inputPaused = false,
  onPressCell,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(tsumeReversiGroundDesign);
  return (
    <div
      {...scene}
      className={cn(
        "flex shrink-0 flex-col items-center gap-play-groups",
        figureClassNames[size],
      )}
      style={{ ...scene.style, ...figureStyles[size] }}
    >
      {turnSide !== undefined && (
        <TsumeReversiTurnStone
          side={turnSide}
          passedSide={passedSide}
          operation={operation}
        />
      )}
      <TsumeReversiBoard
        board={board}
        lastPlacedCellIndex={lastPlacedCellIndex}
        interactionDisabled={onPressCell === undefined}
        inputPaused={inputPaused}
        remainingWhitesShown={remainingWhitesShown}
        operation={operation}
        passedSide={passedSide}
        cellOverlays={listCellOverlays(hintCellIndex, cellVerdicts)}
        onPressCell={onPressCell ?? ignorePress}
      />
    </div>
  );
}
