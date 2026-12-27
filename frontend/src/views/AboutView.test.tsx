import { routes } from "@generouted/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

beforeEach(() => {
  window.scrollTo = vi.fn();
  window.localStorage.setItem(
    "pa-zzle.record-sync.v1",
    JSON.stringify({
      ownerUserId: "user-1",
      epoch: "1",
      cursor: { records: 0, attempts: 0 },
      isCaughtUp: true,
      fullySentAt: 0,
      fullSendProgress: null,
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("MIT License")),
  );
  const router = createMemoryRouter(routes, { initialEntries: ["/about"] });
  render(<RouterProvider router={router} />);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("AboutView", () => {
  test("この端末の記録ID を出すこと", () => {
    const recordId = screen.getByText("user-1");

    expect(recordId).toBeTruthy();
  });

  test("第三者の著作権表示を押すと、著作権表示の画面へ移ること", async () => {
    fireEvent.click(screen.getByRole("button", { name: "第三者の著作権表示" }));
    const heading = await screen.findByRole("heading", {
      name: "第三者の著作権表示",
    });

    expect(heading).toBeTruthy();
  });
});
