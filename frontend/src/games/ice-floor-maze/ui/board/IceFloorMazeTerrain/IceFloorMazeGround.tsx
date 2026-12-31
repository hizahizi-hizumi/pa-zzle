import { playPartStyles } from "@/components/play-part-styles";
import type { IceFloorMazeBoard } from "@/games/ice-floor-maze/puzzle/board";
import { createIceFloorMazeJointPath } from "@/games/ice-floor-maze/ui/board/terrain-paths";

type IceFloorMazeGroundProps = { board: IceFloorMazeBoard };

export function IceFloorMazeGround({ board }: IceFloorMazeGroundProps) {
  return (
    <path
      d={createIceFloorMazeJointPath(board)}
      className={playPartStyles.rule}
    />
  );
}
