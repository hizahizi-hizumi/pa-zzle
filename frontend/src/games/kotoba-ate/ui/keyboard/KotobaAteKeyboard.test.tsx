import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { KotobaAteKeyboard } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";

const onPressKana = vi.fn();
const onSubmit = vi.fn();

function getKey(name: RegExp): HTMLElement {
  return screen.getByRole("button", { name });
}

afterEach(cleanup);

describe("KotobaAteKeyboard", () => {
  beforeEach(() => {
    onPressKana.mockClear();
    onSubmit.mockClear();
    render(
      <KotobaAteKeyboard
        kanaMarks={
          new Map([
            ["は", "absent"],
            ["ば", "elsewhere"],
          ])
        }
        disabled={false}
        submitReady
        onPressKana={onPressKana}
        onChangeForm={vi.fn()}
        onErase={vi.fn()}
        onSubmit={onSubmit}
      />,
    );
  });

  test("1つのキーの中で、文字ごとに調べた結果を伝えること", () => {
    const key = getKey(/^は/);

    expect(key.getAttribute("aria-label")).toBe(
      "は、入っていない。ば、場所が違う",
    );
  });

  test("重ねて押した2つ目の指も、触れた時に受けること", () => {
    fireEvent.pointerDown(getKey(/^か/), {
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
    });
    fireEvent.pointerDown(getKey(/^ま/), {
      pointerId: 2,
      pointerType: "touch",
      isPrimary: false,
    });

    expect(onPressKana.mock.calls).toEqual([["か"], ["ま"]]);
  });

  test("指で押した後に続く click を、もう1回と数えないこと", () => {
    const key = getKey(/^か/);
    fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
    fireEvent.click(key, { detail: 1 });

    expect(onPressKana).toHaveBeenCalledOnce();
  });

  test("マウスで押してもフォーカスを移さないこと", () => {
    const key = getKey(/^か/);
    const mouseDown = createEvent.mouseDown(key);
    fireEvent(key, mouseDown);

    expect(mouseDown.defaultPrevented).toBe(true);
  });

  test("フォーカスしたキーを Enter で押したときは、その click を受けること", () => {
    fireEvent.click(getKey(/^か/), { detail: 0 });

    expect(onPressKana).toHaveBeenCalledWith("か");
  });

  test.each([
    ["中で離すと決定すること", 0, 1],
    ["外へずらして離すと決定しないこと", 50, 0],
  ])("「決定」に触れて%s", (_, clientX, expectedCount) => {
    const key = getKey(/^決定$/);
    fireEvent.pointerDown(key, { pointerId: 1, pointerType: "touch" });
    const callsWhileTouching = onSubmit.mock.calls.length;
    fireEvent.pointerUp(key, {
      pointerId: 1,
      pointerType: "touch",
      clientX,
      clientY: 0,
    });

    expect(callsWhileTouching).toBe(0);
    expect(onSubmit).toHaveBeenCalledTimes(expectedCount);
  });
});
