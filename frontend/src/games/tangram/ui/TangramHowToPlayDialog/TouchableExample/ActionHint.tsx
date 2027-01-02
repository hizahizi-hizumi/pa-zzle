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
  getPieceCenter,
  toBoardPoint,
} from "@/games/tangram/ui/board/board-geometry";
import { CarryHint } from "@/games/tangram/ui/TangramHowToPlayDialog/TouchableExample/ActionHint/CarryHint";
import { cn } from "@/lib/utils";

type ActionHintProps = {
  layout: BoardLayout;
  puzzleState: TangramState;
  action: TangramAction;
  /** ピースが動いた後に出すか。着くのを待ってから出す。 */
  settling: boolean;
};

/** 押す所を示す枠の大きさと、指の置き方。裏返すボタンでは、絵を隠さないよう指を縁の外に出す。 */
const pressHints = {
  piece: {
    sizePx: 30,
    outline: "slightly-rounded",
    pointer: "fingertip-on-center",
  },
  flipButton: { sizePx: 44, outline: "round", pointer: "outside-corner" },
} as const;

/** 押すか運ぶピースか、押すボタンを指で示す。運ぶ手なら、置く先の形と、そこへ向かう矢印も添える。 */
export function ActionHint({
  layout,
  puzzleState,
  action,
  settling,
}: ActionHintProps) {
  const { pieceIndex } = action;
  const pressed: BoardPoint | null =
    action.type === "flip"
      ? layout.flipButton
      : getPieceCenter(layout, puzzleState, pieceIndex);
  if (pressed === null) {
    return null;
  }
  const { sizePx, outline, pointer } =
    pressHints[action.type === "flip" ? "flipButton" : "piece"];
  return (
    <span
      data-action-hint={action.type}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-10",
        settling &&
          "animate-in fill-mode-backwards fade-in-0 delay-300 duration-(--duration-fast)",
      )}
    >
      {action.type === "drop" && (
        <CarryHint
          layout={layout}
          shape={getTangramPieceShape(puzzleState, pieceIndex)}
          from={pressed}
          to={toBoardPoint(layout, action.center)}
        />
      )}
      <span
        className="absolute -translate-1/2"
        style={
          {
            left: pressed.x,
            top: pressed.y,
            width: sizePx,
            height: sizePx,
            "--how-to-play-unit": `${sizePx}px`,
          } as CSSProperties
        }
      >
        <HowToPlayPressHint frame="edge" outline={outline} pointer={pointer} />
      </span>
    </span>
  );
}
