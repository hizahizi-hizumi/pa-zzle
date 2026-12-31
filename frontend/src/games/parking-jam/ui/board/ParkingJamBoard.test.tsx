import { cleanup, render, screen } from "@testing-library/react";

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
  test("出した車を、すぐ盤面から消すこと", () => {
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
        onMove={vi.fn()}
        onClearAnimationComplete={vi.fn()}
      />,
    );

    const car = screen.queryByLabelText("横向きの車 行2 列1");

    expect(car).toBeNull();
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
