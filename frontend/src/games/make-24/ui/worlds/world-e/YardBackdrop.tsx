import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";

const TILE = 240;

/** 0以上1未満の、番号ごとに決まったばらつき。 */
function scatter(seed: number): number {
  const value = Math.sin(seed * 127.1) * 43_758.5453;
  return value - Math.floor(value);
}

const stones = Array.from({ length: 230 }, (_, index) => ({
  x: scatter(index + 1) * (TILE - 6) + 3,
  y: scatter(index + 501) * (TILE - 6) + 3,
  size: 1.8 + scatter(index + 901) * 2,
  turn: (index * 47) % 90,
  color: index % 2 === 0 ? yardColors.ballastLight : yardColors.ballastDark,
}));

/** 線路の下に敷きつめた砂利。 */
export function YardBackdrop() {
  return (
    <div className="absolute inset-0">
      <svg className="absolute inset-0 size-full" aria-hidden="true">
        <defs>
          <pattern
            id="yard-ballast"
            width={TILE}
            height={TILE}
            patternUnits="userSpaceOnUse"
          >
            {stones.map(({ x, y, size, turn, color }) => (
              <rect
                key={`${x}-${y}`}
                x={x}
                y={y}
                width={size}
                height={size * 0.8}
                fill={color}
                transform={`rotate(${turn} ${x} ${y})`}
              />
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#yard-ballast)" />
      </svg>
    </div>
  );
}
