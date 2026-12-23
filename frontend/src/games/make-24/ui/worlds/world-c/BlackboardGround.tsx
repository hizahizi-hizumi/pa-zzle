import { useRef } from "react";

import { useWorldEventEffect } from "@/games/make-24/ui/worlds/use-world-event-effect";
import {
  ChalkDefs,
  getChalkPaint,
} from "@/games/make-24/ui/worlds/world-c/ChalkDefs";
import {
  chalkColors,
  TRAY_WOOD,
} from "@/games/make-24/ui/worlds/world-c/palette";
import type { Make24WorldProps } from "@/games/make-24/ui/worlds/world-contract";

/** 消し残りの粉。黒板消しで拭いた向きに、幅のある筋で残る。 */
const smears = [
  "M-20 210C90 190 250 220 420 188",
  "M-20 262C120 232 260 272 420 240",
  "M40 470C160 440 280 486 430 452",
  "M-30 610C110 640 240 600 380 634",
  "M250 96C310 110 360 92 430 104",
];

/** 放課後の教室。西日が窓の形に差し込む黒板と、下の粉受け。 */
export function BlackboardGround({ event, reducedMotion }: Make24WorldProps) {
  const eraserRef = useRef<SVGGElement>(null);
  // 拭いている間は、粉受けの黒板消しが手元にある。
  useWorldEventEffect(event, ({ type }) => {
    if (reducedMotion || type !== "undone") {
      return;
    }
    const taken = eraserRef.current?.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }],
      { duration: 420 },
    );
    return () => taken?.cancel();
  });

  return (
    <div className="relative size-full">
      <ChalkDefs />
      <svg
        aria-hidden="true"
        viewBox="0 0 393 760"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
      >
        {smears.map((path) => (
          <path
            key={path}
            d={path}
            fill="none"
            stroke={getChalkPaint("white", "core")}
            strokeWidth={46}
            opacity={0.035}
          />
        ))}
        <g fill="#ffc36b" opacity={0.085} transform="translate(0 40)">
          <path d="M210 90L298 70 208 390 120 410Z" />
          <path d="M310 67L398 47 308 367 220 387Z" />
          <path d="M116 424L204 404 128 674 40 694Z" />
          <path d="M216 401L304 381 228 651 140 671Z" />
        </g>
      </svg>
      <div
        className="absolute inset-x-0 bottom-0 h-[22px]"
        style={{ backgroundColor: TRAY_WOOD }}
      >
        <div className="absolute inset-x-0 top-0 h-[3px] bg-[#c08d5a]" />
        <svg
          aria-hidden="true"
          viewBox="0 0 130 26"
          className="absolute bottom-[19px] left-3 h-[26px] w-[130px]"
        >
          <g ref={eraserRef}>
            <rect x="4" y="12" width="46" height="13" rx="1.5" fill="#d8d2c0" />
            <rect x="4" y="12" width="46" height="2.5" fill="#b9b3a2" />
            <rect x="3" y="2" width="48" height="11" rx="2" fill="#b27a48" />
            <rect x="3" y="2" width="48" height="3" rx="1.5" fill="#d7a26c" />
          </g>
          <rect
            x="60"
            y="20"
            width="24"
            height="5"
            rx="1.5"
            fill={chalkColors.white}
          />
          <rect
            x="88"
            y="20"
            width="15"
            height="5"
            rx="1.5"
            fill={chalkColors.pink}
          />
          <rect
            x="107"
            y="20"
            width="19"
            height="5"
            rx="1.5"
            fill={chalkColors.yellow}
          />
        </svg>
      </div>
    </div>
  );
}
