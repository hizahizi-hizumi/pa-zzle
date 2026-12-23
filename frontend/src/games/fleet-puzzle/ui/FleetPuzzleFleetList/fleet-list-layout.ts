import type { FleetPuzzleFleetView } from "@/games/fleet-puzzle/puzzle/board-view";

/** 船の一覧の寸法。船の1マスの幅を 1 とする。 */
export const FLEET_LIST_SHIP_HEIGHT = 1.1;
export const FLEET_LIST_SHIP_GAP = 0.25;
export const FLEET_LIST_GROUP_PADDING = { x: 0.3, y: 0.16 } as const;
export const FLEET_LIST_GROUP_GAP = { x: 0.3, y: 0.12 } as const;

/** 折り返しが端数で早まらない余り。 */
const WRAP_SLACK = 0.05;

/** 一覧の帯の幅と高さの比。いちばん狭い端末のもの。 */
const BAND_ASPECT_RATIO = 343 / 48;

export type FleetListLayout = { width: number; height: number };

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

function getCellSize({ width, height }: FleetListLayout): number {
  return Math.min(BAND_ASPECT_RATIO / width, 1 / height);
}

/** 同じ長さの船を分けずに1段か2段に並べ、船が大きく描けるほうの、帯に収める幅と高さを返す。 */
export function layoutFleetList(fleet: readonly FleetGroup[]): FleetListLayout {
  const splitWidths = fleet
    .slice(1)
    .map((_, index) =>
      Math.max(
        getRowWidth(fleet.slice(0, index + 1)),
        getRowWidth(fleet.slice(index + 1)),
      ),
    );
  const singleRow = {
    width: getRowWidth(fleet) + WRAP_SLACK,
    height: getHeight(1),
  };
  const doubleRow = {
    width: Math.min(...splitWidths) + WRAP_SLACK,
    height: getHeight(2),
  };
  return getCellSize(doubleRow) > getCellSize(singleRow)
    ? doubleRow
    : singleRow;
}
