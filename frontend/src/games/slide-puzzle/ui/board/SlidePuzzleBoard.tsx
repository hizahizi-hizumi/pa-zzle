import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";

import { TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE } from "@/components/TutorialSpotlight";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import {
  getSlidePuzzleBoardSize,
  SLIDE_PUZZLE_BLANK,
  type SlidePuzzleBoard as SlidePuzzleBoardState,
  type SlidePuzzleTile as SlidePuzzleTileNumber,
} from "@/games/slide-puzzle/puzzle/state";
import {
  CLEAR_WAVE_DURATION_MS,
  clearWaveKeyframes,
  getClearWaveTileDelayMs,
} from "@/games/slide-puzzle/ui/board/clear-wave";
import { SlidePuzzleBlankSpotlight } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard/SlidePuzzleBlankSpotlight";
import { SlidePuzzleTile } from "@/games/slide-puzzle/ui/board/SlidePuzzleBoard/SlidePuzzleTile";
import type { SlidePuzzleTileCue } from "@/games/slide-puzzle/ui/board/tile-cue";
import { getTrayStyle } from "@/games/slide-puzzle/ui/prototype/WorldTray";
import {
  slideDurationMsByWorld,
  useWorld,
  type World,
} from "@/games/slide-puzzle/ui/prototype/world";
import {
  MOTION_EASING,
  playAnimations,
  playRejectionShake,
  type RejectionShakeTiming,
} from "@/lib/motion";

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

const CLEAR_HOLD_MS = 240;

const invalidTileShakeTiming: RejectionShakeTiming = {
  durationMs: 220,
  easing: "ease-out",
};

const invalidTileShakeKeyframes: Keyframe[] = [
  { transform: "translateX(0)" },
  { transform: "translateX(-5%)" },
  { transform: "translateX(5%)" },
  { transform: "translateX(-2.5%)" },
  { transform: "translateX(0)" },
];

// 隙間なく詰まったタイルが隣へ食い込まないよう、試作では揺れを隙間の幅に収めて明るさでも返し、完成の波は沈ませる。
function createJammedTileShakeKeyframes(world: World): Keyframe[] {
  const filter = `brightness(${world === "urushi" ? 1.7 : 0.86})`;
  return [
    { transform: "translateX(0)" },
    { transform: "translateX(-1.5%)", filter },
    { transform: "translateX(1.5%)", filter },
    { transform: "translateX(-1.5%)", filter },
    { transform: "translateX(0)" },
  ];
}

const pressedClearWaveKeyframes: Keyframe[] = [
  { transform: "scale(1)" },
  { transform: "scale(0.94)", offset: 0.4 },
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
  const world = useWorld();
  const boardSize = getSlidePuzzleBoardSize(board);
  const tileCount = board.length - 1;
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
      world === "current"
        ? invalidTileShakeKeyframes
        : createJammedTileShakeKeyframes(world),
      invalidTileShakeTiming,
    );
  }, [board, operation, world]);

  useEffect(() => {
    if (!clearing) {
      return;
    }

    const facesInTileOrder = Array.from({ length: tileCount }, (_, index) =>
      tileFaceRefs.current.get(index + 1),
    );
    return playAnimations({
      animate: () => animateClearWave(facesInTileOrder, world),
      completion: { type: "after-animations", holdMs: CLEAR_HOLD_MS },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: onClearAnimationComplete,
    });
  }, [clearing, onClearAnimationComplete, tileCount, world]);

  return (
    <div
      role="group"
      aria-label="盤面"
      {...(spotlitTiles !== null && {
        [TUTORIAL_SPOTLIGHT_AREA_ATTRIBUTE]: "",
      })}
      className="@container size-full rounded-[1rem] bg-muted p-[1%]"
      style={world === "current" ? undefined : getTrayStyle(world)}
    >
      <div className="relative size-full">
        {spotlitTiles !== null && (
          <SlidePuzzleBlankSpotlight
            cellIndex={board.indexOf(SLIDE_PUZZLE_BLANK)}
            boardSize={boardSize}
          />
        )}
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
      </div>
    </div>
  );
}

function animateClearWave(
  elements: readonly (HTMLElement | undefined)[],
  world: World,
): Animation[] {
  return elements.flatMap(
    (element, order) =>
      element?.animate?.(
        world === "current" ? clearWaveKeyframes : pressedClearWaveKeyframes,
        {
          duration: CLEAR_WAVE_DURATION_MS,
          delay:
            getClearWaveTileDelayMs(order) +
            slideDurationMsByWorld[world] -
            slideDurationMsByWorld.current,
          easing: MOTION_EASING.celebrate,
        },
      ) ?? [],
  );
}
