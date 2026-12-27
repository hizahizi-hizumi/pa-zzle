import type { ReactNode, Ref } from "react";

import { TutorialCue } from "@/components/TutorialCue";
import { TutorialSpotlight } from "@/components/TutorialSpotlight";
import {
  getSlidePuzzleColumn,
  getSlidePuzzleRow,
  type SlidePuzzleBoardSize,
  type SlidePuzzleTile as SlidePuzzleTileNumber,
} from "@/games/slide-puzzle/puzzle/state";
import { SlidePuzzleTileFace } from "@/games/slide-puzzle/ui/board/SlidePuzzleTileFace";
import {
  TILE_SLIDE_DURATION_MS,
  TILE_SLIDE_EASING,
} from "@/games/slide-puzzle/ui/board/slide-motion";
import type { SlidePuzzleTileCue } from "@/games/slide-puzzle/ui/board/tile-cue";

export const tileSizeClassByBoardSize: Record<SlidePuzzleBoardSize, string> = {
  // 1/3 は割り切れず、整数の px のはずの一辺が切り捨てで縮むので、わずかに足す。
  3: "size-[calc(100%/3+0.01px)]",
  4: "size-1/4",
  5: "size-1/5",
};

export const tileFaceShapeClassName = "inset-(--tile-gap) rounded-md";

// 印の外側の白い縁がタイルからはみ出すと、覆いの内と外で色が分かれるので、縁の分だけ内側に置く。
const cuePlacementClassName =
  "pointer-events-none absolute inset-[calc(var(--tile-gap)+2px)] rounded-md";

type SlidePuzzleTileProps = {
  tile: SlidePuzzleTileNumber;
  cellIndex: number;
  boardSize: SlidePuzzleBoardSize;
  disabled: boolean;
  cue: SlidePuzzleTileCue | undefined;
  spotlit: boolean;
  adornment: ReactNode;
  slideAnimated: boolean;
  faceRef: Ref<HTMLSpanElement>;
  onPress: (cellIndex: number) => void;
};

export function SlidePuzzleTile({
  tile,
  cellIndex,
  boardSize,
  disabled,
  cue,
  spotlit,
  adornment,
  slideAnimated,
  faceRef,
  onPress,
}: SlidePuzzleTileProps) {
  const row = getSlidePuzzleRow(cellIndex, boardSize);
  const column = getSlidePuzzleColumn(cellIndex, boardSize);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onPress(cellIndex)}
      className={`group absolute top-0 left-0 ${tileSizeClassByBoardSize[boardSize]} cursor-pointer touch-manipulation select-none p-(--tile-gap) outline-none [-webkit-tap-highlight-color:transparent] ${
        slideAnimated
          ? "transition-transform motion-reduce:transition-none"
          : ""
      } ${
        // 縮んでくる印と指がタイルの外へ出る間、隣のタイルに隠れないようにする。
        cue ? "z-1" : ""
      }`}
      style={{
        transform: `translate(${column * 100}%, ${row * 100}%)`,
        ...(slideAnimated && {
          transitionDuration: `${TILE_SLIDE_DURATION_MS}ms`,
          transitionTimingFunction: TILE_SLIDE_EASING,
        }),
      }}
    >
      <SlidePuzzleTileFace tile={tile} boardSize={boardSize} ref={faceRef}>
        {adornment}
      </SlidePuzzleTileFace>
      <TutorialSpotlight active={spotlit} className={tileFaceShapeClassName} />
      {cue?.kind === "landed" && (
        <span
          aria-hidden="true"
          data-tile-cue={cue.kind}
          className={cuePlacementClassName}
        >
          <TutorialCue kind="acknowledgement" id={cue.id} />
        </span>
      )}
      {(cue?.kind === "hint" || cue?.kind === "recall") && (
        <span
          aria-hidden="true"
          data-tile-cue="hint"
          className={cuePlacementClassName}
        >
          {cue.pointed ? (
            // 隣のタイルとの隙間は細いので、指は下のタイルではなく、押すタイルの中を指す。
            <TutorialCue
              kind="pointer"
              placement="center"
              recallId={cue.kind === "recall" ? cue.id : null}
            />
          ) : (
            <TutorialCue
              kind="mark"
              recallId={cue.kind === "recall" ? cue.id : null}
            />
          )}
        </span>
      )}
    </button>
  );
}
