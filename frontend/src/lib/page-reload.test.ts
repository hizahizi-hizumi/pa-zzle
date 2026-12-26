import { canReloadPage } from "@/lib/page-reload";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("canReloadPage", () => {
  test.each([
    {
      name: "アプリの応答",
      respond: async () => new Response(null),
      expected: true,
    },
    {
      name: "ログイン画面への転送",
      respond: async () => ({ ok: false, type: "opaqueredirect" }) as Response,
      expected: true,
    },
    {
      name: "サーバーの失敗",
      respond: async () => new Response(null, { status: 503 }),
      expected: false,
    },
    {
      name: "通信の失敗",
      respond: () => Promise.reject(new TypeError("Failed to fetch")),
      expected: false,
    },
  ])("$name には $expected を返すこと", async ({ respond, expected }) => {
    vi.stubGlobal("fetch", vi.fn(respond));
    const result = await canReloadPage();

    expect(result).toBe(expected);
  });
});
