import type { SyncRequest } from "@/features/records/sync/sync-contract";
import { postSync } from "@/features/records/sync/sync-transport";

const request: SyncRequest = {
  ownerUserId: null,
  records: [],
  attempts: [],
  cursor: { records: 0, attempts: 0 },
};
const received = {
  userId: "user-1",
  epoch: "1",
  rejected: [],
  changes: {
    records: [],
    attempts: [],
    cursor: { records: 0, attempts: 0 },
    hasMore: false,
  },
};

describe("postSync", () => {
  const fetchStub = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchStub.mockReset();
  });

  describe("API が応えた場合", () => {
    beforeEach(() => {
      fetchStub.mockResolvedValue(Response.json(received));
    });

    test("応答の中身を返すこと", async () => {
      const reply = await postSync(request);

      expect(reply).toEqual({ kind: "received", response: received });
    });
  });

  describe.each([
    ["400", () => new Response("{}", { status: 400 }), "incompatible"],
    ["401", () => new Response("{}", { status: 401 }), "login-required"],
    ["403", () => new Response("", { status: 403 }), "unreachable"],
    ["409", () => new Response("{}", { status: 409 }), "owner-mismatch"],
    ["413", () => new Response("{}", { status: 413 }), "too-large"],
    ["500", () => new Response("", { status: 500 }), "unreachable"],
    ["200 の HTML", () => new Response("<html></html>"), "unreachable"],
    ["形の違う JSON", () => Response.json({ userId: "a" }), "unreachable"],
    [
      "ログインへの転送",
      () =>
        Object.defineProperty(Response.error(), "type", {
          value: "opaqueredirect",
        }),
      "login-required",
    ],
  ])("%s が返った場合", (_, respond, kind) => {
    beforeEach(() => {
      fetchStub.mockResolvedValue(respond());
    });

    test(`${kind} とすること`, async () => {
      const reply = await postSync(request);

      expect(reply).toEqual({ kind });
    });
  });

  describe("通信できない場合", () => {
    beforeEach(() => {
      fetchStub.mockRejectedValue(new TypeError("Failed to fetch"));
    });

    test("例外にせず返すこと", async () => {
      const reply = await postSync(request);

      expect(reply).toEqual({ kind: "unreachable" });
    });
  });
});
