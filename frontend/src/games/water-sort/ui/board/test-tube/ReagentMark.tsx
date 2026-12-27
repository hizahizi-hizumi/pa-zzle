import type { Ref } from "react";

import { playGlyphPaths } from "@/components/play-glyphs";
import { getReagentMark } from "@/games/water-sort/ui/board/test-tube/reagent";
import type {
  TubeGeometry,
  TubePoint,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

/** どの段でも同じ大きさにし、細い試験管では幅に合わせる。 */
const UNIT_PER_SLOT_HEIGHT = 0.26;
const UNIT_PER_INNER_WIDTH = 0.29;

export type ReagentMarkPose = {
  center: TubePoint;
  /** 傾けた試験管の中でも形を傾けないための、試験管と逆向きの回転。 */
  rotationDeg?: number;
  scale?: number;
};

/** 試験管の寸法の座標での、印の置き方。SVG の transform 属性の値。 */
export function getReagentMarkTransform(
  { slotHeight, inner }: TubeGeometry,
  { center: [x, y], rotationDeg = 0, scale = 1 }: ReagentMarkPose,
): string {
  const unit =
    Math.min(
      slotHeight * UNIT_PER_SLOT_HEIGHT,
      (inner.right - inner.left) * UNIT_PER_INNER_WIDTH,
    ) * scale;
  return `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${rotationDeg.toFixed(2)}) scale(${unit.toFixed(3)})`;
}

type ReagentMarkProps = {
  colorIndex: number;
  /** 動きに合わせて置き直すときは渡さず、`ref` の要素に付ける。 */
  transform?: string;
  ref?: Ref<SVGGElement>;
};

/** 液の1段ごとに1つ付ける、試薬の印。`TubeFigure` の中に置く。 */
export function ReagentMark({ colorIndex, transform, ref }: ReagentMarkProps) {
  const { glyph, scale, color } = getReagentMark(colorIndex);
  return (
    <g ref={ref} transform={transform}>
      <path
        data-reagent-mark=""
        d={playGlyphPaths[glyph]}
        transform={scale === 1 ? undefined : `scale(${scale})`}
        fill={color}
        fillRule="evenodd"
      />
    </g>
  );
}
