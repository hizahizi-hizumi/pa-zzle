import { type ReactNode, useLayoutEffect, useRef } from "react";

import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import {
  getSlidePuzzleBoardSize,
  isSlidePuzzleSolved,
  SLIDE_PUZZLE_BLANK,
  type SlidePuzzleBoard as SlidePuzzleBoardState,
  type SlidePuzzleTile as SlidePuzzleTileNumber,
} from "@/games/slide-puzzle/puzzle/state";
import { SlidePuzzleClosedRing } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard/SlidePuzzleClosedRing";
import { SlidePuzzleHole } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard/SlidePuzzleHole";
import { SlidePuzzleTile } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard/SlidePuzzleTile";
import {
  SlidePuzzleCells,
  TILE_GAP_PX,
} from "@/games/slide-puzzle/ui/board/SlidePuzzleCells";
import type { SlidePuzzleTileCue } from "@/games/slide-puzzle/ui/board/tile-cue";
import { playRefusalNudge } from "@/lib/motion";

type SlidePuzzleBoardProps = {
  board: SlidePuzzleBoardState;
  operation: SlidePuzzleOperation | null;
  interactionDisabled: boolean;
  clearing: boolean;
  cues?: readonly SlidePuzzleTileCue[];
  spotlitTiles?: readonly SlidePuzzleTileNumber[] | null;
  tileAdornments?: ReadonlyMap<SlidePuzzleTileNumber, ReactNode>;
  onSlideTile: (tileIndex: number) => void;
  onClearAnimationComplete: () => void;
};

export function SlidePuzzleBoard({
  board,
  operation,
  interactionDisabled,
  clearing,
  cues = [],
  spotlitTiles = null,
  tileAdornments,
  onSlideTile,
  onClearAnimationComplete,
}: SlidePuzzleBoardProps) {
  const tileFaceRefs = useRef(new Map<number, HTMLSpanElement>());
  const solved = isSlidePuzzleSolved(board);
  const boardSize = getSlidePuzzleBoardSize(board);
  const tiles = board
    .map((tile, cellIndex) => ({ tile, cellIndex }))
    .filter(({ tile }) => tile !== SLIDE_PUZZLE_BLANK)
    .sort((left, right) => left.tile - right.tile);

  useLayoutEffect(() => {
    if (operation?.type !== "invalid") {
      return;
    }

    const tile = board[operation.tileIndex];
    playRefusalNudge(
      tile === undefined ? undefined : tileFaceRefs.current.get(tile),
    );
  }, [board, operation]);

  return (
    <div
      role="group"
      aria-label="盤面"
      {...(spotlitTiles !== null && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
      })}
      style={{
        // マスの一辺が半端な px だと、画素に丸めたときに隙間の太さが縦と横で変わる。
        width: `calc(round(down, 100% + ${TILE_GAP_PX * 2}px, ${boardSize}px) - ${TILE_GAP_PX * 2}px)`,
      }}
      className="mx-auto aspect-square"
    >
      <SlidePuzzleCells>
        <BoardClearAnimation
          active={clearing}
          onComplete={onClearAnimationComplete}
        >
          {/* 動かせないタイルが寄る間も、その下に穴が見えるよう、穴はどのマスにも置き、タイルで隠す。 */}
          {board.map((tile, cellIndex) => (
            <SlidePuzzleHole
              // biome-ignore lint/suspicious/noArrayIndexKey: 穴はタイルではなくマスに属し、並びが変わらない
              key={cellIndex}
              cellIndex={cellIndex}
              boardSize={boardSize}
              spotlit={spotlitTiles !== null && tile === SLIDE_PUZZLE_BLANK}
              filledIn={solved && tile === SLIDE_PUZZLE_BLANK}
            />
          ))}
          {solved && <SlidePuzzleClosedRing boardSize={boardSize} />}
          {tiles.map(({ tile, cellIndex }) => (
            <SlidePuzzleTile
              key={tile}
              tile={tile}
              cellIndex={cellIndex}
              boardSize={boardSize}
              disabled={interactionDisabled}
              cue={cues.find((cue) => cue.tile === tile)}
              spotlit={spotlitTiles?.includes(tile) ?? false}
              adornment={tileAdornments?.get(tile)}
              faceRef={(element) => {
                if (element) {
                  tileFaceRefs.current.set(tile, element);
                } else {
                  tileFaceRefs.current.delete(tile);
                }
              }}
              onPress={onSlideTile}
            />
          ))}
        </BoardClearAnimation>
      </SlidePuzzleCells>
    </div>
  );
}
