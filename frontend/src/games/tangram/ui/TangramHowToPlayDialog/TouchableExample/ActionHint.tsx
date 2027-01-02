import type { CSSProperties } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  getTangramPieceShape,
  type TangramState,
} from "@/games/tangram/puzzle/board";
import type { TangramAction } from "@/games/tangram/puzzle/transitions";
import {
  type BoardLayout,
  type BoardPoint,
  createPieceFacePath,
  getPieceCenter,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";

type ActionHintProps = {
  layout: BoardLayout;
  puzzleState: TangramState;
  action: TangramAction;
};

/** 押す所を示す四角の一辺。 */
const PRESS_AREA_PX = 30;

/** 影・ピース・手元のどの上でも読めるよう、濃い線の下に明るい線を敷く。 */
const outlineLines = [
  { color: "rgb(255 255 255 / 0.9)", width: 5 },
  { color: "rgb(0 0 0 / 0.72)", width: 2 },
] as const;

/** 押すか運ぶピースか、押すボタンを指で示す。運ぶ手なら、置く先の形も描く。 */
export function ActionHint({ layout, puzzleState, action }: ActionHintProps) {
  const { pieceIndex } = action;
  const pressed: BoardPoint | null =
    action.type === "flip"
      ? layout.flipButton
      : getPieceCenter(layout, puzzleState, pieceIndex);
  if (pressed === null) {
    return null;
  }
  const destination =
    action.type === "drop" ? toBoardPoint(layout, action.center) : null;
  return (
    <span
      data-action-hint={action.type}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
    >
      {destination === null ? null : (
        <svg
          className="absolute size-px overflow-visible fill-none"
          style={{ left: destination.x, top: destination.y }}
        >
          {outlineLines.map(({ color, width }) => (
            <path
              key={color}
              d={createPieceFacePath(
                layout,
                getTangramPieceShape(puzzleState, pieceIndex),
              )}
              stroke={color}
              strokeWidth={width}
              strokeDasharray="5 4"
            />
          ))}
        </svg>
      )}
      <span
        className="absolute -translate-1/2"
        style={
          {
            left: pressed.x,
            top: pressed.y,
            width: PRESS_AREA_PX,
            height: PRESS_AREA_PX,
            "--how-to-play-unit": `${PRESS_AREA_PX}px`,
          } as CSSProperties
        }
      >
        <HowToPlayPressHint
          frame="edge"
          outline={action.type === "flip" ? "round" : "slightly-rounded"}
          pointer="fingertip-on-center"
        />
      </span>
    </span>
  );
}
