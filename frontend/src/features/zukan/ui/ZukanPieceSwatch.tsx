import { useId } from "react";
import { ZukanPieceMaterialDefs } from "@/features/zukan/ui/ZukanPieceMaterialDefs";
import { ZukanPieceSurface } from "@/features/zukan/ui/ZukanPieceSurface";
import { ZUKAN_SHEET_MATERIAL } from "@/features/zukan/ui/zukan-piece-material";
import { getZukanPiecePath } from "@/features/zukan/ui/zukan-piece-shape";
import {
  isSolvedZukanStatus,
  type ZukanProblemStatus,
} from "@/features/zukan/zukan-collection";

type ZukanPieceSwatchProps = {
  status: ZukanProblemStatus;
};

// 小さくてもジグソーのピースに見えるよう、出っ張りとへこみを2つずつ持つ形にする。
const swatchPath = getZukanPiecePath("1,1,-1,-1");

/** 台紙のピースと空き枠を、そのままの見た目で1つだけ示す。面の色は親の文字色を使う。 */
export function ZukanPieceSwatch({ status }: ZukanPieceSwatchProps) {
  const id = useId();
  const clipId = `${id}clip`;
  const lightId = `${id}light`;
  return (
    <svg
      aria-hidden="true"
      viewBox="-0.1 -0.3 1.4 1.4"
      className="block size-full overflow-visible"
    >
      {isSolvedZukanStatus(status) ? (
        <>
          <ZukanPieceMaterialDefs
            lightId={lightId}
            clips={[{ id: clipId, path: swatchPath }]}
          />
          {ZUKAN_SHEET_MATERIAL.pieceShadows.map(({ color, offset }) => (
            <path
              key={color}
              d={swatchPath}
              fill={color}
              transform={`translate(${offset.x} ${offset.y})`}
            />
          ))}
          <ZukanPieceSurface
            path={swatchPath}
            clipId={clipId}
            lightId={lightId}
          />
        </>
      ) : (
        <path
          d={swatchPath}
          fill="currentColor"
          stroke="rgb(48 64 78 / 0.42)"
          strokeWidth={0.05}
        />
      )}
    </svg>
  );
}
