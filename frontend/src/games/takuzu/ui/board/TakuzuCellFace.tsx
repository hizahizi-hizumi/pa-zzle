import { useLayoutEffect, useRef } from "react";

import type { TakuzuCell } from "@/games/takuzu/puzzle/board";
import {
  TERMINAL_CELL_HEIGHT,
  TERMINAL_CELL_WIDTH,
  TERMINAL_DIGIT_WIDTH,
  TERMINAL_DIGIT_X,
  V,
} from "@/games/takuzu/ui/board/terminal-geometry";
import { terminalGlyphPaths } from "@/games/takuzu/ui/board/terminal-glyph";
import { prefersReducedMotion } from "@/lib/motion";

export type TakuzuCellFaceSize = "board" | "figure" | "symbol";

const cellViewBox = `0 0 ${TERMINAL_CELL_WIDTH} ${TERMINAL_CELL_HEIGHT}`;

const viewBoxes = {
  board: cellViewBox,
  figure: cellViewBox,
  // 文に添える正方形の記号では、下線を省き、数字を真ん中に大きく見せる。
  symbol: "1 2 16 16",
} as const satisfies Record<TakuzuCellFaceSize, string>;

const UNDERLINE_Y = 19;
const UNDERLINE_THICKNESS = 8 / 9;

const TYPED_DIGIT_FLICKER_MS = 180;

const TYPED_DIGIT_FLICKER_EASING = "linear";
const typedDigitFlickerKeyframes: Keyframe[] = [
  { opacity: 0 },
  { opacity: 1, offset: 0.3 },
  { opacity: 0.5, offset: 0.5 },
  { opacity: 1 },
];

type TakuzuCellFaceProps = {
  cell: TakuzuCell;
  given: boolean;
  size: TakuzuCellFaceSize;
  /** 数字が替わったら key を替えて描き直し、点灯の初期状態を決め直す。 */
  settledOnMount?: boolean;
};

export function TakuzuCellFace({
  cell,
  given,
  size,
  settledOnMount = false,
}: TakuzuCellFaceProps) {
  const digitRef = useRef<SVGPathElement>(null);
  const flickers =
    cell !== null && !given && size === "board" && !settledOnMount;

  useLayoutEffect(() => {
    if (!flickers || prefersReducedMotion()) {
      return;
    }
    digitRef.current?.animate?.(typedDigitFlickerKeyframes, {
      duration: TYPED_DIGIT_FLICKER_MS,
      easing: TYPED_DIGIT_FLICKER_EASING,
    });
  }, [flickers]);

  if (V !== "now") {
    return <TrialFace cell={cell} given={given} symbol={size === "symbol"} />;
  }
  return (
    <svg
      aria-hidden="true"
      viewBox={viewBoxes[size]}
      className="block size-full"
    >
      {cell === null && size !== "symbol" ? (
        <rect
          x={TERMINAL_DIGIT_X}
          y={UNDERLINE_Y}
          width={TERMINAL_DIGIT_WIDTH}
          height={UNDERLINE_THICKNESS}
          className="fill-play-rule-strong"
        />
      ) : null}
      {cell === null ? null : (
        <path
          ref={digitRef}
          data-takuzu-digit=""
          d={terminalGlyphPaths[cell]}
          fill="currentColor"
        />
      )}
    </svg>
  );
}

function TrialFace({
  cell,
  given,
  symbol,
}: {
  cell: TakuzuCell;
  given: boolean;
  symbol: boolean;
}) {
  const digit = cell === "a" ? "0" : "1";
  const text = (fill = "currentColor", size = 10.5, weight = given ? 600 : 500) => (
    <text x={9} y={9 + size * 0.36} fontSize={size} fontWeight={weight} textAnchor="middle" fill={fill} className="font-sans">
      {digit}
    </text>
  );
  const dark = given ? "fill-play-fixed" : "fill-play-own group-data-violated:fill-play-wrong";
  function draw() {
    if (cell === null) {
      return symbol || V === "1" || V === "3" || V === "5" ? null : (
        <circle cx={9} cy={9} r={0.75} className="fill-play-rule-strong" />
      );
    }
    switch (V) {
      case "1":
        return text();
      case "2":
      case "2a":
      case "2b":
      case "2c":
      case "2d":
      case "2e":
      case "2f": {
        const thin = V === "2";
        const w = thin ? (given ? 1.9 : 1.5) : V === "2b" || given ? 2.2 : 1.7;
        if (cell === "a") {
          return (
            <circle cx={9} cy={9} r={thin ? 4.5 : 4.8} fill="none" stroke="currentColor" strokeWidth={w} />
          );
        }
        const h = 4.8 + w / 2;
        const line = { fill: "none", stroke: "currentColor", strokeWidth: w } as const;
        if (V === "2a") {
          return <rect x={9 - w * 0.8} y={9 - h} width={w * 1.6} height={2 * h} fill="currentColor" />;
        }
        if (V === "2b") {
          return <rect x={9 - 2.4} y={9 - h} width={4.8} height={2 * h} fill="currentColor" />;
        }
        if (V === "2c") {
          return <path d={`M6 ${9 - h + w / 2}H9.6V${9 + h}`} {...line} />;
        }
        if (V === "2f") {
          const b = given ? 3.6 : 3;
          const r = 10.6;
          return (
            <path d={`M${r - b} ${9 - h}H${r}V${9 + h}H${r - b}V${9 - h + 4.4}L6.1 ${9 - h + 5.9}V${9 - h + 2.6}Z`} fill="currentColor" />
          );
        }
        if (V === "2d") {
          return <path d={`M5.9 ${9 - h + w / 2}H12.1M9 ${9 - h}V${9 + h}M5.9 ${9 + h - w / 2}H12.1`} {...line} />;
        }
        if (V === "2e") {
          return <path d={`M6.2 ${9 - h + 3.1}L${9.7 - w * 0.1} ${9 - h + 0.7}V${9 + h}`} {...line} strokeLinejoin="miter" />;
        }
        return <path d="M9 3.7V14.3" {...line} />;
      }
      case "3":
        return cell === "a" ? (
          text()
        ) : (
          <>
            <rect width={18} height={18} className={dark} />
            {text("var(--play-touch)")}
          </>
        );
      case "4":
        return cell === "a" ? (
          <rect x={4.6} y={4.6} width={8.8} height={8.8} fill="none" stroke="currentColor" strokeWidth={given ? 1.7 : 1.3} />
        ) : (
          <rect x={3.9} y={3.9} width={10.2} height={10.2} fill="currentColor" />
        );
      case "5":
        return <path d={terminalGlyphPaths[cell]} fill="currentColor" transform="translate(9 9) scale(0.78) translate(-9 -10)" />;
      default:
        return cell === "a" ? (
          <>
            <rect x={0.9} y={0.9} width={16.2} height={16.2} className={given ? "fill-play-related" : "fill-play-touch group-data-violated:fill-play-wrong"} />
            {text(given ? "var(--play-given)" : undefined)}
          </>
        ) : (
          <>
            <rect x={0.9} y={0.9} width={16.2} height={16.2} className={dark} />
            {text("var(--play-touch)")}
          </>
        );
    }
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 18 18" className="block size-full">
      {draw()}
    </svg>
  );
}
