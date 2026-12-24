import { useId } from "react";

const TILE_WIDTH_PX = 64;
const TILE_HEIGHT_PX = 32;

export function KotobaAteGround() {
  const patternId = useId();
  return (
    <div className="relative size-full bg-[#e6e3da]">
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <pattern
            id={patternId}
            width={TILE_WIDTH_PX}
            height={TILE_HEIGHT_PX * 2}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M0 0H${TILE_WIDTH_PX}M0 ${TILE_HEIGHT_PX}H${TILE_WIDTH_PX}M0 0V${TILE_HEIGHT_PX}M${TILE_WIDTH_PX / 2} ${TILE_HEIGHT_PX}V${TILE_HEIGHT_PX * 2}`}
              fill="none"
              strokeWidth={2}
              className="stroke-[#dedad0]"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
