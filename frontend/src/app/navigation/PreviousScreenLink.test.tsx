import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { PreviousScreenLink } from "@/app/navigation/PreviousScreenLink";
import { openedFromScreenState } from "@/app/navigation/previous-screen";

type Entries = NonNullable<
  Parameters<typeof createMemoryRouter>[1]
>["initialEntries"];

let router: ReturnType<typeof createMemoryRouter>;

function renderAt(initialEntries: Entries) {
  router = createMemoryRouter(
    [
      {
        path: "/settings",
        element: <PreviousScreenLink directOpenBackTo="/" />,
      },
      { path: "*", element: null },
    ],
    { initialEntries },
  );
  render(<RouterProvider router={router} />);
}

afterEach(() => {
  cleanup();
});

describe("PreviousScreenLink", () => {
  describe("アプリの中の画面から開いた場合", () => {
    beforeEach(() => {
      renderAt([
        "/puzzles/nanpure?level=3",
        { pathname: "/settings", state: openedFromScreenState },
      ]);
    });

    test("押すと、履歴を足さずに開いた元の画面へ戻ること", () => {
      fireEvent.click(screen.getByRole("link", { name: "戻る" }));

      const { location, historyAction } = router.state;

      expect(location.pathname + location.search).toBe(
        "/puzzles/nanpure?level=3",
      );
      expect(historyAction).toBe("POP");
    });

    test.each([
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { altKey: true },
    ])("%o を伴うクリックでは、今の画面を戻さないこと", (modifier) => {
      fireEvent.click(screen.getByRole("link", { name: "戻る" }), modifier);

      const { pathname } = router.state.location;

      expect(pathname).toBe("/settings");
    });
  });

  describe("URL を直接開いた場合", () => {
    beforeEach(() => {
      renderAt(["/settings"]);
    });

    test("押すと、決まった戻る先へ履歴を置き換えて移ること", () => {
      fireEvent.click(screen.getByRole("link", { name: "戻る" }));

      const { location, historyAction } = router.state;

      expect(location.pathname).toBe("/");
      expect(historyAction).toBe("REPLACE");
    });
  });
});
