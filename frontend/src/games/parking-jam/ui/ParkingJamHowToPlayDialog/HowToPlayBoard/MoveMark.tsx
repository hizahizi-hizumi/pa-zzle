import { HowToPlayVerdictMark } from "@/components/HowToPlayVerdictMark";
import type {
  ParkingJamDirection,
  ParkingJamVehicle,
} from "@/games/parking-jam/puzzle/board";
import type { ParkingJamViewBox } from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import type { ParkingJamExampleMoveMark } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/example-board";
import {
  getVehicleEndPoint,
  placeAt,
} from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/HowToPlayBoard/figure-placement";

type MoveMarkProps = {
  viewBox: ParkingJamViewBox;
  vehicle: ParkingJamVehicle;
  mark: ParkingJamExampleMoveMark;
};

/** 札には大きさの下限があるので、手がかりの枠と重ならない距離を画面上の長さで取る。 */
const MARK_GAP = "calc(max(4px, var(--parking-jam-figure-cell) * 0.08) + 2px)";

const markTransforms = {
  up: `translate(-50%, calc(-100% - ${MARK_GAP}))`,
  right: `translate(${MARK_GAP}, -50%)`,
  down: `translate(-50%, ${MARK_GAP})`,
  left: `translate(calc(-100% - ${MARK_GAP}), -50%)`,
} as const satisfies Record<ParkingJamDirection, string>;

/** 本番の操作矢印と判定を混同させず、矢印が出ても判定を残す。 */
export function MoveMark({ viewBox, vehicle, mark }: MoveMarkProps) {
  const point = getVehicleEndPoint(vehicle, mark.direction);
  return (
    <span
      data-testid="move-mark"
      data-move-mark={`${mark.vehicleId}:${mark.direction}`}
      data-allowed={mark.allowed}
      className="absolute flex size-[max(16px,calc(var(--parking-jam-figure-cell)*0.36))]"
      style={{
        ...placeAt(viewBox, point.x, point.y),
        transform: markTransforms[mark.direction],
      }}
    >
      <HowToPlayVerdictMark
        verdict={mark.allowed ? "allowed" : "disallowed"}
        placement="board-tag"
      />
    </span>
  );
}
