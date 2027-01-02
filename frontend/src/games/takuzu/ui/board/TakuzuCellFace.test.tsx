import { cleanup, render } from "@testing-library/react";

import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";

afterEach(cleanup);

describe("TakuzuCellFace", () => {
  describe("空いたマスの場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(<TakuzuCellFace cell={null} size="board" />));
    });

    test("点だけを描き、数字を描かないこと", () => {
      const dots = container.querySelectorAll("[data-takuzu-empty-dot]");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(dots).toHaveLength(1);
      expect(digit).toBeNull();
    });
  });

  describe("数字のマスの場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(<TakuzuCellFace cell="a" size="board" />));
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
      ({ container } = render(<TakuzuCellFace cell="a" size="symbol" />));
    });

    test("点を描かず、数字だけを描くこと", () => {
      const dots = container.querySelectorAll("[data-takuzu-empty-dot]");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(dots).toHaveLength(0);
      expect(digit).not.toBeNull();
    });
  });
});
