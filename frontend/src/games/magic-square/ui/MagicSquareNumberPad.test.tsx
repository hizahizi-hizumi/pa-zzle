import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import type { MagicSquareValueState } from "@/games/magic-square/puzzle/rules";
import { MagicSquareNumberPad } from "@/games/magic-square/ui/MagicSquareNumberPad";

const valueStates: MagicSquareValueState[] = Array.from(
  { length: 16 },
  (_, index): MagicSquareValueState =>
    index === 3 ? "used" : index === 13 ? "selected" : "available",
);

afterEach(cleanup);

describe("MagicSquareNumberPad", () => {
  let onEnterValue: ReturnType<typeof vi.fn<(value: number) => void>>;

  beforeEach(() => {
    onEnterValue = vi.fn();
    render(
      <MagicSquareNumberPad
        size={4}
        valueStates={valueStates}
        canEnterValue
        onEnterValue={onEnterValue}
      />,
    );
  });

  test("1 から 16 までを小さい順に並べること", () => {
    const pad = screen.getByRole("group", { name: "盤面の下に並んだ数" });

    const labels = within(pad)
      .getAllByRole("button")
      .map((button) => button.textContent);

    expect(labels).toEqual(
      Array.from({ length: 16 }, (_, index) => String(index + 1)),
    );
  });

  test("使った数を押せなくし、選んだマスの数を押された状態にすること", () => {
    const pad = screen.getByRole("group", { name: "盤面の下に並んだ数" });

    const states = [
      within(pad).getByText("4").closest("button")?.disabled,
      within(pad)
        .getByText("14")
        .closest("button")
        ?.getAttribute("aria-pressed"),
    ];

    expect(states).toEqual([true, "true"]);
  });

  test("数を押すとその数を入れる操作を知らせること", () => {
    fireEvent.click(
      within(
        screen.getByRole("group", { name: "盤面の下に並んだ数" }),
      ).getByText("7"),
    );

    expect(onEnterValue).toHaveBeenCalledWith(7);
  });
});

describe("数を入れるマスを選んでいない MagicSquareNumberPad", () => {
  test("どの数も押せなくすること", () => {
    render(
      <MagicSquareNumberPad
        size={4}
        valueStates={valueStates}
        canEnterValue={false}
        onEnterValue={vi.fn()}
      />,
    );

    const disabled = within(
      screen.getByRole("group", { name: "盤面の下に並んだ数" }),
    )
      .getAllByRole<HTMLButtonElement>("button")
      .map((button) => button.disabled);

    expect(disabled).toEqual(Array.from({ length: 16 }, () => true));
  });
});

describe("MagicSquareNumberPad の列", () => {
  test.each([
    [4, 8],
    [5, 9],
    [6, 9],
  ])("一辺 %i の盤面の数を %i 列に並べること", (size, columnCount) => {
    render(
      <MagicSquareNumberPad
        size={size}
        valueStates={Array.from(
          { length: size * size },
          (): MagicSquareValueState => "available",
        )}
        canEnterValue
        onEnterValue={vi.fn()}
      />,
    );

    const pad = screen.getByRole("group", { name: "盤面の下に並んだ数" });

    expect(pad.style.getPropertyValue("--play-key-columns")).toBe(
      `repeat(${columnCount}, minmax(0, 1fr))`,
    );
  });
});
