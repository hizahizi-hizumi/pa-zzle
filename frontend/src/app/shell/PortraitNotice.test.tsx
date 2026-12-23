import { cleanup, fireEvent, render } from "@testing-library/react";

import { PortraitNotice } from "@/app/shell/PortraitNotice";

describe("PortraitNotice", () => {
  const operations = [
    ["押す", () => fireEvent.pointerDown(document.body)],
    ["キーを押す", () => fireEvent.keyDown(document.body)],
  ] as const;
  let operateScreen: ReturnType<typeof vi.fn<() => void>>;

  beforeEach(() => {
    operateScreen = vi.fn<() => void>();
    document.addEventListener("pointerdown", operateScreen);
    document.addEventListener("keydown", operateScreen);
    render(<PortraitNotice />);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.removeEventListener("pointerdown", operateScreen);
    document.removeEventListener("keydown", operateScreen);
  });

  describe("案内が出ている場合", () => {
    beforeEach(() => {
      vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
        new DOMRect(),
      ] as unknown as DOMRectList);
    });

    test.each(operations)("%s操作を隠れた画面へ届けないこと", (_, operate) => {
      operate();

      expect(operateScreen).not.toHaveBeenCalled();
    });
  });

  describe("案内が出ていない場合", () => {
    test.each(operations)("%s操作を画面へ届けること", (_, operate) => {
      operate();

      expect(operateScreen).toHaveBeenCalledOnce();
    });
  });
});
