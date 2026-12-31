import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import type { NurikabeCycleDirection } from "@/games/nurikabe/puzzle/transitions";
import { TouchableCycleExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableCycleExample";

vi.mock("@/lib/audio/sound-effects", () => ({
  cancelPendingSounds: vi.fn(),
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(cleanup);

function renderCycle(direction: NurikabeCycleDirection): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableCycleExample direction={direction} />
    </HowToPlayExamplePanel>,
  );
}

function getCycleFigure(): HTMLElement {
  return screen.getByRole("img", { name: /の順に変わる/ });
}

function getBoard(): HTMLElement {
  return screen.getByRole("group", { name: /^ぬりかべ盤面/ });
}

function readFirstCellName(): string | null {
  return (
    within(getBoard()).getAllByRole("button")[0]?.getAttribute("aria-label") ??
    null
  );
}

function getHintedCell(): string | null {
  return (
    document
      .querySelector("[data-hinted-cell]")
      ?.getAttribute("data-hinted-cell") ?? null
  );
}

const CELL_PX = 100;

function pressFirstCell(button: 0 | 2): void {
  vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 4 * CELL_PX, CELL_PX),
  );
  fireEvent.pointerDown(getBoard(), {
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    button,
    clientX: CELL_PX / 2,
    clientY: CELL_PX / 2,
  });
}

describe("TouchableCycleExample", () => {
  const cases = [
    ["forward", "押すたびに", ["空白", "壁", "庭の印", "空白"], 0],
    ["backward", "右クリックでは", ["空白", "庭の印", "壁", "空白"], 2],
  ] as const;

  describe.each(cases)(
    "%s の順に巡る例の場合",
    (direction, lead, names, button) => {
      beforeEach(() => renderCycle(direction));

      test("本番の盤面と同じ姿と名前を、巡る順に並べること", () => {
        const states = Array.from(
          getCycleFigure().querySelectorAll("[data-cell]"),
          (cell) => cell.getAttribute("aria-label"),
        );

        expect(states).toEqual(names.map((name) => `1行1列 ${name}`));
        expect(getCycleFigure().textContent).toBe(names.join(""));
      });

      test("巡る順と今の姿を伝えること", () => {
        expect(getCycleFigure().getAttribute("aria-label")).toBe(
          `${lead}${names.join("、")}の順に変わる。今は空白`,
        );
      });

      test("押すと次の姿に変わって図の今の姿も替わり、次も同じマスに手がかりを出すこと", () => {
        pressFirstCell(button);

        expect(readFirstCellName()).toBe(`1行1列 ${names[1]}`);
        expect(getCycleFigure().getAttribute("aria-label")).toContain(
          `今は${names[1]}`,
        );
        expect(getHintedCell()).toBe("0");
      });
    },
  );
});
