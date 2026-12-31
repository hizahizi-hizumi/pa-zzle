import { useId } from "react";
import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { SHUTTLE_PARKING_BOARD_DELAY_MS } from "@/games/shuttle-parking/play/exit-timeline";
import type {
  ShuttleParkingCar,
  ShuttleParkingSide,
} from "@/games/shuttle-parking/puzzle/lot";
import {
  CAR_CELL_LENGTH,
  getCarFrontTransform,
  getUpwardCarBodyPath,
} from "@/games/shuttle-parking/ui/board/car-body-shape";
import "@/games/shuttle-parking/ui/board/shuttle-parking-board.css";

type ShuttleParkingVacatedMarkProps = {
  car: Pick<ShuttleParkingCar, "capacity">;
  front: ShuttleParkingSide;
};

export function ShuttleParkingVacatedMark({
  car,
  front,
}: ShuttleParkingVacatedMarkProps) {
  const filterId = `shuttle-parking-vacated-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const length = car.capacity * CAR_CELL_LENGTH;
  const horizontal = front === "left" || front === "right";
  return (
    <svg
      viewBox={
        horizontal
          ? `0 0 ${length} ${CAR_CELL_LENGTH}`
          : `0 0 ${CAR_CELL_LENGTH} ${length}`
      }
      aria-hidden="true"
      className="shuttle-parking-vacated block size-full"
      style={{ animationDuration: `${SHUTTLE_PARKING_BOARD_DELAY_MS}ms` }}
    >
      <PlayRecessFilter id={filterId} depth="shallow" unitsPerPixel={2} />
      <g filter={`url(#${filterId})`}>
        <path
          d={getUpwardCarBodyPath(length)}
          transform={getCarFrontTransform(front, length)}
          className="fill-play-recess"
        />
      </g>
    </svg>
  );
}
