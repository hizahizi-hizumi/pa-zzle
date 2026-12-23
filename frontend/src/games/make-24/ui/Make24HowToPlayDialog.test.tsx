import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";

afterEach(cleanup);

describe("Make24HowToPlayDialog", () => {
  beforeEach(() => {
    render(<Make24HowToPlayDialog open onClose={vi.fn()} />);
  });

  test("ルールのタブで、数の使い方・計算の順・途中の数の順に言うこと", () => {
    const rules = within(screen.getByRole("tabpanel", { name: "ルール" }))
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);

    expect(rules).toEqual([
      "4つの数を全部1回ずつ使って24にします。",
      "引き算と割り算は押した順に計算します。",
      "途中の数はマイナスや分数になってもかまいません。",
    ]);
  });

  test("ルールの例の札を押すと、本番と同じように選べること", () => {
    const example = screen.getByRole("group", { name: "3・5・5・8の例" });
    fireEvent.click(within(example).getByRole("button", { name: "3" }));

    const pressed = within(example).getAllByRole("button", { pressed: true });

    expect(pressed.map((button) => button.textContent)).toEqual(["3"]);
  });
});
