import { blueprintColorStyle } from "@/games/light-up/ui/blueprint-colors";
import { cn } from "@/lib/utils";

type LightUpGroundProps = {
  drawingTools?: boolean;
};

/** 警備計画の図面を広げた机。 */
export function LightUpGround({ drawingTools = false }: LightUpGroundProps) {
  return (
    <div
      className={cn(
        "relative size-full overflow-hidden bg-(--blueprint-desk)",
        drawingTools && "[--browser-bottom-paint:var(--blueprint-desk-edge)]",
      )}
      style={blueprintColorStyle}
    >
      {drawingTools && <DrawingTools />}
    </div>
  );
}

function DrawingTools() {
  return (
    <svg
      viewBox="0 0 400 150"
      aria-hidden="true"
      className="absolute bottom-0 left-1/2 h-[9.5rem] w-[25.333rem] -translate-x-1/2 overflow-visible"
    >
      <rect
        x="-2000"
        y="140"
        width="4400"
        height="20"
        className="fill-(--blueprint-desk-edge)"
      />
      {/* 広い画面では盤面が下端まで届くので、盤面の外へ離す。 */}
      <g className="md:-translate-x-[300px]">
        <g transform="translate(22 60) rotate(-9)">
          <rect width="128" height="24" rx="2" fill="#f3b63f" />
          <path
            d="M12 0V9M24 0V13M36 0V9M48 0V13M60 0V9M72 0V13M84 0V9M96 0V13M108 0V9"
            stroke="#6e4a10"
            strokeWidth="2"
          />
        </g>
      </g>
      <g className="md:translate-x-[300px]">
        <g transform="translate(272 88) rotate(-24)">
          <rect width="86" height="13" fill="#c8413c" />
          <path d="M86 0 108 6.5 86 13Z" fill="#f2dcb8" />
          <path d="M100 4 108 6.5 100 9Z" fill="#2d2a28" />
          <rect x="-12" width="12" height="13" rx="3" fill="#ec9e9a" />
        </g>
      </g>
    </svg>
  );
}
