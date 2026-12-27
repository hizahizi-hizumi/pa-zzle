import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const onPointerUp = vi.fn();
const onClick = vi.fn();

afterEach(() => {
  cleanup();
  onPointerUp.mockClear();
  onClick.mockClear();
});

describe("DropdownMenuContent", () => {
  describe("開いたメニューの外側を押した場合", () => {
    let below: HTMLElement;

    beforeEach(() => {
      render(
        <>
          <button type="button" onPointerUp={onPointerUp} onClick={onClick}>
            下のボタン
          </button>
          <DropdownMenu defaultOpen>
            <DropdownMenuTrigger>開く</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>項目</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </>,
      );
      below = screen.getByText("下のボタン");
      fireEvent.pointerDown(
        document.querySelector('[data-slot="dropdown-menu-backdrop"]')!,
      );
    });

    test("その押しの残りを、下の要素へ届けないこと", () => {
      const click = createEvent.click(below);

      fireEvent.pointerUp(below);
      fireEvent(below, click);

      expect(onPointerUp).not.toHaveBeenCalled();
      expect(onClick).not.toHaveBeenCalled();
      expect(click.defaultPrevented).toBe(true);
    });

    test("次の押しを、下の要素へ届けること", () => {
      fireEvent.pointerDown(below);
      fireEvent.pointerUp(below);
      fireEvent.click(below);

      expect(onPointerUp).toHaveBeenCalledOnce();
      expect(onClick).toHaveBeenCalledOnce();
    });
  });
});
