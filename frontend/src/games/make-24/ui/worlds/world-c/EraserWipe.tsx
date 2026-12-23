import { type ReactNode, useLayoutEffect, useRef } from "react";

import {
  CELL_HEIGHT,
  CELL_WIDTH,
  getCellCenter,
  toBoxStyle,
} from "@/games/make-24/ui/worlds/world-c/board-layout";
import { getChalkPaint } from "@/games/make-24/ui/worlds/world-c/ChalkDefs";

const WIPE_MS = 260;
const ERASER_WIDTH = 9.5;
const ERASER_HEIGHT = 27;

const HALF_CELL = CELL_WIDTH / 2;

const wipedKeyframes: Keyframe[] = [
  { clipPath: "inset(-8% -8% -8% 0%)", opacity: 1 },
  { clipPath: "inset(-8% -8% -8% 100%)", opacity: 1 },
];
const trailKeyframes: Keyframe[] = [
  { clipPath: "inset(0% 100% 0% 0%)", opacity: 0.34 },
  { clipPath: "inset(0% 0% 0% 0%)", opacity: 0.34, offset: 0.4 },
  { clipPath: "inset(0% 0% 0% 0%)", opacity: 0 },
];
const sweepKeyframes: Keyframe[] = [
  { transform: `translate(${-HALF_CELL}cqw, 1cqw) rotate(6deg)`, opacity: 1 },
  { transform: "translate(0, -1cqw) rotate(4deg)", opacity: 1 },
  {
    transform: `translate(${HALF_CELL - 3}cqw, 0) rotate(7deg)`,
    opacity: 1,
    offset: 0.86,
  },
  {
    transform: `translate(${HALF_CELL - 2}cqw, 0) rotate(7deg)`,
    opacity: 0,
  },
];

type EraserWipeProps = {
  cell: number;
  /** 拭き消される、元の数。 */
  children: ReactNode;
};

/** 縦に持った黒板消しが左から右へ通り、通った所から字が消えて、薄い粉の筋が残って消える。 */
export function EraserWipe({ cell, children }: EraserWipeProps) {
  const center = getCellCenter(cell);
  const wipedRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<SVGSVGElement>(null);
  const eraserRef = useRef<SVGSVGElement>(null);

  // 時計が進むたびに描き直されるので、現れたときに1回だけ流す。
  useLayoutEffect(() => {
    const animations = [
      wipedRef.current?.animate(wipedKeyframes, {
        duration: WIPE_MS,
        easing: "linear",
      }),
      trailRef.current?.animate(trailKeyframes, {
        duration: WIPE_MS / 0.4,
        easing: "linear",
      }),
      eraserRef.current?.animate(sweepKeyframes, {
        duration: WIPE_MS * 1.16,
        easing: "linear",
      }),
    ];
    return () => {
      for (const animation of animations) {
        animation?.cancel();
      }
    };
  }, []);

  return (
    <>
      <div
        className="absolute opacity-0"
        style={toBoxStyle(center, CELL_WIDTH, CELL_HEIGHT)}
        ref={wipedRef}
      >
        {children}
      </div>
      <svg
        viewBox={`0 0 ${CELL_WIDTH} ${CELL_HEIGHT}`}
        className="absolute opacity-0"
        style={toBoxStyle(center, CELL_WIDTH, CELL_HEIGHT)}
        ref={trailRef}
      >
        {[8, 18.5, 29].map((y) => (
          <path
            key={y}
            d={`M3 ${y + 1}C16 ${y - 1} 34 ${y + 1.5} 47 ${y - 0.5}`}
            fill="none"
            stroke={getChalkPaint("white", "dust")}
            strokeWidth={11}
          />
        ))}
      </svg>
      <svg
        viewBox="0 0 19 54"
        className="absolute opacity-0"
        style={toBoxStyle(center, ERASER_WIDTH, ERASER_HEIGHT)}
        ref={eraserRef}
      >
        <rect x="1" y="1" width="17" height="52" rx="2.5" fill="#d8d2c0" />
        <rect x="2.5" y="1" width="13" height="52" rx="2" fill="#b27a48" />
        <rect x="2.5" y="1" width="3" height="52" rx="1.5" fill="#d7a26c" />
        <path
          d="M9.5 12V42"
          stroke="#855630"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </>
  );
}

export const wipedNumberKeyframes: Keyframe[] = [
  { clipPath: "inset(-8% 100% -8% -8%)" },
  { clipPath: "inset(-8% -8% -8% -8%)" },
];
export const wipedNumberTiming = {
  duration: WIPE_MS,
  easing: "linear",
} as const;
