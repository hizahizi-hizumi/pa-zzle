import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  type LucideIcon,
} from "lucide-react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type {
  ParkingJamBoard,
  ParkingJamDirection,
} from "@/games/parking-jam/puzzle/board";
import { PARKING_JAM_DIRECTION_MARK_RADIUS } from "@/games/parking-jam/ui/board/ParkingJamDirectionMark";
import {
  PARKING_JAM_FIGURE_PIXEL_LENGTH,
  type ParkingJamViewBox,
  parkingJamBoardGeometry,
} from "@/games/parking-jam/ui/board/parking-jam-board-geometry";
import type { ParkingJamExampleHint } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/example-board";
import type { ParkingJamHowToPlayGesture } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/figure-boards";
import {
  getDirectionControl,
  placeAt,
  placeRect,
} from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog/HowToPlayBoard/figure-placement";

type BoardHintProps = {
  board: ParkingJamBoard;
  viewBox: ParkingJamViewBox;
  hint: ParkingJamExampleHint;
  gesture: ParkingJamHowToPlayGesture;
};

const swipeArrows = {
  up: ArrowUp,
  right: ArrowRight,
  down: ArrowDown,
  left: ArrowLeft,
} as const satisfies Record<ParkingJamDirection, LucideIcon>;

/** 図の地はテーマによらず明るいので、いつも明るい地の色の手がかりを使う。矢印の向きを指で隠さない。 */
export function BoardHint({ board, viewBox, hint, gesture }: BoardHintProps) {
  const vehicle = board.vehicles.find(({ id }) => id === hint.vehicleId);
  const control = vehicle && getDirectionControl(vehicle, hint.direction);
  if (!vehicle || !control) {
    return null;
  }
  if (hint.target === "arrow") {
    return (
      <span
        data-testid="board-hint"
        data-hint-target="arrow"
        data-hinted-vehicle={vehicle.id}
        className="absolute"
        style={placeRect(
          viewBox,
          { x: control.cx, y: control.cy, width: 0, height: 0 },
          PARKING_JAM_DIRECTION_MARK_RADIUS,
        )}
      >
        <HowToPlayPressHint
          frame="outside"
          outline="round"
          pointer="outside-corner"
          ground="light"
        />
      </span>
    );
  }
  const SwipeArrow = swipeArrows[hint.direction];
  return (
    <>
      <span
        data-testid="board-hint"
        data-hint-target="vehicle"
        data-hinted-vehicle={vehicle.id}
        data-swipe-direction={gesture === "swipe" ? hint.direction : undefined}
        className="absolute"
        style={placeRect(
          viewBox,
          parkingJamBoardGeometry.getVehicleBody(
            vehicle,
            PARKING_JAM_FIGURE_PIXEL_LENGTH,
          ),
          0,
        )}
      >
        <HowToPlayPressHint
          frame="outside"
          outline="rounded"
          pointer="fingertip-on-center"
          ground="light"
        />
      </span>
      {gesture === "swipe" ? (
        <span
          aria-hidden="true"
          className="absolute flex size-[max(16px,calc(var(--parking-jam-figure-cell)*0.32))] -translate-1/2 text-black/80"
          style={placeAt(viewBox, control.cx, control.cy)}
        >
          <SwipeArrow
            className="absolute inset-0 size-full text-white"
            strokeWidth={7}
          />
          <SwipeArrow className="relative size-full" strokeWidth={3} />
        </span>
      ) : null}
    </>
  );
}
