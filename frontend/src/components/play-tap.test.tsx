import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Pencil } from "lucide-react";

import { PlayKey } from "@/components/PlayKey";
import { PlayRoundButton } from "@/components/PlayRoundButton";
import { PlayToolButton } from "@/components/PlayToolButton";

const touch = { pointerType: "touch", isPrimary: true } as const;

afterEach(() => {
  cleanup();
});

const onClick = vi.fn();

describe.each([
  ["PlayKey", () => <PlayKey onClick={onClick}>押す</PlayKey>],
  [
    "PlayToolButton",
    () => <PlayToolButton onClick={onClick}>押す</PlayToolButton>,
  ],
  [
    "PlayRoundButton",
    () => (
      <PlayRoundButton icon={Pencil} accessibleName="押す" onClick={onClick} />
    ),
  ],
])("%s", (_name, renderButton) => {
  beforeEach(() => {
    onClick.mockReset();
    render(renderButton());
  });

  test("指で押した直後に届く click を、もう一度押したことにしないこと", () => {
    const button = screen.getByRole("button", { name: "押す" });
    fireEvent.pointerUp(button, touch);
    fireEvent.click(button, { detail: 1 });

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
