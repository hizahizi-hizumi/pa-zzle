import { cleanup, render } from "@testing-library/react";

import { HowToPlayLineTraceHint } from "@/components/HowToPlayLineTraceHint";

afterEach(cleanup);

describe("HowToPlayLineTraceHint", () => {
  test.each([
    ["右", "right", "-1 -0.5 2 1", "M-0.26 0.38L0.24 0.38"],
    ["下", "down", "-0.5 -1 1 2", "M0.38 -0.26L0.38 0.24"],
    ["左", "left", "-1 -0.5 2 1", "M0.26 0.38L-0.24 0.38"],
    ["上", "up", "-0.5 -1 1 2", "M0.38 0.26L0.38 -0.24"],
  ] as const)(
    "%sへなぞる手がかりは、その向きの2つ分の箱で、中央の線の脇に矢印を描くこと",
    (_, direction, viewBox, shaft) => {
      const { container } = render(
        <HowToPlayLineTraceHint direction={direction} />,
      );
      const arrow = container.querySelector("svg");

      expect(arrow?.getAttribute("viewBox")).toBe(viewBox);
      expect(arrow?.querySelector("path")?.getAttribute("d")).toMatch(
        new RegExp(`^${shaft}M`),
      );
    },
  );
});
