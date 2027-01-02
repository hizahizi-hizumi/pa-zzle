import { type ReactNode, useLayoutEffect, useRef } from "react";

import { RuleClearWipe } from "@/components/RuleClearWipe";
import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import {
  findSlidePuzzleBlankIndex,
  getSlidePuzzleBoardSize,
  getSlidePuzzleColumn,
  getSlidePuzzleRow,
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

const REDUCED_MOTION_CLEAR_HOLD_MS = 900;

/** 空いている所の方へ寄せる。面は縦か横にしか動かないので、離れている分の大きい方の向きにする。 */
function getRefusalDirection(
  board: SlidePuzzleBoardState,
  tileIndex: number,
): { x: number; y: number } {
  const boardSize = getSlidePuzzleBoardSize(board);
  const blankIndex = findSlidePuzzleBlankIndex(board);
  const x =
    getSlidePuzzleColumn(blankIndex, boardSize) -
    getSlidePuzzleColumn(tileIndex, boardSize);
  const y =
    getSlidePuzzleRow(blankIndex, boardSize) -
    getSlidePuzzleRow(tileIndex, boardSize);
  return Math.abs(y) > Math.abs(x)
    ? { x: 0, y: Math.sign(y) }
    : { x: Math.sign(x) || 1, y: 0 };
}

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
      { toward: getRefusalDirection(board, operation.tileIndex) },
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
      <RuleClearWipe
        active={clearing}
        cleared={isSlidePuzzleSolved(board)}
        reducedMotionHoldMs={REDUCED_MOTION_CLEAR_HOLD_MS}
        className="size-full"
        onComplete={onClearAnimationComplete}
      >
        {(cleared) => (
          <SlidePuzzleCells>
            {/* タイルが空白へ滑り込む間も穴が見えたままになるよう、穴はどのマスにも置き、タイルで隠す。完成したら、空白の穴を消して、つながった1枚だけを残す。 */}
            {board.map((tile, cellIndex) =>
              cleared && tile === SLIDE_PUZZLE_BLANK ? null : (
                <SlidePuzzleHole
                  // biome-ignore lint/suspicious/noArrayIndexKey: 穴はタイルではなくマスに属し、並びが変わらない
                  key={cellIndex}
                  cellIndex={cellIndex}
                  boardSize={boardSize}
                  spotlit={spotlitTiles !== null && tile === SLIDE_PUZZLE_BLANK}
                />
              ),
            )}
            {cleared && <SlidePuzzleClosedRing boardSize={boardSize} />}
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
                // 盤面を戻す・別の問題などの置き換えでは、タイル同士が交差して滑らないよう即座に並べ替える。
                slideAnimated={operation !== null}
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
          </SlidePuzzleCells>
        )}
      </RuleClearWipe>
    </div>
  );
}
