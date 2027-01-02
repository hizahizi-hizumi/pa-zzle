import { RuleSwap } from "@/components/RuleSwap";
import type { TakuzuCell } from "@/games/takuzu/puzzle/board";
import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";

/** 数字のまわりの余白。境目が余白だけを通る間を省き、押すとすぐに数字が現れ始めるようにする。 */
const DIGIT_INSET = { x: 0.15, y: 0.15 };

type TakuzuSwappingCellFaceProps = { cell: TakuzuCell };

/** マスの点か数字。替わるときは、境目が1回通って新しい姿になる。 */
export function TakuzuSwappingCellFace({ cell }: TakuzuSwappingCellFaceProps) {
  return (
    <RuleSwap
      swapKey={cell ?? "empty"}
      value={cell}
      getInset={() => DIGIT_INSET}
    >
      {(shownCell) => <TakuzuCellFace cell={shownCell} size="board" />}
    </RuleSwap>
  );
}
