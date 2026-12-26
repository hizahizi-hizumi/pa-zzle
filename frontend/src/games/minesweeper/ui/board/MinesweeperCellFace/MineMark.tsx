import { minesweeperToneClassNames } from "@/games/minesweeper/ui/board/minesweeper-tone";
import { cn } from "@/lib/utils";

type MineMarkProps = { stepped: boolean };

export function MineMark({ stepped }: MineMarkProps) {
  return (
    <svg
      viewBox="-16 -16 32 32"
      aria-hidden="true"
      className={cn(
        "size-full",
        stepped ? "text-play-wrong" : "text-play-given",
      )}
    >
      <circle cx={-1.5} cy={2.5} r={8.6} className="fill-current" />
      <rect
        x={-4.2}
        y={-9.2}
        width={5.4}
        height={5}
        transform="rotate(40 -1.5 2.5)"
        className="fill-current"
      />
      <path
        d="M5.5 -6.2C6.7 -8.6 8.2 -9.7 10.2 -9.7"
        strokeWidth={1.7}
        strokeLinecap="round"
        className="fill-none stroke-current"
      />
      <path
        d="M-6.7 1.9A5.6 5.6 0 0 1 -3.4 -2.6"
        strokeWidth={1.6}
        strokeLinecap="round"
        className={cn(
          "fill-none",
          stepped
            ? minesweeperToneClassNames.steppedShine
            : "stroke-play-board",
        )}
      />
    </svg>
  );
}
