import type { FleetPuzzleFleetCount } from "@/games/fleet-puzzle/puzzle/rules";
import { FleetPuzzleShipPart } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPart";
import { seaColorStyle } from "@/games/fleet-puzzle/ui/sea-colors";

type FleetPuzzleFleetListProps = {
  fleet: readonly FleetPuzzleFleetCount[];
};

function getPartShape(length: number, position: number) {
  if (length === 1) {
    return "single";
  }
  if (position === 0) {
    return "left";
  }
  return position === length - 1 ? "right" : "middle";
}

export function FleetPuzzleFleetList({ fleet }: FleetPuzzleFleetListProps) {
  return (
    <ul
      aria-label="船の一覧"
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1"
      style={seaColorStyle}
    >
      {fleet.flatMap(({ length, requiredCount, foundCount }) =>
        Array.from({ length: requiredCount }, (_, order) => {
          const found = order < foundCount;
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: 同じ長さの船は入れ替わらない。
              key={`${length}:${order}`}
              aria-label={`${length}マスの船${found ? " 見つけた" : ""}`}
              data-found={found || undefined}
              className="flex data-found:opacity-30"
            >
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${length * 100} 100`}
                className="h-3.5"
              >
                {Array.from({ length }, (_, position) => (
                  <g
                    // biome-ignore lint/suspicious/noArrayIndexKey: 船のマスは並びが変わらない。
                    key={position}
                    transform={`translate(${position * 100} 0)`}
                  >
                    <FleetPuzzleShipPart
                      ship={{
                        shape: getPartShape(length, position),
                        connectedSides: length === 1 ? [] : ["left", "right"],
                      }}
                    />
                  </g>
                ))}
              </svg>
            </li>
          );
        }),
      )}
    </ul>
  );
}
