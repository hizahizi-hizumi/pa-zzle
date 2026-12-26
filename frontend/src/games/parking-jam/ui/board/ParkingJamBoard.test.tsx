import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import type { ParkingJamBoard as ParkingJamBoardDefinition } from "@/games/parking-jam/puzzle/board";
import { ParkingJamBoard } from "@/games/parking-jam/ui/board/ParkingJamBoard";

afterEach(cleanup);

const board: ParkingJamBoardDefinition = {
  width: 5,
  height: 5,
  vehicles: [
    { id: "moved", row: 1, column: 0, orientation: "horizontal", length: 2 },
    { id: "parked", row: 0, column: 3, orientation: "vertical", length: 2 },
  ],
  fixedAreas: [],
  roadOpenings: [{ side: "right", startOffset: 1, length: 1 }],
};

describe("ParkingJamBoard", () => {
  describe("車が出ていった直後の場合", () => {
    const onMove = vi.fn();

    beforeEach(() => {
      onMove.mockClear();
      render(
        <ParkingJamBoard
          board={board}
          state={{ remainingVehicleIds: ["parked"] }}
          selectedVehicleId={null}
          operation={{
            id: 1,
            type: "exited",
            vehicleId: "moved",
            direction: "right",
          }}
          interactionDisabled={false}
          clearing={false}
          onSelectVehicle={vi.fn()}
          onMove={onMove}
          onClearAnimationComplete={vi.fn()}
        />,
      );
    });

    test("出た車をスワイプしても、`onMove` を呼ばないこと", () => {
      const car = screen.getByLabelText("横向きの車 行2 列1");

      fireEvent.pointerDown(car, { pointerId: 1, clientX: 20, clientY: 20 });
      fireEvent.pointerUp(car, { pointerId: 1, clientX: 70, clientY: 22 });

      expect(onMove).not.toHaveBeenCalled();
    });
  });

  describe("車が走り終える前に次の車を出した場合", () => {
    beforeEach(() => {
      const props = {
        board,
        selectedVehicleId: null,
        interactionDisabled: false,
        clearing: false,
        onSelectVehicle: vi.fn(),
        onMove: vi.fn(),
        onClearAnimationComplete: vi.fn(),
      };
      const { rerender } = render(
        <ParkingJamBoard
          {...props}
          state={{ remainingVehicleIds: ["parked"] }}
          operation={{
            id: 1,
            type: "exited",
            vehicleId: "moved",
            direction: "right",
          }}
        />,
      );
      rerender(
        <ParkingJamBoard
          {...props}
          state={{ remainingVehicleIds: [] }}
          operation={{
            id: 2,
            type: "exited",
            vehicleId: "parked",
            direction: "up",
          }}
        />,
      );
    });

    test("前に出した車を、走り終えるまで残すこと", () => {
      const earlierCar = screen.getByLabelText("横向きの車 行2 列1");

      expect(earlierCar.getAttribute("class")).toContain(
        "parking-jam-car--exit-right",
      );
    });
  });

  describe("出られない向きへ動かした直後の場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <ParkingJamBoard
          board={board}
          state={{ remainingVehicleIds: ["moved", "parked"] }}
          selectedVehicleId={null}
          operation={{
            id: 1,
            type: "blocked",
            vehicleId: "moved",
            direction: "right",
          }}
          interactionDisabled={false}
          clearing={false}
          onSelectVehicle={vi.fn()}
          onMove={vi.fn()}
          onClearAnimationComplete={vi.fn()}
        />,
      ));
    });

    test("当たった物を囲む印を置くこと", () => {
      const marks = container.querySelectorAll(".parking-jam-blocker-mark");

      expect(marks).toHaveLength(1);
    });
  });
});
