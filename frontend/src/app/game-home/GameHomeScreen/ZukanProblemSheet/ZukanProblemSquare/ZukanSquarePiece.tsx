import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import { getZukanProblemStatusColorClassName } from "@/features/zukan/ui/zukan-problem-status-appearance";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";
import type { GameResultLevel } from "@/games/result";

type ZukanSquarePieceProps = {
  path: string;
  level: GameResultLevel;
  /** 押す姿が落ちる間に消える、段階が上がる前の姿。 */
  previousStatus?: ZukanProblemStatus;
};

export function ZukanSquarePiece({
  path,
  level,
  previousStatus,
}: ZukanSquarePieceProps) {
  const { pieceSeam } = ZUKAN_SHEET_MATERIAL;
  return (
    <>
      <path
        d={path}
        fill="currentColor"
        className={getZukanProblemStatusColorClassName(level)}
      />
      {previousStatus !== undefined && (
        <path
          d={path}
          fill="currentColor"
          data-stamp-part="previous"
          className={getZukanProblemStatusColorClassName(previousStatus)}
        />
      )}
      <path
        d={path}
        fill="none"
        stroke={pieceSeam.color}
        strokeWidth={pieceSeam.width}
        strokeLinejoin="round"
      />
    </>
  );
}
