import type {
  ShikakuBoard,
  ShikakuRectangle,
} from "@/games/shikaku/puzzle/board";
import { getRectangleBoxStyle } from "@/games/shikaku/ui/board/board-geometry";

type ShikakuDraftFrameProps = {
  board: ShikakuBoard;
  rectangle: ShikakuRectangle;
};

/** 引く前の四角の枠。 */
export function ShikakuDraftFrame({
  board,
  rectangle,
}: ShikakuDraftFrameProps) {
  return (
    <span
      aria-hidden="true"
      data-draft=""
      // 板・包み・赤い四角のどの上でも枠が見えるよう、白い線を濃い線で挟む。
      className="pointer-events-none absolute border-3 border-(--chocolate-draft-line) bg-white/20 shadow-[0_0_0_2px_var(--chocolate-draft-edge),inset_0_0_0_2px_var(--chocolate-draft-edge)]"
      style={getRectangleBoxStyle(board, rectangle)}
    />
  );
}
