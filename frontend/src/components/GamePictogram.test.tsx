import { cleanup, render } from "@testing-library/react";

import { GamePictogram } from "@/components/GamePictogram";

afterEach(cleanup);

describe("GamePictogram", () => {
  test("渡された絵を、読み上げの対象にせずに描くこと", () => {
    const { container } = render(
      <GamePictogram svg='<svg xmlns="http://www.w3.org/2000/svg" data-picture="test"/>' />,
    );
    const picture = container.querySelector('svg[data-picture="test"]');

    expect(picture?.closest('[aria-hidden="true"]')).toBeTruthy();
  });
});
