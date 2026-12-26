import {
  playLiftedOutlineClassNames,
  playPartStyles,
} from "@/components/play-part-styles";
import type { ParkingJamVehicle } from "@/games/parking-jam/puzzle/board";
import {
  PARKING_JAM_CELL_UNIT,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import {
  getParkingJamOutlinePath,
  type ParkingJamShape,
} from "@/games/parking-jam/ui/board/parking-jam-shape";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";
import { cn } from "@/lib/utils";

type ParkingJamCarProps = {
  vehicle: ParkingJamVehicle;
  pixelLength: number;
};

/** 屋根の端から窓の端まで。 */
const ROOF_HALF_LENGTH = 12 * PARKING_JAM_CELL_UNIT;
const WINDOW_LENGTH = 9 * PARKING_JAM_CELL_UNIT;
/** 窓の両端が、車体の縁から離れる幅。屋根の側を広く離し、窓を台形に見せる。 */
const WINDOW_OUTER_INSET = 5.5 * PARKING_JAM_CELL_UNIT;
const WINDOW_ROOF_INSET = 9 * PARKING_JAM_CELL_UNIT;
/** 窓の外側の縁のふくらみ。 */
const WINDOW_BULGE = 3 * PARKING_JAM_CELL_UNIT;

export const PARKING_JAM_TRUCK_CAB_LENGTH = 34 * PARKING_JAM_CELL_UNIT;
const TRUCK_CAB_GAP_PX = 3;
/** 運転席の後ろの端から窓まで。 */
const TRUCK_WINDOW_OFFSET = 13 * PARKING_JAM_CELL_UNIT;

/** 長い向きを横軸に取り、`roofX` から `side` の向きへ開く窓を描く。 */
function getWindowPath(roofX: number, side: 1 | -1, halfWidth: number): string {
  const outerX = roofX + side * WINDOW_LENGTH;
  const roofHalf = halfWidth - WINDOW_ROOF_INSET;
  const outerHalf = halfWidth - WINDOW_OUTER_INSET;
  return [
    `M${roofX} ${-roofHalf}L${outerX} ${-outerHalf}`,
    `Q${outerX + side * WINDOW_BULGE * 2} 0 ${outerX} ${outerHalf}`,
    `L${roofX} ${roofHalf}`,
    `Q${roofX + side * WINDOW_BULGE} 0 ${roofX} ${-roofHalf}Z`,
  ].join("");
}

/** 中心を原点に、長い向きを横軸に取った車体の部分。3マスの車は荷台と運転席に分ける。 */
function listBodyParts(
  vehicle: ParkingJamVehicle,
  halfLength: number,
  halfWidth: number,
  pixelLength: number,
): { body: ParkingJamShape; parts: readonly ParkingJamShape[] } {
  const { start, end } = parkingJamBoardGeometry.getVehicleCornerRadii(
    vehicle,
    pixelLength,
  );
  const body: ParkingJamShape = {
    x: -halfLength,
    y: -halfWidth,
    width: halfLength * 2,
    height: halfWidth * 2,
    radii: [start, end, end, start],
  };
  if (vehicle.length !== 3) {
    return { body, parts: [body] };
  }
  const cabStart = halfLength - PARKING_JAM_TRUCK_CAB_LENGTH;
  return {
    body,
    parts: [
      {
        ...body,
        width:
          body.width -
          PARKING_JAM_TRUCK_CAB_LENGTH -
          TRUCK_CAB_GAP_PX * pixelLength,
        radii: [start, start, start, start],
      },
      {
        ...body,
        x: cabStart,
        width: PARKING_JAM_TRUCK_CAB_LENGTH,
        radii: [start, end, end, start],
      },
    ],
  };
}

/** 2マスの車はどちらへも出られるので、前と後ろを同じ形にする。 */
function listWindowPaths(
  vehicle: ParkingJamVehicle,
  halfLength: number,
  halfWidth: number,
): readonly string[] {
  return vehicle.length === 3
    ? [
        getWindowPath(
          halfLength - PARKING_JAM_TRUCK_CAB_LENGTH + TRUCK_WINDOW_OFFSET,
          1,
          halfWidth,
        ),
      ]
    : ([1, -1] as const).map((side) =>
        getWindowPath(side * ROOF_HALF_LENGTH, side, halfWidth),
      );
}

export function ParkingJamCar({ vehicle, pixelLength }: ParkingJamCarProps) {
  const { x, y, width, height } = parkingJamBoardGeometry.getVehicleBody(
    vehicle,
    pixelLength,
  );
  const horizontal = vehicle.orientation === "horizontal";
  const halfLength = Math.max(width, height) / 2;
  const halfWidth = Math.min(width, height) / 2;
  const { body, parts } = listBodyParts(
    vehicle,
    halfLength,
    halfWidth,
    pixelLength,
  );
  const bodyPath = getParkingJamOutlinePath(body);

  const placement = `translate(${x + width / 2} ${y + height / 2})${horizontal ? "" : " rotate(-90)"}`;

  return (
    <>
      <g transform={placement}>
        <path
          d={bodyPath}
          className={`parking-jam-car__focus-ring ${parkingJamToneClassNames.focusRing}`}
        />
        <path
          d={bodyPath}
          className={`parking-jam-car__focus-ring ${parkingJamToneClassNames.focusRingGap}`}
        />
      </g>
      {/* 縦向きの車でも影が画面の下へ落ちるよう、車体の向きを変える要素の外側で影を付ける。 */}
      <g className="parking-jam-car__body">
        <g transform={placement}>
          {parts.map((part) => (
            <path
              key={part.x}
              d={getParkingJamOutlinePath(part)}
              className={playPartStyles.touch}
            />
          ))}
          {listWindowPaths(vehicle, halfLength, halfWidth).map((path) => (
            <path
              key={path}
              d={path}
              className={parkingJamToneClassNames.carWindow}
            />
          ))}
          <path
            d={bodyPath}
            className={cn(
              "parking-jam-car__selected-ring fill-none",
              playLiftedOutlineClassNames.onLightFace,
            )}
          />
        </g>
      </g>
    </>
  );
}
