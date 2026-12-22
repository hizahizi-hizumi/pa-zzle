import { cleanup, render, screen } from "@testing-library/react";

import { SeaErasureExamples } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/SeaErasureExamples";
import { seaErasureFlows } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog/sea-erasure-flow";

afterEach(cleanup);

describe("SeaErasureExamples", () => {
  beforeEach(() => {
    render(
      <SeaErasureExamples
        examples={[{ flow: seaErasureFlows.undo, caption: "待ったで戻す" }]}
      />,
    );
  });

  test("操作の名前を添えた、押せないコマを並べること", () => {
    const frames = screen.getAllByRole("group", {
      name: /^ぬりかべ盤面/,
      hidden: true,
    });
    const steps = ["押す", "待った"].map((name) => screen.getByText(name));

    expect(steps).toHaveLength(2);
    expect(frames.map((frame) => frame.closest("[inert]") !== null)).toEqual([
      true,
      true,
      true,
    ]);
  });

  test("押したコマだけでマスを囲み、図の下に消した海の数を添えること", () => {
    const frames = screen.getAllByRole("group", {
      name: /^ぬりかべ盤面/,
      hidden: true,
    });
    const pressed = frames.map(
      (frame) =>
        frame.parentElement?.parentElement?.querySelector(
          "[data-pressed-cell]",
        ) !== null,
    );

    expect(pressed).toEqual([false, true, false]);
    expect(
      screen.getByRole("figure").querySelector("figcaption")?.textContent,
    ).toBe("待ったで戻す → 消した海 1マス");
  });
});
