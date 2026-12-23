import { ChalkStroke } from "@/games/make-24/ui/worlds/world-c/ChalkStroke";
import {
  GLYPH_HEIGHT,
  layoutGlyphs,
} from "@/games/make-24/ui/worlds/world-c/glyphs";
import {
  type ChalkColor,
  chalkColors,
} from "@/games/make-24/ui/worlds/world-c/palette";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

/** これより小さい字は、粒を付けると読みにくいので、べた塗りの線で書く。 */
const GRAINED_HEIGHT = 5.5;

type ChalkTextProps = {
  text: string;
  /** 字の並びの真ん中。 */
  x: number;
  y: number;
  height: number;
  maxWidth?: number;
  color: ChalkColor;
  /** 線の太さ（字の高さに対する割合）。 */
  weight?: number;
};

function fitText(text: string, height: number, maxWidth: number) {
  const { width, glyphs } = layoutGlyphs(text);
  const scale = Math.min(height / GLYPH_HEIGHT, maxWidth / width);
  return { width: width * scale, scale, glyphs };
}

export function ChalkText({
  text,
  x,
  y,
  height,
  maxWidth = Number.POSITIVE_INFINITY,
  color,
  weight = 0.125,
}: ChalkTextProps) {
  const { width, scale, glyphs } = fitText(text, height, maxWidth);
  const strokeWidth = GLYPH_HEIGHT * weight;
  return (
    <g
      transform={`translate(${x - width / 2} ${y - (GLYPH_HEIGHT * scale) / 2}) scale(${scale})`}
    >
      {glyphs.map(({ path, left }) =>
        height < GRAINED_HEIGHT ? (
          <path
            key={left}
            d={path}
            transform={`translate(${left} 0)`}
            fill="none"
            stroke={chalkColors[color]}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <ChalkStroke
            key={left}
            path={path}
            color={color}
            width={strokeWidth}
            transform={`translate(${left} 0)`}
          />
        ),
      )}
    </g>
  );
}

const FRACTION_SCALE = 0.56;
const FRACTION_GAP = 0.2;

type ChalkValueProps = {
  value: Make24WorldCard["value"];
  x: number;
  y: number;
  height: number;
  maxWidth: number;
  color: ChalkColor;
  weight?: number;
};

/** 整数・分数・マイナス。分数は分子と分母を縦に重ねる。 */
export function ChalkValue({
  value: { numerator, denominator },
  x,
  y,
  height,
  maxWidth,
  color,
  weight = 0.125,
}: ChalkValueProps) {
  if (denominator === 1) {
    return (
      <ChalkText
        text={numerator < 0 ? `−${-numerator}` : String(numerator)}
        x={x}
        y={y}
        height={height}
        maxWidth={maxWidth}
        color={color}
        weight={weight}
      />
    );
  }
  const partHeight = height * FRACTION_SCALE;
  const minusWidth = numerator < 0 ? height * 0.62 : 0;
  const partMaxWidth = maxWidth - minusWidth;
  const top = String(Math.abs(numerator));
  const bottom = String(denominator);
  const barWidth =
    Math.max(
      fitText(top, partHeight, partMaxWidth).width,
      fitText(bottom, partHeight, partMaxWidth).width,
    ) +
    height * 0.18;
  const center = x + minusWidth / 2;
  const shift = partHeight / 2 + height * FRACTION_GAP;
  const part = { x: center, height: partHeight, maxWidth: partMaxWidth, color };
  const partWeight = weight * 1.15;
  const bar = `M${center - barWidth / 2} ${y + 0.1}Q${center} ${y - 0.25} ${center + barWidth / 2} ${y}`;
  return (
    <>
      <ChalkText {...part} text={top} y={y - shift} weight={partWeight} />
      <ChalkText {...part} text={bottom} y={y + shift} weight={partWeight} />
      <ChalkStroke path={bar} color={color} width={height * weight * 0.72} />
      {numerator < 0 && (
        <ChalkText
          text="−"
          x={center - barWidth / 2 - height * 0.43}
          y={y}
          height={height * 0.56}
          color={color}
          weight={weight * 1.2}
        />
      )}
    </>
  );
}

/** 字の並びが占める、おおよその幅と高さの半分。線を字の手前で止めるのに使う。 */
export function measureValue(
  { numerator, denominator }: Make24WorldCard["value"],
  height: number,
): { halfWidth: number; halfHeight: number } {
  const top = String(Math.abs(numerator));
  if (denominator === 1) {
    const { width } = fitText(numerator < 0 ? `−${top}` : top, height, 99);
    return { halfWidth: width / 2, halfHeight: height / 2 };
  }
  const widest =
    top.length > String(denominator).length ? top : String(denominator);
  const { width } = fitText(widest, height * FRACTION_SCALE, 99);
  return {
    halfWidth: width / 2 + (numerator < 0 ? height * 0.5 : height * 0.1),
    halfHeight: height * (FRACTION_SCALE + FRACTION_GAP),
  };
}
