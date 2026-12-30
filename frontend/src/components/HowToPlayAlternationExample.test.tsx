import { cleanup, render, screen } from "@testing-library/react";

import { HowToPlayAlternationExample } from "@/components/HowToPlayAlternationExample";

afterEach(cleanup);

describe("HowToPlayAlternationExample", () => {
  beforeEach(() => {
    render(
      <HowToPlayAlternationExample
        renderFrame={(index, current) => (
          <span data-frame={index} data-current={current || undefined} />
        )}
        frameNames={["空白", "壁"]}
        currentFrame={1}
        label="押すたびに空白と壁が入れ替わる。今は壁"
        example={<button type="button">触れるマス</button>}
      />,
    );
  });

  test("2つの姿の図を1枚の絵として読み上げ、触れる例は押せるまま置くこと", () => {
    const figure = screen.queryByRole("img", {
      name: "押すたびに空白と壁が入れ替わる。今は壁",
    });
    const example = screen.queryByRole("button", { name: "触れるマス" });

    expect(figure).not.toBeNull();
    expect(example).not.toBeNull();
  });

  test("今の姿にあたる姿だけを、今の姿として描かせること", () => {
    const current = Array.from(
      document.querySelectorAll("[data-frame]"),
      (frame) => frame.hasAttribute("data-current"),
    );

    expect(current).toEqual([false, true]);
  });

  test("名前を、姿と同じ順に見せること", () => {
    const shown = screen.getByRole("img").textContent;

    expect(shown).toBe("空白壁");
  });
});
