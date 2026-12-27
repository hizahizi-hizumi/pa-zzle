import { routes } from "@generouted/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

beforeEach(() => {
  window.scrollTo = vi.fn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("MIT License")),
  );
  const router = createMemoryRouter(routes, {
    initialEntries: ["/about/licenses"],
  });
  render(<RouterProvider router={router} />);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ThirdPartyLicensesView", () => {
  test("戻るを押すと、このアプリについての画面へ移ること", async () => {
    fireEvent.click(screen.getByRole("link", { name: "戻る" }));
    const heading = await screen.findByRole("heading", {
      name: "このアプリについて",
    });

    expect(heading).toBeTruthy();
  });
});
