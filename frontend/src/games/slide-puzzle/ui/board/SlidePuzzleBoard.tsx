import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  getTutorialSpotlightAreaColorStyle,
  TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE,
} from "@/components/TutorialSpotlight";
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
import { playRejectionShake, type RejectionShakeTiming } from "@/lib/motion";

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

const invalidTileShakeTiming: RejectionShakeTiming = {
  durationMs: 220,
  easing: "ease-out",
};

// 隣のタイルとの隙間は細いので、縮めて空けた分の中で揺らし、隣へ食い込ませない。
const invalidTileShakeKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "translateX(-2.5%) scale(0.94)" },
  { transform: "translateX(2.5%) scale(0.94)" },
  { transform: "translateX(-1.5%) scale(0.96)" },
  { transform: "scale(1)" },
];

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
    playRejectionShake(
      tile === undefined ? undefined : tileFaceRefs.current.get(tile),
      invalidTileShakeKeyframes,
      invalidTileShakeTiming,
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
        // 覆ったタイルを、背景より暗くして、盤面の形と空白を見分けられるようにする。
        ...(spotlitTiles !== null &&
          getTutorialSpotlightAreaColorStyle("var(--play-recess)")),
      }}
      className="mx-auto aspect-square"
    >
      <SlidePuzzleCells>
        {/* タイルが空白へ滑り込む間も穴が見えたままになるよう、穴はどのマスにも置き、タイルで隠す。 */}
        {board.map((tile, cellIndex) => (
          <SlidePuzzleHole
            // biome-ignore lint/suspicious/noArrayIndexKey: 穴はタイルではなくマスに属し、並びが変わらない
            key={cellIndex}
            cellIndex={cellIndex}
            boardSize={boardSize}
            blank={tile === SLIDE_PUZZLE_BLANK}
            spotlit={spotlitTiles !== null && tile === SLIDE_PUZZLE_BLANK}
            slideAnimated={operation !== null}
          />
        ))}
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
        {isSlidePuzzleSolved(board) && (
          <SlidePuzzleClosedRing
            boardSize={boardSize}
            clearing={clearing}
            onClearAnimationComplete={onClearAnimationComplete}
          />
        )}
      </SlidePuzzleCells>
    </div>
  );
}
