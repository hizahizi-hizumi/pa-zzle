import type { ReflectionBoard } from "@/games/reflection/puzzle/board";
import { listDistinctReflectionLaserTraces } from "@/games/reflection/ui/board/board-geometry";
import { ReflectionLaserPath } from "@/games/reflection/ui/board/ReflectionLaserPath";

type ReflectionAllLaserPathsProps = { board: ReflectionBoard };

/** 完成した盤面に、外周のどこから入れた光の光路も重ねて見せる。 */
export function ReflectionAllLaserPaths({
  board,
}: ReflectionAllLaserPathsProps) {
  return (
    <g data-clear="appear">
      {listDistinctReflectionLaserTraces(board).map(({ entry, trace }) => (
        <ReflectionLaserPath
          key={`${entry.side}:${entry.index}`}
          size={board.size}
          entry={entry}
          trace={trace}
          endMarksShown={false}
        />
      ))}
    </g>
  );
}
