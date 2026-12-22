import { cleanup, render } from "@testing-library/react";

import { HowToPlayTraceHint } from "@/components/HowToPlayTraceHint";

afterEach(cleanup);

function getPointer(container: HTMLElement): SVGElement {
  const pointer = container.querySelector<SVGElement>(
    "[data-how-to-play-press-hint-pointer]",
  );
  if (pointer === null) {
    throw new Error("指のアイコンがありません");
  }
  return pointer;
}

describe("HowToPlayTraceHint", () => {
  let container: HTMLElement;

  beforeEach(() => {
    ({ container } = render(<HowToPlayTraceHint />));
  });

  test("操作を下の物へ通し、読み上げないこと", () => {
    const hint = container.querySelector("[data-how-to-play-trace-hint]");

    expect(hint?.getAttribute("aria-hidden")).toBe("true");
    expect(hint?.className).toContain("pointer-events-none");
  });

  test("押し始める指を左下の角に置くこと", () => {
    const { left, bottom, right } = getPointer(container).style;

    expect({ left, bottom, right }).toEqual({
      left: "calc(var(--how-to-play-hint-unit) * 0.06)",
      bottom: "calc(var(--how-to-play-hint-unit) * 0.06)",
      right: "",
    });
  });
});
