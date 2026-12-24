import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import type {
  SlidePuzzleBoard as SlidePuzzleBoardState,
  SlidePuzzleTile,
} from "@/games/slide-puzzle/puzzle/state";
import { SlidePuzzleBoard } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard";
import { SlidePuzzleFrameSpace } from "@/games/slide-puzzle/ui/board/SlidePuzzleFrameSpace";
import { SlidePuzzleGround } from "@/games/slide-puzzle/ui/SlidePuzzleGround";

type HowToPlayBoardSize = "example" | "goal";

type HowToPlayBoardProps = {
  board: SlidePuzzleBoardState;
  size: HowToPlayBoardSize;
  operation: SlidePuzzleOperation | null;
  clearing: boolean;
  hintTile?: SlidePuzzleTile | null;
  tileVerdicts?: ReadonlyMap<SlidePuzzleTile, boolean>;
  onSlideTile?: (cellIndex: number) => void;
  onClearAnimationComplete?: () => void;
};

// SlidePuzzleGround の board-frame の左右の余白に合わせる。
const groundFrameInlinePadding = "1rem";

const sizeStyles = {
  example: {
    width: `calc(min(100cqw, 15rem) - ${groundFrameInlinePadding})`,
  },
  goal: {
    width: `calc(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${groundFrameInlinePadding})`,
  },
} as const satisfies Record<HowToPlayBoardSize, CSSProperties>;

function ignore() {}

function renderVerdict(slides: boolean): ReactNode {
  return (
    <span className="pointer-events-none absolute top-[4.5cqw] right-[4.5cqw] size-[7cqw]">
      <HowToPlayVerdictMark
        verdict={slides ? "allowed" : "disallowed"}
        placement="board-tag"
      />
    </span>
  );
}

function listTileAdornments(
  board: SlidePuzzleBoardState,
  hintTile: SlidePuzzleTile | null,
  tileVerdicts: ReadonlyMap<SlidePuzzleTile, boolean> | undefined,
): ReadonlyMap<SlidePuzzleTile, ReactNode> {
  return new Map(
    board.flatMap((tile) => {
      const verdict = tileVerdicts?.get(tile);
      const hinted = tile === hintTile;
      if (verdict === undefined && !hinted) {
        return [];
      }
      return [
        [
          tile,
          <>
            {hinted ? (
              <HowToPlayPressHint
                frame="inside"
                outline="square"
                pointer="inside-corner"
              />
            ) : null}
            {verdict === undefined ? null : renderVerdict(verdict)}
          </>,
        ] as const,
      ];
    }),
  );
}

export function HowToPlayBoard({
  board,
  size,
  operation,
  clearing,
  hintTile = null,
  tileVerdicts,
  onSlideTile,
  onClearAnimationComplete = ignore,
}: HowToPlayBoardProps) {
  return (
    // 盤面の枠と遊び方の白い面はほぼ同色なので、枠の縁を見せるために地を敷く。
    <SlidePuzzleGround shape="board-frame">
      <div className="aspect-square" style={sizeStyles[size]}>
        <SlidePuzzleFrameSpace>
          <SlidePuzzleBoard
            board={board}
            operation={operation}
            interactionDisabled={onSlideTile === undefined || clearing}
            clearing={clearing}
            tileAdornments={listTileAdornments(board, hintTile, tileVerdicts)}
            onSlideTile={onSlideTile ?? ignore}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        </SlidePuzzleFrameSpace>
      </div>
    </SlidePuzzleGround>
  );
}
