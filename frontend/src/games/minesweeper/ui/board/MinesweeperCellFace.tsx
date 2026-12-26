import type { MinesweeperVisibleCell } from "@/games/minesweeper/session/session";
import { FlagMark } from "@/games/minesweeper/ui/board/FlagMark";
import { MineMark } from "@/games/minesweeper/ui/board/MinesweeperCellFace/MineMark";

type MinesweeperCellFaceProps = {
  view: MinesweeperVisibleCell;
};

/** マスの面は盤面がまとめて敷くので、その上の数字・旗・地雷だけを描く。 */
export function MinesweeperCellFace({ view }: MinesweeperCellFaceProps) {
  if (view.state === "flagged") {
    return <FlagMark place="cell" />;
  }
  if (view.state === "mine" || view.state === "steppedMine") {
    return <MineMark stepped={view.state === "steppedMine"} />;
  }
  if (view.state === "revealed" && view.adjacentMineCount > 0) {
    return view.adjacentMineCount;
  }
  return null;
}
