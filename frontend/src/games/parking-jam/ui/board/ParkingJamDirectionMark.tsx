import type {
  ParkingJamDirection,
  ParkingJamVehicle,
} from "@/games/parking-jam/puzzle/board";
import { PARKING_JAM_TRUCK_CAB_LENGTH } from "@/games/parking-jam/ui/board/ParkingJamCar";
import {
  PARKING_JAM_CELL_UNIT,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import { parkingJamToneClassNames } from "@/games/parking-jam/ui/board/parking-jam-tone";

export type ParkingJamDirectionControl = {
  direction: ParkingJamDirection;
  cx: number;
  cy: number;
  path: string;
};

const CONTROL_END_INSET = 14 * PARKING_JAM_CELL_UNIT;
/** 3マスの車では、運転席の窓に重ねず、荷台の端に置く。 */
const TRUCK_FRONT_CONTROL_INSET =
  PARKING_JAM_TRUCK_CAB_LENGTH + 18 * PARKING_JAM_CELL_UNIT;
export const PARKING_JAM_DIRECTION_MARK_RADIUS = 11 * PARKING_JAM_CELL_UNIT;
const ARROW = {
  back: 2.2 * PARKING_JAM_CELL_UNIT,
  tip: 2.6 * PARKING_JAM_CELL_UNIT,
  half: 4.5 * PARKING_JAM_CELL_UNIT,
} as const;

export function getParkingJamDirectionControls(
  vehicle: ParkingJamVehicle,
  pixelLength: number,
): ParkingJamDirectionControl[] {
  const { x, y, width, height } = parkingJamBoardGeometry.getVehicleBody(
    vehicle,
    pixelLength,
  );
  const { back, tip, half } = ARROW;
  const frontInset =
    vehicle.length === 3 ? TRUCK_FRONT_CONTROL_INSET : CONTROL_END_INSET;

  if (vehicle.orientation === "horizontal") {
    const cy = y + height / 2;
    const left = x + CONTROL_END_INSET;
    const right = x + width - frontInset;
    return [
      {
        direction: "left",
        cx: left,
        cy,
        path: `M ${left + back} ${cy - half} L ${left - tip} ${cy} L ${left + back} ${cy + half}`,
      },
      {
        direction: "right",
        cx: right,
        cy,
        path: `M ${right - back} ${cy - half} L ${right + tip} ${cy} L ${right - back} ${cy + half}`,
      },
    ];
  }

  const cx = x + width / 2;
  const up = y + frontInset;
  const down = y + height - CONTROL_END_INSET;
  return [
    {
      direction: "up",
      cx,
      cy: up,
      path: `M ${cx - half} ${up + back} L ${cx} ${up - tip} L ${cx + half} ${up + back}`,
    },
    {
      direction: "down",
      cx,
      cy: down,
      path: `M ${cx - half} ${down - back} L ${cx} ${down + tip} L ${cx + half} ${down - back}`,
    },
  ];
}

type ParkingJamDirectionMarkProps = {
  control: ParkingJamDirectionControl;
};

export function ParkingJamDirectionMark({
  control,
}: ParkingJamDirectionMarkProps) {
  return (
    <>
      <circle
        cx={control.cx}
        cy={control.cy}
        r={PARKING_JAM_DIRECTION_MARK_RADIUS}
        className={`parking-jam-direction-control__surface ${parkingJamToneClassNames.directionButton}`}
      />
      <path
        d={control.path}
        className={`pointer-events-none ${parkingJamToneClassNames.directionArrow}`}
      />
    </>
  );
}
