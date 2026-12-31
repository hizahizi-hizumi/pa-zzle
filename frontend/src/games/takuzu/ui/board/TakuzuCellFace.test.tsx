import { cleanup, render } from "@testing-library/react";

import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("TakuzuCellFace", () => {
  describe("空いたマスの場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TakuzuCellFace cell={null} given={false} size="board" />,
      ));
    });

    test("点だけを描き、数字を描かないこと", () => {
      const dots = container.querySelectorAll("[data-takuzu-empty-dot]");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(dots).toHaveLength(1);
      expect(digit).toBeNull();
    });
  });

  describe.each([
    { name: "入れた数字", given: false },
    { name: "最初からある数字", given: true },
  ])("$name のマスの場合", ({ given }) => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TakuzuCellFace cell="a" given={given} size="board" />,
      ));
    });

    test("点を描かず、数字だけを描くこと", () => {
      const dots = container.querySelectorAll("[data-takuzu-empty-dot]");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(dots).toHaveLength(0);
      expect(digit).not.toBeNull();
    });
  });

  describe("文に添える記号の場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TakuzuCellFace cell="a" given={false} size="symbol" />,
      ));
    });

    test("点を描かず、数字だけを描くこと", () => {
      const dots = container.querySelectorAll("[data-takuzu-empty-dot]");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(dots).toHaveLength(0);
      expect(digit).not.toBeNull();
    });
  });
});
