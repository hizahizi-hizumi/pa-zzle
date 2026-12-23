import { cleanup, render } from "@testing-library/react";

import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/use-ship-decision";
import type { FleetPuzzleFleetView } from "@/games/fleet-puzzle/puzzle/board-view";
import { FleetPuzzleFleetList } from "@/games/fleet-puzzle/ui/FleetPuzzleFleetList";

function createFleet(foundCount: number): FleetPuzzleFleetView[] {
  return [
    { length: 3, requiredCount: 1, foundCount: 1, violated: false },
    { length: 2, requiredCount: 3, foundCount, violated: false },
  ];
}

const shipDecision: FleetPuzzleShipDecision = {
  id: 0,
  ships: [[4, 5]],
  operationId: null,
};

describe("FleetPuzzleFleetList", () => {
  let animatedOrders: number[];

  function renderDecision(reduced: boolean) {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    const { container, rerender } = render(
      <FleetPuzzleFleetList fleet={createFleet(1)} />,
    );
    animatedOrders = [];
    Element.prototype.animate = function animate() {
      const ships = [...container.querySelectorAll("li > span")];
      animatedOrders.push(ships.indexOf(this));
      return {} as Animation;
    };
    rerender(
      <FleetPuzzleFleetList
        fleet={createFleet(2)}
        shipDecision={shipDecision}
      />,
    );
  }

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  test("船が決まると、印の付いた船だけを弾ませること", () => {
    renderDecision(false);

    expect(animatedOrders).toEqual([2]);
  });

  test("動きを減らす設定では、弾ませないこと", () => {
    renderDecision(true);

    expect(animatedOrders).toEqual([]);
  });
});
