import { cleanup, render } from "@testing-library/react";
import { createShuttleParkingInitialState } from "@/games/shuttle-parking/puzzle/rules";
import { shuttleParkingTutorialProblem } from "@/games/shuttle-parking/tutorial/tutorial";
import { ShuttleParkingScene } from "@/games/shuttle-parking/ui/board/ShuttleParkingScene";

afterEach(cleanup);

function listCrowdOpacities(cleared: boolean): (string | null)[] {
  const { container } = render(
    <ShuttleParkingScene
      problem={shuttleParkingTutorialProblem}
      state={{
        ...createShuttleParkingInitialState(shuttleParkingTutorialProblem),
        parkedCarIds: [],
      }}
      operation={null}
      interactionDisabled
      onExitCar={vi.fn()}
      cleared={cleared}
    />,
  );
  return [
    ...new Set(
      [...container.querySelectorAll("[data-clear-group]")].map((group) =>
        group.getAttribute("opacity"),
      ),
    ),
  ];
}

describe("ShuttleParkingScene", () => {
  test("クリアの演出を見せ終えた後は、送り出した人たちを並べたままにすること", () => {
    const opacities = listCrowdOpacities(true);

    expect(opacities).toEqual(["1"]);
  });

  test("クリアの前は、送り出した人たちを見せないこと", () => {
    const opacities = listCrowdOpacities(false);

    expect(opacities).toEqual(["0"]);
  });
});
