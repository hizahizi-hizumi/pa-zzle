import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  getMake24IngotRect,
  getMake24OperatorRect,
  getMake24RectStyle,
} from "@/games/make-24/ui/board/board-geometry";
import type { Make24KeyTarget } from "@/games/make-24/ui/board/keyboard-input";

type PressHintOverlayProps = {
  target: Make24KeyTarget;
  /** 盤面にある、札の置き場所の数。 */
  cardCount: number;
};

/** 盤面に重ねて、次に押す札か記号を囲む。数と式と記号を指で隠さないよう、指は角の外へ出す。 */
export function PressHintOverlay({ target, cardCount }: PressHintOverlayProps) {
  const { kind, index } = target;
  const rect =
    kind === "card"
      ? getMake24IngotRect(index)
      : getMake24OperatorRect(index, cardCount);
  return (
    <div className="pointer-events-none absolute inset-0 [container-type:inline-size]">
      <div
        data-hinted-target={`${kind}-${index}`}
        className="absolute"
        style={getMake24RectStyle(rect)}
      >
        <HowToPlayPressHint
          frame="outside"
          outline="slightly-rounded"
          pointer="outside-corner"
          ground={kind === "card" ? "dark" : "light"}
        />
      </div>
    </div>
  );
}
