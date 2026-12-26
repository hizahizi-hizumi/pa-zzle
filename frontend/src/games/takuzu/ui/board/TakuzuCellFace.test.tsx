import { cleanup, render } from "@testing-library/react";

import { TakuzuCellFace } from "@/games/takuzu/ui/board/TakuzuCellFace";

const animate = vi.fn();

beforeEach(() => {
  animate.mockClear();
  Element.prototype.animate = animate as unknown as Element["animate"];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

describe("TakuzuCellFace", () => {
  describe("空いたマスの場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TakuzuCellFace cell={null} given={false} size="board" />,
      ));
    });

    test("入力を待つ下線だけを描き、数字を描かないこと", () => {
      const underlines = container.querySelectorAll("svg > rect");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(underlines).toHaveLength(1);
      expect(digit).toBeNull();
    });
  });

  describe.each([
    { name: "入れた数字", given: false, underlineCount: 1 },
    { name: "最初からある数字", given: true, underlineCount: 0 },
  ])("$name のマスの場合", ({ given, underlineCount }) => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TakuzuCellFace cell="a" given={given} size="board" />,
      ));
    });

    test(`下線を${underlineCount}本描くこと`, () => {
      const underlines = container.querySelectorAll("svg > rect");

      expect(underlines).toHaveLength(underlineCount);
    });
  });

  describe("文に添える記号の場合", () => {
    let container: HTMLElement;

    beforeEach(() => {
      ({ container } = render(
        <TakuzuCellFace cell="a" given={false} size="symbol" />,
      ));
    });

    test("下線を描かず、数字だけを描くこと", () => {
      const underlines = container.querySelectorAll("svg > rect");
      const digit = container.querySelector("[data-takuzu-digit]");

      expect(underlines).toHaveLength(0);
      expect(digit).not.toBeNull();
    });
  });

  describe("盤面に打った数字・最初からある数字・図の数字・点き終えた数字を描いた場合", () => {
    beforeEach(() => {
      render(<TakuzuCellFace cell="b" given={false} size="board" />);
      render(<TakuzuCellFace cell="a" given size="board" />);
      render(<TakuzuCellFace cell="a" given={false} size="figure" />);
      render(
        <TakuzuCellFace cell="a" given={false} size="board" settledOnMount />,
      );
    });

    test("盤面に打った数字だけを、ちらつかせて点けること", () => {
      const flickerCount = animate.mock.calls.length;

      expect(flickerCount).toBe(1);
    });
  });

  describe("動きを減らす設定で盤面に打った数字を描いた場合", () => {
    beforeEach(() => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({ matches: true }) as MediaQueryList),
      );
      render(<TakuzuCellFace cell="b" given={false} size="board" />);
    });

    test("ちらつかせずに点けること", () => {
      const flickerCount = animate.mock.calls.length;

      expect(flickerCount).toBe(0);
    });
  });
});
