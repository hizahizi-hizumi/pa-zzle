import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuRoomLightProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
  clearStep: number | null;
};

/** 完成したときに、部屋を宵に沈めてから照らす光。壁は隣の部屋へはみ出すので、すべての部屋の上に重ねる。 */
export function ShikakuRoomLight({
  board,
  rectangle,
  clearStep,
}: ShikakuRoomLightProps) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute z-4"
      style={getRectangleBoxStyle(board, rectangle)}
    >
      <span
        data-clear-part="dusk"
        data-clear-step={clearStep ?? undefined}
        className="absolute inset-0 bg-(--floor-plan-dusk) opacity-0"
      />
      <span
        data-clear-part="glow"
        data-clear-step={clearStep ?? undefined}
        className="absolute inset-0 bg-(--floor-plan-light) opacity-0"
      />
    </span>
  );
}
