/** 1マスを 100×100 とした座標。ビルは自分のマスの中だけに描き、奥のマスを隠さない。 */
export const LOT_UNITS = 100;

const roofDepth = 40;
const wallBottom = 94;
const tallestWallHeight = 46;

export const buildingLeft = 14;
export const buildingWidth = 72;

export type FloorGeometry = { y: number; height: number };

export type BuildingGeometry = {
  roof: { y: number; height: number };
  wall: { y: number; height: number };
  /** 下の階から並べる。 */
  floors: readonly FloorGeometry[];
};

export function getBuildingGeometry(
  size: number,
  height: number,
): BuildingGeometry {
  const floorHeight = tallestWallHeight / size;
  const wallTop = wallBottom - floorHeight * height;
  return {
    roof: { y: wallTop - roofDepth, height: roofDepth },
    wall: { y: wallTop, height: floorHeight * height },
    floors: Array.from({ length: height }, (_, floor) => ({
      y: wallBottom - floorHeight * (floor + 1),
      height: floorHeight,
    })),
  };
}
