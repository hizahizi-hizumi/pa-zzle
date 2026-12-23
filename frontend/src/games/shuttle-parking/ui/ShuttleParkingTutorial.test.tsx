import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { shuttleParkingTutorial } from "@/games/shuttle-parking/tutorial/tutorial";
import { ShuttleParkingTutorial } from "@/games/shuttle-parking/ui/ShuttleParkingTutorial";
import {
  finishTutorialIntro,
  performTutorialAction,
  startTutorial,
} from "@/games/tutorial";

const { steps, completion } = shuttleParkingTutorial;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function getScreen(): HTMLElement {
  return screen.getByRole("dialog", { name: "送迎パーキング" });
}

function shown(text: string): string {
  return text.replaceAll("\n", " ");
}

function getCar(carId: number): HTMLElement {
  const car = getScreen().querySelector(`button[data-car-id="${carId}"]`);
  if (!(car instanceof HTMLElement)) throw new Error(`car ${carId}`);
  return car;
}

function listPointedCars(): number[] {
  return Array.from(
    getScreen().querySelectorAll("button[data-car-id]"),
  ).flatMap((car) =>
    car.querySelector('[data-tutorial-cue="pointer"]')
      ? [Number(car.getAttribute("data-car-id"))]
      : [],
  );
}

function press(carId: number): void {
  fireEvent.click(getCar(carId));
}

/** 本編を始め、`carIds` の順に出した所の進み具合。 */
function createProgressAfter(carIds: readonly number[]) {
  return carIds.reduce(
    (progress, carId) =>
      performTutorialAction(shuttleParkingTutorial, progress, {
        type: "exit",
        carId,
      }),
    finishTutorialIntro(startTutorial(shuttleParkingTutorial)),
  );
}

describe("ShuttleParkingTutorial", () => {
  let playStart: TutorialPlayStart;

  function renderAfter(carIds: readonly number[]): void {
    render(
      <ShuttleParkingTutorial
        open
        playStart={playStart}
        initialProgress={createProgressAfter(carIds)}
        onClose={vi.fn()}
      />,
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    // 動きを減らす設定にして、出庫の動きを待たずに次の手順へ進める。
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true }) as MediaQueryList),
    );
    playStart = { difficulty: "1", onStart: vi.fn<() => void>() };
  });

  test("最初の手順で、印の車を指さして操作の一言を出すこと", () => {
    renderAfter([]);

    expect(listPointedCars()).toEqual([steps[0]!.carId]);
    expect(
      within(getScreen()).getByText(shown(steps[0]!.message.headline)),
    ).toBeTruthy();
  });

  test("前を塞がれた車を押すと、出られないわけを返すこと", () => {
    renderAfter([]);

    press(2);

    expect(within(getScreen()).getByText(/前に車があるので/)).toBeTruthy();
  });

  test("印の車を2台出した後の読みの手順では、印を付けないこと", () => {
    renderAfter([5, 2]);

    expect(listPointedCars()).toEqual([]);
    expect(
      within(getScreen()).getByText(shown(steps[2]!.message.headline)),
    ).toBeTruthy();
  });

  describe("読みの手順で手詰まりになった場合", () => {
    function getUndoButton(): HTMLElement {
      return within(getScreen()).getByRole("button", { name: "待った" });
    }

    beforeEach(() => renderAfter([5, 2, 4]));

    test("わけを出して「待った」を指すこと", () => {
      const cue = getUndoButton().parentElement?.querySelector(
        '[data-tutorial-cue="pointer"]',
      );

      expect(
        within(getScreen()).getByText(/誰も乗れず 手詰まりです/),
      ).toBeTruthy();
      expect(cue).toBeTruthy();
    });

    test("「待った」を押すと、車を戻して読みの手順の一言に戻ること", () => {
      fireEvent.click(getUndoButton());

      expect(getCar(4)).toBeTruthy();
      expect(
        within(getScreen()).getByText(shown(steps[2]!.message.headline)),
      ).toBeTruthy();
    });
  });

  describe("最後の車を出した場合", () => {
    beforeEach(() => {
      renderAfter([5, 2, 0, 3, 1]);
      press(4);
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
    });

    test("完成の一言を出すこと", () => {
      expect(
        within(getScreen()).getByText(completion.home.headline),
      ).toBeTruthy();
    });

    test("レベル1を遊ぶボタンで本番を始めること", () => {
      fireEvent.click(
        within(getScreen()).getByRole("button", { name: "レベル 1を遊ぶ" }),
      );

      expect(playStart.onStart).toHaveBeenCalledOnce();
    });
  });
});
