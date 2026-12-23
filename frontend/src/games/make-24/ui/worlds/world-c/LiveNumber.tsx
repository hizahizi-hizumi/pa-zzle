import { liveLoop } from "@/games/make-24/ui/worlds/world-c/board-layout";
import { getChalkPaint } from "@/games/make-24/ui/worlds/world-c/ChalkDefs";
import { ChalkStroke } from "@/games/make-24/ui/worlds/world-c/ChalkStroke";
import {
  ChalkText,
  ChalkValue,
} from "@/games/make-24/ui/worlds/world-c/ChalkValue";
import { drawLoop } from "@/games/make-24/ui/worlds/world-c/hand-strokes";
import type { ChalkColor } from "@/games/make-24/ui/worlds/world-c/palette";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";

/** 囲みの輪は、使った最初の数の個数だけ巻く。2つを合わせると、2つ分の輪が1つの数に集まる。 */
export function getLiveRings(
  cell: number,
  count: number,
  joint: number | null,
): string[] {
  return Array.from({ length: count }, (_, ring) => {
    const spread = 1 + (ring - (count - 1) / 2) * 0.045;
    return drawLoop({
      halfWidth: liveLoop.halfWidth * spread,
      halfHeight: liveLoop.halfHeight * spread,
      startAngle: (joint ?? -2.3) + ring * 0.22,
      clockwise: ring % 2 === 0,
      seed: cell * 17 + ring * 5 + 3,
    });
  });
}

type LiveNumberProps = {
  card: Make24WorldCard;
  cell: number;
  /** 線が届く向き。輪はここから巻き始める。最初の4つの数では `null`。 */
  joint: number | null;
  state: "ready" | "held" | "stuck" | "finished";
};

const ringColors: Record<LiveNumberProps["state"], ChalkColor> = {
  ready: "white",
  held: "pink",
  stuck: "white",
  finished: "yellow",
};

/** 今使える数。真ん中を原点に描く。 */
export function LiveNumber({ card, cell, joint, state }: LiveNumberProps) {
  const { value, numbers } = card;
  // 完成した式は目標の下に大きく書くので、ここでは繰り返さない。
  const expressionText = state === "finished" ? null : card.expressionText;
  const rings = getLiveRings(
    cell,
    state === "stuck" ? 1 : numbers.length,
    joint,
  );
  const color = ringColors[state];
  const integral = value.denominator === 1;
  return (
    <>
      {state === "held" && (
        <path
          data-part="rub"
          d={rings[0]}
          fill={getChalkPaint("pink", "dust")}
          opacity={0.3}
        />
      )}
      {rings.map((path, ring) => (
        <ChalkStroke
          key={path}
          part={`ring-${ring}`}
          path={path}
          color={color}
          width={state === "held" ? 1.05 : 0.75}
          dashed={state === "stuck"}
          opacity={state === "stuck" ? 0.6 : 1}
        />
      ))}
      <g data-part="value" opacity={state === "stuck" ? 0.62 : 1}>
        <ChalkValue
          value={value}
          x={0}
          y={expressionText ? (integral ? -3.4 : -4.6) : 0}
          height={expressionText ? (integral ? 11.8 : 10.4) : 15}
          maxWidth={28}
          color={state === "finished" ? "yellow" : "white"}
        />
      </g>
      {expressionText && (
        <g data-part="formula" opacity={state === "stuck" ? 0.8 : 1}>
          <ChalkText
            text={expressionText}
            x={0}
            y={7.4}
            height={4.3}
            // 囲みは下ほど狭い。輪が重なるほど内側も狭くなる。
            maxWidth={rings.length > 1 ? 23.4 : 25}
            color="white"
            weight={0.115}
          />
        </g>
      )}
    </>
  );
}
