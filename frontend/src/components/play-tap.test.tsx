import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { PlayKey } from "@/components/PlayKey";
import { PlayToolButton } from "@/components/PlayToolButton";

const touch = { pointerType: "touch", isPrimary: true } as const;

afterEach(() => {
  cleanup();
});

describe.each([
  ["PlayKey", PlayKey],
  ["PlayToolButton", PlayToolButton],
])("%s", (_name, Button) => {
  const onClick = vi.fn();

  beforeEach(() => {
    onClick.mockReset();
    render(<Button onClick={onClick}>押す</Button>);
  });

  test("指で押した直後に届く click を、もう一度押したことにしないこと", () => {
    const button = screen.getByRole("button", { name: "押す" });
    fireEvent.pointerUp(button, touch);
    fireEvent.click(button, { detail: 1 });

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
