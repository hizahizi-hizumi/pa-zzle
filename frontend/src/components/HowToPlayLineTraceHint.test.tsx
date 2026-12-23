import { cleanup, render } from "@testing-library/react";

import { HowToPlayLineTraceHint } from "@/components/HowToPlayLineTraceHint";

afterEach(cleanup);

describe("HowToPlayLineTraceHint", () => {
  test.each([
    ["右", "right", "rotate(0)", "-1 -0.5 2 1"],
    ["下", "down", "rotate(90)", "-0.5 -1 1 2"],
    ["左", "left", "rotate(180)", "-1 -0.5 2 1"],
    ["上", "up", "rotate(270)", "-0.5 -1 1 2"],
  ] as const)(
    "%sへなぞる手がかりは、その向きの2つ分の箱に矢印を描くこと",
    (_, direction, transform, viewBox) => {
      const { container } = render(
        <HowToPlayLineTraceHint direction={direction} />,
      );
      const arrow = container.querySelector("svg");

      expect(arrow?.getAttribute("viewBox")).toBe(viewBox);
      expect(arrow?.querySelector("g")?.getAttribute("transform")).toBe(
        transform,
      );
    },
  );
});
