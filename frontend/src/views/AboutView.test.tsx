import { routes } from "@generouted/react-router";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";

beforeEach(() => {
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
});

describe("AboutView", () => {
  test("第三者の著作権表示を押すと、著作権表示の画面へ移ること", async () => {
    fireEvent.click(screen.getByRole("button", { name: "第三者の著作権表示" }));
    const heading = await screen.findByRole("heading", {
      name: "第三者の著作権表示",
    });

    expect(heading).toBeTruthy();
  });
});
