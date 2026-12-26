import { cleanup, render, screen } from "@testing-library/react";
import { createRef } from "react";

import { PlayKey } from "@/components/PlayKey";

afterEach(() => {
  cleanup();
});

describe("PlayKey", () => {
  const ref = createRef<HTMLButtonElement>();

  beforeEach(() => {
    render(
      <PlayKey ref={ref} onClick={vi.fn()}>
        5
      </PlayKey>,
    );
  });

  test("受け取った ref で、押すボタンの要素を渡すこと", () => {
    const button = screen.getByRole("button", { name: "5" });

    expect(ref.current).toBe(button);
  });
});
