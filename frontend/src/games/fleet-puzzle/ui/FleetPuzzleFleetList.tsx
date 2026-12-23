import type { FleetPuzzleFleetView } from "@/games/fleet-puzzle/puzzle/board-view";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";
import { cn } from "@/lib/utils";

type FleetPuzzleFleetListProps = {
  fleet: readonly FleetPuzzleFleetView[];
};

const CELL_LENGTH = 11;
const SHIP_HEIGHT = 12;

/** 船を大きく描いても、いちばん狭い端末で1段に収まるマスの数。 */
const ROOMY_FLEET_CELL_COUNT = 14;

function getSilhouettePath(length: number): string {
  const right = length * CELL_LENGTH - 1;
  return `M1 6C1.8 3.4 4 1.6 7 1.6H${right - 6}C${right - 3} 1.6 ${right - 0.8} 3.4 ${right} 6C${right - 0.8} 8.6 ${right - 3} 10.4 ${right - 6} 10.4H7C4 10.4 1.8 8.6 1 6Z`;
}

function renderShip(length: number, found: boolean, sizeClassName: string) {
  const width = length * CELL_LENGTH;
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${SHIP_HEIGHT}`}
      className={sizeClassName}
    >
      <g className={found ? "fill-(--sea-found-ship)" : "fill-(--sea-ink)"}>
        {length === 1 ? (
          <circle cx={CELL_LENGTH / 2} cy={SHIP_HEIGHT / 2} r={4.6} />
        ) : (
          <path d={getSilhouettePath(length)} />
        )}
      </g>
      {found ? (
        <path
          d={`M${width / 2 - 3} 6l2.2 2.4 4-4.6`}
          className="fill-none stroke-(--sea-water)"
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        Array.from({ length }, (_, position) => (
          <circle
            // biome-ignore lint/suspicious/noArrayIndexKey: 船のマスは並びが変わらない。
            key={position}
            cx={(position + 0.5) * CELL_LENGTH}
            cy={SHIP_HEIGHT / 2}
            r={1.5}
            className="fill-(--sea-ground)"
          />
        ))
      )}
    </svg>
  );
}

/** まだ見つけていない船はマスの数だけ点を並べて濃く、見つけた船は薄くして印を付ける。 */
export function FleetPuzzleFleetList({ fleet }: FleetPuzzleFleetListProps) {
  const cellCount = fleet.reduce(
    (total, { length, requiredCount }) => total + length * requiredCount,
    0,
  );
  const sizeClassName =
    cellCount <= ROOMY_FLEET_CELL_COUNT ? "h-4.5" : "h-3 lg:h-4.5";
  return (
    <ul
      aria-label="船の一覧"
      className="flex flex-wrap items-center justify-center gap-1"
      style={seaColorStyle}
    >
      {fleet.map(({ length, requiredCount, foundCount, violated }) => (
        <li
          key={length}
          aria-label={`${length}マスの船 ${requiredCount}隻中${Math.min(foundCount, requiredCount)}隻${violated ? " 決まりに反している" : ""}`}
          className={cn(
            "flex gap-1 rounded-full px-1 py-0.5",
            violated && "shadow-[0_0_0_1.5px_var(--sea-alert)]",
          )}
        >
          {Array.from({ length: requiredCount }, (_, order) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: 同じ長さの船は入れ替わらない。
              key={order}
              className="flex"
            >
              {renderShip(length, order < foundCount, sizeClassName)}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}
