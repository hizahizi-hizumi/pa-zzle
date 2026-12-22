import { blueprintColorStyle } from "@/games/light-up/ui/blueprint-colors";

type LightUpGroundProps = {
  drawingTools?: boolean;
};

/** 警備計画の図面を広げた机。 */
export function LightUpGround({ drawingTools = false }: LightUpGroundProps) {
  return (
    <div
      className="relative size-full overflow-hidden bg-(--blueprint-desk)"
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
      {/* 広い画面では盤面が下端まで届くので、盤面の外へ離す。 */}
      <g className="md:-translate-x-[300px]">
        <g transform="translate(22 60) rotate(-9)">
          <rect
            width="128"
            height="24"
            rx="2"
            className="fill-(--blueprint-ruler)"
          />
          <path
            d="M12 0V9M24 0V13M36 0V9M48 0V13M60 0V9M72 0V13M84 0V9M96 0V13M108 0V9"
            className="stroke-(--blueprint-ruler-scale)"
            strokeWidth="2"
          />
        </g>
      </g>
      <g className="md:translate-x-[300px]">
        <g transform="translate(272 88) rotate(-24)">
          <rect width="86" height="13" className="fill-(--blueprint-pencil)" />
          <path
            d="M86 0 108 6.5 86 13Z"
            className="fill-(--blueprint-pencil-wood)"
          />
          <path
            d="M100 4 108 6.5 100 9Z"
            className="fill-(--blueprint-camera)"
          />
          <rect
            x="-12"
            width="12"
            height="13"
            rx="3"
            className="fill-(--blueprint-pencil-eraser)"
          />
        </g>
      </g>
    </svg>
  );
}
