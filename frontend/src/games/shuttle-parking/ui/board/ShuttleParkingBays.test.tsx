import { cleanup, render } from "@testing-library/react";
import type { ShuttleParkingCarId } from "@/games/shuttle-parking/puzzle/lot";
import { shuttleParkingTutorialProblem } from "@/games/shuttle-parking/tutorial/tutorial";
import { ShuttleParkingBays } from "@/games/shuttle-parking/ui/board/ShuttleParkingBays";

const BAY_PITCH_PX = 50;

function renderBays(carIds: readonly ShuttleParkingCarId[]) {
  return (
    <ShuttleParkingBays
      cars={shuttleParkingTutorialProblem.lot.cars}
      bayCount={3}
      waitingCars={carIds.map((carId) => ({ carId, seatedCount: 0 }))}
      arrival={null}
      deadEndNotice={null}
    />
  );
}

describe("ShuttleParkingBays", () => {
  type GapAnimation = {
    carId: ShuttleParkingCarId;
    offsetX: unknown;
    cancelled: boolean;
  };
  let gapAnimations: GapAnimation[];

  beforeEach(() => {
    gapAnimations = [];
    // jsdom は配置しないので、並び順から位置を作る。
    vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(
      function getBayLeft(this: HTMLElement) {
        const siblings = [...(this.parentElement?.children ?? [])];
        return siblings.indexOf(this) * BAY_PITCH_PX;
      },
    );
    Element.prototype.animate = function animate(
      this: HTMLElement,
      keyframes: Keyframe[],
    ) {
      const gap = {
        carId: Number(this.dataset.carId),
        offsetX: keyframes[0]?.transform,
        cancelled: false,
      };
      gapAnimations.push(gap);
      return {
        cancel() {
          gap.cancelled = true;
        },
      } as Animation;
    } as Element["animate"];
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Reflect.deleteProperty(Element.prototype, "animate");
  });

  test("車が出発しただけなら、残った車を元の枠に見せて、空きを示すこと", () => {
    const { rerender } = render(renderBays([0, 1, 2]));

    rerender(renderBays([1, 2]));

    expect(gapAnimations).toEqual([
      { carId: 1, offsetX: "translateX(50px)", cancelled: false },
      { carId: 2, offsetX: "translateX(50px)", cancelled: false },
    ]);
  });

  test.each([
    ["埋まった枠から車が消えて、次の車が入る", [0, 1, 2], [1, 2, 3]],
    ["待ったで、出発した車が先頭へ戻る", [1, 2], [0, 1, 2]],
  ])(
    "%sなら、残った車を元の枠に見せず、加わった車を隠さないこと",
    (_, before, after) => {
      const { rerender } = render(renderBays(before));

      rerender(renderBays(after));

      expect(gapAnimations).toEqual([]);
    },
  );

  test("空きを見せている途中で次の車が入ったら、残った車をすぐ詰めること", () => {
    const { rerender } = render(renderBays([0, 1]));
    rerender(renderBays([1]));

    rerender(renderBays([1, 2]));

    expect(gapAnimations).toEqual([
      { carId: 1, offsetX: "translateX(50px)", cancelled: true },
    ]);
  });
});
