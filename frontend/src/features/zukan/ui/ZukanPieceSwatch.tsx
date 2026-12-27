import { getZukanPiecePath } from "@/features/zukan/ui/zukan-piece-shape";
import type { ZukanProblemStatus } from "@/features/zukan/zukan-collection";

type ZukanPieceSwatchProps = {
  status: ZukanProblemStatus;
};

// 小さくてもジグソーのピースに見えるよう、出っ張りとへこみを2つずつ持つ形にする。
const swatchPath = getZukanPiecePath("1,1,-1,-1");

/** 明るさが地に近く、面だけでは形が見えない状態。 */
const outlinedStatuses: ReadonlySet<ZukanProblemStatus> = new Set([
  "clear",
  "attempted",
  "untouched",
]);

/** 台紙のピースと空き枠を1つだけ示す。面の色は親の文字色を使う。 */
export function ZukanPieceSwatch({ status }: ZukanPieceSwatchProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="-0.1 -0.3 1.4 1.4"
      className="block size-full overflow-visible"
    >
      <path
        d={swatchPath}
        fill="currentColor"
        stroke={
          outlinedStatuses.has(status) ? "rgb(48 64 78 / 0.42)" : undefined
        }
        strokeWidth={0.05}
      />
    </svg>
  );
}
