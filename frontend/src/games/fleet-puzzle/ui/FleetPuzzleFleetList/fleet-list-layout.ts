import type { FleetPuzzleFleetView } from "@/games/fleet-puzzle/puzzle/board-view";

/** 船の一覧の寸法。船の1マスの幅を 1 とする。 */
export const FLEET_LIST_SHIP_HEIGHT = 1.1;
export const FLEET_LIST_SHIP_GAP = 0.25;
export const FLEET_LIST_GROUP_PADDING = { x: 0.3, y: 0.16 } as const;
export const FLEET_LIST_GROUP_GAP = { x: 0.3, y: 0.12 } as const;

/** 折り返しが端数で早まらない余り。 */
const WRAP_SLACK = 0.05;

export type FleetListRows = { width: number; height: number };

export type FleetListLayout = { single: FleetListRows; double: FleetListRows };

type FleetGroup = Pick<FleetPuzzleFleetView, "length" | "requiredCount">;

function getRowWidth(groups: readonly FleetGroup[]): number {
  const groupWidths = groups.map(
    ({ length, requiredCount }) =>
      length * requiredCount +
      FLEET_LIST_SHIP_GAP * (requiredCount - 1) +
      FLEET_LIST_GROUP_PADDING.x * 2,
  );
  return (
    groupWidths.reduce((total, width) => total + width, 0) +
    FLEET_LIST_GROUP_GAP.x * (groups.length - 1)
  );
}

function getHeight(rowCount: number): number {
  return (
    rowCount * (FLEET_LIST_SHIP_HEIGHT + FLEET_LIST_GROUP_PADDING.y * 2) +
    (rowCount - 1) * FLEET_LIST_GROUP_GAP.y
  );
}

/** 同じ長さの船を分けずに1段と2段に並べたときの、折り返しが起きない幅と高さ。 */
export function layoutFleetList(fleet: readonly FleetGroup[]): FleetListLayout {
  const singleWidth = getRowWidth(fleet);
  const splitWidths = fleet
    .slice(1)
    .map((_, index) =>
      Math.max(
        getRowWidth(fleet.slice(0, index + 1)),
        getRowWidth(fleet.slice(index + 1)),
      ),
    );
  return {
    single: { width: singleWidth + WRAP_SLACK, height: getHeight(1) },
    double: {
      width: Math.min(singleWidth, ...splitWidths) + WRAP_SLACK,
      height: getHeight(2),
    },
  };
}
