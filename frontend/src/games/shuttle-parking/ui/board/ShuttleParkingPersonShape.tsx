import { playGlyphPaths } from "@/components/play-glyphs";
import type { ShuttleParkingColor } from "@/games/shuttle-parking/puzzle/lot";
import {
  getPersonBodyCenterY,
  PERSON_BODY,
  PERSON_HEAD,
  PERSON_LEG,
} from "@/games/shuttle-parking/ui/board/person-dimensions";
import { shuttleParkingColorPaints, V } from "@/games/shuttle-parking/ui/board/shuttle-parking-colors";

type ShuttleParkingPersonShapeProps = {
  color: ShuttleParkingColor;
};

/** 足元の中央を原点に、`PERSON_SIZE` の大きさで描く。体の形は、乗れる車の席と同じ。 */
export function ShuttleParkingPersonShape({
  color,
}: ShuttleParkingPersonShapeProps) {
  const paint = shuttleParkingColorPaints[color];
  const bodyCenterY = getPersonBodyCenterY(paint.glyph);
  const { gap, width } = PERSON_LEG;
  if (V === "7") {
    return (
      <g fill={paint.color}>
        <path d={playGlyphPaths[paint.glyph]} transform="translate(0 -72) scale(46)" />
      </g>
    );
  }
  return (
    <g fill={paint.color}>
      <circle cy={PERSON_HEAD.centerY} r={PERSON_HEAD.radius} />
      <path
        d={playGlyphPaths[paint.glyph]}
        transform={`translate(0 ${bodyCenterY}) scale(${PERSON_BODY.scale})`}
      />
      {/* 頭と図形だけでは記号の並びに見えるので、立っている人だと分かるよう脚を付ける。 */}
      <path
        d={`M${-gap - width} ${bodyCenterY}H${-gap}V0H${-gap - width}ZM${gap} ${bodyCenterY}H${gap + width}V0H${gap}Z`}
      />
    </g>
  );
}
