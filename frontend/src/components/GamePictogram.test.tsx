import { cleanup, render } from "@testing-library/react";

import { GamePictogram } from "@/components/GamePictogram";

afterEach(cleanup);

describe("GamePictogram", () => {
  test("渡された絵を、読み上げの対象にせずに描くこと", () => {
    const { container } = render(
      <GamePictogram
        source={{
          svg: '<svg xmlns="http://www.w3.org/2000/svg" data-picture="test"/>',
          groundDesign: { pictogramColor: "#08f", lineColor: "#024" },
        }}
      />,
    );
    const picture = container.querySelector('svg[data-picture="test"]');

    expect(picture?.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  test("絵の差し色を、渡されたゲームの色にすること", () => {
    const { container } = render(
      <GamePictogram
        source={{
          svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
          groundDesign: { pictogramColor: "#08f", lineColor: "#024" },
        }}
      />,
    );
    const picture = container.querySelector<HTMLElement>(
      '[aria-hidden="true"]',
    );

    expect(picture?.style.getPropertyValue("--pictogram-accent")).toBe("#08f");
  });
});
