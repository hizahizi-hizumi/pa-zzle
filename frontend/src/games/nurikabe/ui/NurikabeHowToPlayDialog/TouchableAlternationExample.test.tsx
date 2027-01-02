import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { HowToPlayExamplePanel } from "@/components/HowToPlayExamplePanel";
import { TouchableAlternationExample } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/TouchableAlternationExample";
import type { PressButton } from "@/games/press-button";

vi.mock("@/lib/audio/sound-effects", () => ({
  REPEATED_SOUND_VARIATION: {},
  defineSoundEffect: (url: string) => ({ url }),
  playSound: vi.fn(),
  prepareSoundEffects: vi.fn(),
}));

afterEach(cleanup);

function renderAlternation(button: PressButton): void {
  render(
    <HowToPlayExamplePanel resettable>
      <TouchableAlternationExample button={button} />
    </HowToPlayExamplePanel>,
  );
}

function getAlternationFigure(): HTMLElement {
  return screen.getByRole("img", { name: /が入れ替わる/ });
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

function pressFirstCell(mouseButton: 0 | 2): void {
  vi.spyOn(getBoard(), "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 4 * CELL_PX, CELL_PX),
  );
  fireEvent.pointerDown(getBoard(), {
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    button: mouseButton,
    clientX: CELL_PX / 2,
    clientY: CELL_PX / 2,
  });
}

describe("TouchableAlternationExample", () => {
  const cases = [
    ["左ボタン", "primary", "押すたびに", ["空白", "壁"], 0],
    ["右クリック", "secondary", "右クリックでは", ["空白", "庭の印"], 2],
  ] as const;

  describe.each(cases)(
    "%s の例の場合",
    (_, button, lead, names, mouseButton) => {
      beforeEach(() => renderAlternation(button));

      test("本番の盤面と同じ姿と名前を、2つ並べること", () => {
        const states = Array.from(
          getAlternationFigure().querySelectorAll("[data-cell]"),
          (cell) => cell.getAttribute("aria-label"),
        );

        expect(states).toEqual(names.map((name) => `1行1列 ${name}`));
        expect(getAlternationFigure().textContent).toBe(names.join(""));
      });

      test("入れ替わる2つの姿と今の姿を伝えること", () => {
        expect(getAlternationFigure().getAttribute("aria-label")).toBe(
          `${lead}${names.join("と")}が入れ替わる。今は空白`,
        );
      });

      test("押すともう一方の姿に変わって図の今の姿も替わり、次も同じマスに手がかりを出すこと", () => {
        pressFirstCell(mouseButton);

        expect(readFirstCellName()).toBe(`1行1列 ${names[1]}`);
        expect(getAlternationFigure().getAttribute("aria-label")).toContain(
          `今は${names[1]}`,
        );
        expect(getHintedCell()).toBe("0");
      });
    },
  );
});
