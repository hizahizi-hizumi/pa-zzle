import { Pointer } from "lucide-react";

import { cn } from "@/lib/utils";

export type HowToPlayLineTraceHintDirection = "up" | "right" | "down" | "left";

type HowToPlayLineTraceHintProps = {
  direction: HowToPlayLineTraceHintDirection;
  ground?: "theme" | "light";
};

const rotationDegrees = {
  right: 0,
  down: 90,
  left: 180,
  up: 270,
} as const satisfies Record<HowToPlayLineTraceHintDirection, number>;

/** 指先を矢印の始まりに置く、指の絵の左上の位置。隣り合う2つの物を 2 とした長さで表す。 */
const pointerPlacements = {
  right: { left: "44%", top: "62%" },
  down: { left: "62%", top: "44%" },
  left: { left: "50%", top: "62%" },
  up: { left: "62%", top: "50%" },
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

const ARROW = "M-0.1 0H0.52M0.28 -0.2L0.52 0L0.28 0.2";

/**
 * 押すだけでは進まず、隣の物までなぞることを示す手がかり。触る前から静止した矢印と指で見せる。
 * 始める物と着く物の、2つ分の箱いっぱいに置く。
 */
export function HowToPlayLineTraceHint({
  direction,
  ground = "theme",
}: HowToPlayLineTraceHintProps) {
  const tones = toneClassNames[ground];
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
        <g
          transform={`rotate(${rotationDegrees[direction]})`}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={ARROW} strokeWidth={0.17} className={tones.halo} />
          <path d={ARROW} strokeWidth={0.065} className={tones.line} />
        </g>
      </svg>
      <Pointer
        className={cn("absolute size-5", tones.pointer)}
        style={pointerPlacements[direction]}
      />
    </span>
  );
}
