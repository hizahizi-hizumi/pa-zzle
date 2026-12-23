import { Pointer } from "lucide-react";

import { cn } from "@/lib/utils";

export type HowToPlayLineTraceHintDirection = "up" | "right" | "down" | "left";

type HowToPlayLineTraceHintProps = {
  direction: HowToPlayLineTraceHintDirection;
  ground?: "theme" | "light";
};

/**
 * 矢印の始まりと終わり。2つの物の境を原点とし、物1つの幅を 1 とする。
 * 物の中央を通る線や印を隠さないよう、進む向きの脇に寄せ、着く物へ入った所で止める。
 */
const arrows = {
  right: { from: [-0.26, 0.38], to: [0.24, 0.38] },
  down: { from: [0.38, -0.26], to: [0.38, 0.24] },
  left: { from: [0.26, 0.38], to: [-0.24, 0.38] },
  up: { from: [0.38, 0.26], to: [0.38, -0.24] },
} as const satisfies Record<
  HowToPlayLineTraceHintDirection,
  { from: readonly [number, number]; to: readonly [number, number] }
>;

const HEAD_LENGTH = 0.15;

function describeArrow({
  from: [fromX, fromY],
  to: [toX, toY],
}: (typeof arrows)[HowToPlayLineTraceHintDirection]): string {
  const x = Math.sign(toX - fromX) * HEAD_LENGTH;
  const y = Math.sign(toY - fromY) * HEAD_LENGTH;
  return `M${fromX} ${fromY}L${toX} ${toY}M${toX - x - y} ${toY - y - x}L${toX} ${toY}L${toX - x + y} ${toY - y + x}`;
}

/** 指先を矢印の始まりに置く、指の絵の左上の位置。 */
const pointerPlacements = {
  right: { left: "29%", top: "93%" },
  down: { left: "97%", top: "34%" },
  left: { left: "57%", top: "93%" },
  up: { left: "97%", top: "58%" },
} as const satisfies Record<
  HowToPlayLineTraceHintDirection,
  { left: string; top: string }
>;

const toneClassNames = {
  theme: {
    halo: "stroke-background",
    line: "stroke-muted-foreground",
    pointer: "fill-background text-muted-foreground",
  },
  light: {
    halo: "stroke-white",
    line: "stroke-black/80",
    pointer: "fill-white text-black/80",
  },
} as const;

/**
 * 押すだけでは進まず、隣の物までなぞることを示す手がかり。触る前から静止した矢印と指で見せる。
 * 始める物と着く物の、2つ分の箱いっぱいに置く。
 */
export function HowToPlayLineTraceHint({
  direction,
  ground = "theme",
}: HowToPlayLineTraceHintProps) {
  const tones = toneClassNames[ground];
  const arrow = describeArrow(arrows[direction]);
  const isVertical = direction === "up" || direction === "down";
  return (
    <span
      aria-hidden="true"
      data-how-to-play-trace-hint={direction}
      className="pointer-events-none absolute inset-0 z-10"
    >
      <svg
        aria-hidden="true"
        viewBox={isVertical ? "-0.5 -1 1 2" : "-1 -0.5 2 1"}
        className="absolute inset-0 size-full overflow-visible"
      >
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={arrow} strokeWidth={0.15} className={tones.halo} />
          <path d={arrow} strokeWidth={0.065} className={tones.line} />
        </g>
      </svg>
      <Pointer
        className={cn("absolute size-5", tones.pointer)}
        style={pointerPlacements[direction]}
      />
    </span>
  );
}
