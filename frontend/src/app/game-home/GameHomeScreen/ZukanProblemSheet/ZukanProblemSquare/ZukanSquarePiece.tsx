import { useId } from "react";
import { getZukanProblemStatusColorClassName } from "@/app/game-home/GameHomeScreen/zukan-problem-appearance";
import { ZukanPieceMaterialDefs } from "@/features/zukan/ui/ZukanPieceMaterialDefs";
import { ZukanPieceSurface } from "@/features/zukan/ui/ZukanPieceSurface";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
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
  const id = useId();
  const clipId = `${id}clip`;
  const lightId = `${id}light`;
  const { pieceSeam } = ZUKAN_SHEET_MATERIAL;
  return (
    <>
      <ZukanPieceMaterialDefs
        lightId={lightId}
        clips={[{ id: clipId, path }]}
      />
      <g className={getZukanProblemStatusColorClassName(level)}>
        <ZukanPieceSurface path={path} clipId={clipId} lightId={lightId} />
      </g>
      {previousStatus !== undefined && (
        <g
          data-stamp-part="previous"
          className={getZukanProblemStatusColorClassName(previousStatus)}
        >
          <ZukanPieceSurface path={path} clipId={clipId} lightId={lightId} />
        </g>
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
