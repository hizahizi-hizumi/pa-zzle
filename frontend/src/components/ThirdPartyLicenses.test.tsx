import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { ThirdPartyLicenses } from "@/components/ThirdPartyLicenses";

const failureMessage = "読み込めませんでした";

let fetchLicenses: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchLicenses = vi.fn();
  vi.stubGlobal("fetch", fetchLicenses);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ThirdPartyLicenses", () => {
  describe("著作権表示を取得できる場合", () => {
    beforeEach(() => {
      fetchLicenses.mockResolvedValue(
        new Response("MIT License\n\nCopyright (c) Example", {
          headers: { "content-type": "text/plain; charset=utf-8" },
        }),
      );
      render(<ThirdPartyLicenses />);
    });

    test("配信物の著作権表示を取得し、本文を出すこと", async () => {
      const text = await screen.findByText(/Copyright \(c\) Example/);

      expect(text).toBeTruthy();
      expect(fetchLicenses.mock.calls.map(([url]) => url)).toEqual([
        "/licenses.txt",
      ]);
      expect(screen.queryByText(failureMessage)).toBeNull();
    });
  });

  describe("配信物ごとの見出しがある場合", () => {
    beforeEach(() => {
      fetchLicenses.mockResolvedValue(
        new Response(
          "# Licenses\n\n## example - 1.0.0 (MIT)\n\n# Example core license\nCopyright Example",
          { headers: { "content-type": "text/plain; charset=utf-8" } },
        ),
      );
      render(<ThirdPartyLicenses />);
    });

    test("配信物の名前だけを見出しとして示し、許諾文は手を加えずに出すこと", async () => {
      const body = await screen.findByText(/Copyright Example/);
      const headings = screen.getAllByRole("heading");

      expect(headings.map(({ textContent }) => textContent)).toEqual([
        "Licenses",
        "example - 1.0.0 (MIT)",
      ]);
      expect(body.textContent).toBe(
        "# Example core license\nCopyright Example",
      );
    });
  });

  describe("応答が来ない場合", () => {
    beforeEach(() => {
      vi.spyOn(AbortSignal, "timeout").mockReturnValue(
        AbortSignal.abort(new DOMException("timed out", "TimeoutError")),
      );
      fetchLicenses.mockImplementation(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            if (init?.signal?.aborted) reject(init.signal.reason);
          }),
      );
      render(<ThirdPartyLicenses />);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    test("待つ上限を過ぎると、読み込めなかったことを出すこと", async () => {
      const message = await screen.findByText(failureMessage);

      expect(message).toBeTruthy();
    });
  });

  test.each([
    {
      name: "通信できない",
      respond: () => Promise.reject(new TypeError("Failed to fetch")),
    },
    {
      name: "失敗の応答が返る",
      respond: async () => new Response("Not Found", { status: 404 }),
    },
    {
      name: "代わりに index.html が返る",
      respond: async () =>
        new Response("<!doctype html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
    },
  ])("$name なら、読み込めなかったことを出すこと", async ({ respond }) => {
    fetchLicenses.mockImplementation(respond);

    render(<ThirdPartyLicenses />);
    const message = await screen.findByText(failureMessage);

    expect(message).toBeTruthy();
  });

  describe("読み込めなかった後に、読み込めるようになった場合", () => {
    beforeEach(async () => {
      fetchLicenses.mockRejectedValue(new TypeError("Failed to fetch"));
      render(<ThirdPartyLicenses />);
      await screen.findByText(failureMessage);
      fetchLicenses.mockImplementation(
        async () =>
          new Response("MIT License", {
            headers: { "content-type": "text/plain; charset=utf-8" },
          }),
      );
    });

    test.each([
      {
        name: "通信が戻る",
        recover: () => window.dispatchEvent(new Event("online")),
      },
      {
        name: "再読み込みを押す",
        recover: () =>
          fireEvent.click(screen.getByRole("button", { name: "再読み込み" })),
      },
    ])("$name と、本文を出すこと", async ({ recover }) => {
      recover();
      const text = await screen.findByText("MIT License");

      expect(text).toBeTruthy();
    });
  });
});
