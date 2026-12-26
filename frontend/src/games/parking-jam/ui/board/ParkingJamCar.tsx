import type { ParkingJamVehicle } from "@/games/parking-jam/puzzle/board";
import {
  PARKING_JAM_CELL_UNIT,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

type ParkingJamCarProps = {
  vehicle: ParkingJamVehicle;
  pixelLength: number;
};

type BodyShape = {
  start: number;
  end: number;
  halfWidth: number;
  startRadius: number;
  endRadius: number;
};

const WINDOW_HALF_LENGTH = 19 * PARKING_JAM_CELL_UNIT;
const WINDOW_BULGE_CONTROL = 25 * PARKING_JAM_CELL_UNIT;
const WINDOW_SIDE_INSET = 6 * PARKING_JAM_CELL_UNIT;

const TRUCK_CAB_LENGTH = 30 * PARKING_JAM_CELL_UNIT;

/** 中心を原点に、長い向きを横軸に取り、両端の角の丸みが違う四角を描く。 */
function getBodyPath({
  start,
  end,
  halfWidth: half,
  startRadius,
  endRadius,
}: BodyShape): string {
  return [
    `M${start + startRadius} ${-half}H${end - endRadius}`,
    `Q${end} ${-half} ${end} ${-half + endRadius}V${half - endRadius}`,
    `Q${end} ${half} ${end - endRadius} ${half}H${start + startRadius}`,
    `Q${start} ${half} ${start} ${half - startRadius}V${-half + startRadius}`,
    `Q${start} ${-half} ${start + startRadius} ${-half}Z`,
  ].join("");
}

/** どちらへも出られる車なので、前後を決めずに中央へ1枚だけ置く。 */
function getWindowPath(halfWidth: number): string {
  const half = halfWidth - WINDOW_SIDE_INSET;
  return `M${-WINDOW_HALF_LENGTH} ${-half}H${WINDOW_HALF_LENGTH}Q${WINDOW_BULGE_CONTROL} 0 ${WINDOW_HALF_LENGTH} ${half}H${-WINDOW_HALF_LENGTH}Q${-WINDOW_BULGE_CONTROL} 0 ${-WINDOW_HALF_LENGTH} ${-half}Z`;
}

export function ParkingJamCar({ vehicle, pixelLength }: ParkingJamCarProps) {
  const { x, y, width, height } = parkingJamBoardGeometry.getVehicleBody(
    vehicle,
    pixelLength,
  );
  const horizontal = vehicle.orientation === "horizontal";
  const halfLength = Math.max(width, height) / 2;
  const halfWidth = Math.min(width, height) / 2;
  const isTruck = vehicle.length === 3;
  const { startRadius, endRadius } =
    parkingJamBoardGeometry.getVehicleCornerRadii(vehicle, pixelLength);
  const bodyPath = getBodyPath({
    start: -halfLength,
    end: halfLength,
    halfWidth,
    startRadius,
    endRadius,
  });

  return (
    <g
      transform={`translate(${x + width / 2} ${y + height / 2})${horizontal ? "" : " rotate(-90)"}`}
    >
      <path
        d={bodyPath}
        className={`parking-jam-car__focus-ring ${parkingJamToneClassNames.focusRing}`}
      />
      <path
        d={bodyPath}
        className={`parking-jam-car__selected-ring ${parkingJamToneClassNames.selectedRing}`}
      />
      <path
        d={bodyPath}
        className={
          isTruck
            ? parkingJamToneClassNames.truckCab
            : parkingJamToneClassNames.carBody
        }
      />
      {isTruck ? (
        <path
          d={getBodyPath({
            start: -halfLength,
            end: halfLength - TRUCK_CAB_LENGTH,
            halfWidth,
            startRadius,
            endRadius: startRadius,
          })}
          className={parkingJamToneClassNames.truckBox}
        />
      ) : (
        <path
          d={getWindowPath(halfWidth)}
          className={parkingJamToneClassNames.carWindow}
        />
      )}
    </g>
  );
}
