import { act, cleanup, render, screen } from "@testing-library/react";
import {
  createShuttleParkingExitTimeline,
  SHUTTLE_PARKING_BOARD_DELAY_MS,
} from "@/games/shuttle-parking/play/exit-timeline";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";
import { shuttleParkingTutorialProblem } from "@/games/shuttle-parking/tutorial/tutorial";
import { ShuttleParkingScene } from "@/games/shuttle-parking/ui/board/ShuttleParkingScene";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type ExitedScene = {
  state: ShuttleParkingState;
  operation: ShuttleParkingOperation | null;
};

const initialScene: ExitedScene = {
  state: createShuttleParkingInitialState(shuttleParkingTutorialProblem),
  operation: null,
};

function exitCar(
  { state, operation }: ExitedScene,
  carId: ShuttleParkingCarId,
): ExitedScene {
  const exit = exitShuttleParkingCar(
    shuttleParkingTutorialProblem,
    state,
    carId,
  );
  if (exit.outcome !== "exited") {
    throw new Error(`Car ${carId} must exit`);
  }
  return {
    state: exit.state,
    operation: {
      id: (operation?.id ?? 0) + 1,
      type: "exited",
      carId,
      timeline: createShuttleParkingExitTimeline(state, carId, exit.events),
      startedAt: Date.now(),
    },
  };
}

function renderScene(
  scene: ExitedScene,
  progress: { clearing?: boolean; cleared?: boolean } = {},
) {
  return (
    <ShuttleParkingScene
      problem={shuttleParkingTutorialProblem}
      state={scene.state}
      operation={scene.operation}
      interactionDisabled={false}
      onExitCar={vi.fn()}
      {...progress}
    />
  );
}

function listWaitingCarIds(): number[] {
  const bays = screen.getByRole("list", { name: /^待機枠/ });
  return Array.from(bays.querySelectorAll("[data-car-id]"), (car) =>
    Number(car.getAttribute("data-car-id")),
  );
}

function countArrivalMarks(container: HTMLElement) {
  return {
    outlined: container.querySelectorAll(
      '[data-car-id="5"] .shuttle-parking-arrived',
    ).length,
    vacated: container.querySelectorAll(".shuttle-parking-vacated").length,
  };
}

function showsClearedScene(cleared: boolean): boolean {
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
  return container.querySelector("[data-cleared]") !== null;
}

describe("ShuttleParkingScene", () => {
  test("クリアの後に並べる人を、列に並んでいた人数にすること", () => {
    const { container } = render(
      <ShuttleParkingScene
        problem={shuttleParkingTutorialProblem}
        state={createShuttleParkingInitialState(shuttleParkingTutorialProblem)}
        operation={null}
        interactionDisabled
        onExitCar={vi.fn()}
        cleared
      />,
    );

    const people = container.querySelectorAll("[data-clear-person]");

    expect(people).toHaveLength(
      shuttleParkingTutorialProblem.passengers.length,
    );
  });

  test("クリアの演出を見せ終えた後は、送り出した姿のままにすること", () => {
    expect(showsClearedScene(true)).toBe(true);
  });

  test("クリアの前は、送り出した姿を見せないこと", () => {
    expect(showsClearedScene(false)).toBe(false);
  });

  describe("車を出した直後の場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    test("待機枠に入った車の輪郭と、元の所の跡を出し、出せない車を押しても残すこと", () => {
      const exited = exitCar(initialScene, 5);
      const { container, rerender } = render(renderScene(initialScene));

      rerender(renderScene(exited));
      const afterExit = countArrivalMarks(container);
      rerender(
        renderScene({
          state: exited.state,
          operation: { id: 2, type: "blocked", carId: 0, reason: "dead-end" },
        }),
      );

      expect(afterExit).toEqual({ outlined: 1, vacated: 1 });
      expect(countArrivalMarks(container)).toEqual(afterExit);
    });

    test("開き直したときは、輪郭も跡も出さないこと", () => {
      const { container } = render(renderScene(exitCar(initialScene, 5)));

      expect(listWaitingCarIds()).toEqual([5]);
      expect(countArrivalMarks(container)).toEqual({ outlined: 0, vacated: 0 });
    });

    test("動きを減らす設定で最後の車を出したら、並べた人に跡を重ねないこと", () => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      const { container, rerender } = render(renderScene(initialScene));

      rerender(renderScene(exitCar(initialScene, 5), { clearing: true }));

      expect(container.querySelector("[data-cleared]")).not.toBeNull();
      expect(countArrivalMarks(container).vacated).toBe(0);
    });
  });

  describe("続けて車を出した場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    });

    test("枠が足りない間は、先に出発する車から消し、出したばかりの車を待機枠に見せること", () => {
      const first = exitCar(initialScene, 5);
      const second = exitCar(first, 2);
      const third = exitCar(second, 0);
      const { rerender } = render(renderScene(initialScene));

      rerender(renderScene(first));
      rerender(renderScene(second));
      const beforeThird = listWaitingCarIds();
      rerender(renderScene(third));

      expect(beforeThird).toEqual([5, 2]);
      expect(listWaitingCarIds()).toEqual([2, 0]);
    });
  });

  // クリア直後に開き直すと、最後の車の乗車の途中でも結果から始まる。
  describe("最後の車の乗車の途中で結果へ進んだ場合", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    });

    test("乗っている途中の車を残さず、今の状態を見せること", () => {
      const exited = exitCar(initialScene, 5);
      const { rerender } = render(renderScene(initialScene));

      rerender(renderScene(exited));
      act(() => {
        vi.advanceTimersByTime(SHUTTLE_PARKING_BOARD_DELAY_MS);
      });
      const boardingCarIds = listWaitingCarIds();
      rerender(renderScene(exited, { cleared: true }));

      expect(boardingCarIds).toEqual([5]);
      expect(listWaitingCarIds()).toEqual([]);
    });
  });
});
