import type { CSSProperties } from "react";

import type { SlidePuzzleBoardSize } from "@/games/slide-puzzle/puzzle/state";
import type { World } from "@/games/slide-puzzle/ui/prototype/world";

type TrayWorld = Exclude<World, "current">;

/** 枠は盤面の大きさを変えないよう、外側へ影で描く。 */
export const trayStyles: Record<TrayWorld, CSSProperties> = {
  toy: {
    background: "#1f3a52",
    borderRadius: "10px",
    boxShadow:
      "0 0 0 2px #16293b, 0 0 0 9px #35608a, 0 -1px 0 9px #4f7fac, 0 5px 0 9px #24456a, 0 16px 22px 4px rgb(120 80 0 / .35)",
  },
  lock: {
    background: "#23282c",
    borderRadius: "4px",
    boxShadow:
      "0 0 0 2px #1a1e21, 0 0 0 9px #6d7a82, 0 0 0 10px #46525a, 0 3px 10px 9px rgb(30 40 45 / .35)",
  },
  picture: {
    background: "#b9a58c",
    borderRadius: "2px",
    boxShadow:
      "0 0 0 1.5px #8a5a3c, 0 0 0 9px #c67f56, 0 0 0 10px #a5633f, 0 5px 12px 8px rgb(70 60 40 / .22)",
  },
  glass: {
    background: "#3b3942",
    borderRadius: "2px",
    boxShadow:
      "0 0 0 3px #3b3942, 0 0 0 9px #6b6772, 0 0 0 10px #3b3942, 0 0 44px 14px rgb(255 240 200 / .9)",
  },
  hai: {
    background: "#7a4638",
    borderRadius: "4px",
    boxShadow:
      "0 0 0 2px #3f1a14, 0 0 0 9px #6e3026, 0 -1px 0 9px #8d483a, 0 5px 0 9px #4c1f18, 0 14px 18px 6px rgb(80 20 10 / .35)",
  },
};

const gearTeeth = Array.from({ length: 10 }, (_, index) => index * 36);

function Gear() {
  return (
    <g fill="#5d6a72">
      {gearTeeth.map((angle) => (
        <rect
          key={angle}
          x="-5"
          y="-37"
          width="10"
          height="12"
          rx="1.5"
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r="28" />
      <circle r="19" fill="#3b454b" />
      <circle r="8" fill="#b98f43" />
      <circle r="3" fill="#23282c" />
    </g>
  );
}

export function WorldTrayFloor({
  world,
  boardSize,
}: {
  world: World;
  boardSize: SlidePuzzleBoardSize;
}) {
  if (world === "current") {
    return null;
  }
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 size-full overflow-visible"
      viewBox={`0 0 ${boardSize * 100} ${boardSize * 100}`}
    >
      {Array.from({ length: boardSize * boardSize }, (_, cell) => {
        const x = (cell % boardSize) * 100;
        const y = Math.floor(cell / boardSize) * 100;
        return (
          <g key={`${x}-${y}`} transform={`translate(${x + 50} ${y + 50})`}>
            {world === "lock" ? <Gear /> : null}
            {world === "toy" ? (
              <path
                d={`M${-50 - boardSize} 0H${50 + boardSize}M0 ${-50 - boardSize}V${50 + boardSize}`}
                stroke="#162c40"
                strokeWidth="10"
              />
            ) : null}
            {world === "picture" ? (
              <path
                d="M-40-30Q0-42 40-30M-40-12Q0-24 40-12M-40 6Q0-6 40 6M-40 24Q0 12 40 24M-40 42Q0 30 40 42"
                stroke="#a18d73"
                strokeWidth="4"
                fill="none"
              />
            ) : null}
            {world === "hai" ? (
              <>
                <rect x="-48" y="-48" width="96" height="96" fill="#5a2f25" />
                <rect x="-48" y="-48" width="96" height="14" fill="#43211a" />
              </>
            ) : null}
            {world === "glass" ? (
              <>
                <rect x="-48" y="-48" width="96" height="96" fill="#a9cde2" />
                <path d="M-48 48V10Q-10-14 48 6V48Z" fill="#c4dfec" />
                <path
                  d="M-48-48H48V-38H-38V48H-48Z"
                  fill="#2d2b34"
                  opacity=".45"
                />
              </>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
