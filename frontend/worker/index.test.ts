import { env } from "cloudflare:workers";
import type { MockInstance } from "vitest";
import type { SyncResponse } from "@/features/records/sync/sync-contract";
import worker from "./index";
import {
  createAccessTokenIssuer,
  TEST_AUDIENCE,
  TEST_TEAM_DOMAIN,
} from "./testing/access-tokens";
import type { WorkerEnv } from "./worker-env";

const origin = "https://app.example.com";
const emptySync = JSON.stringify({
  ownerUserId: null,
  records: [],
  attempts: [],
  cursor: { records: 0, attempts: 0 },
});

const errorReport = {
  id: "11111111-2222-4333-8444-555555555555",
  occurredAt: Date.UTC(2026, 11, 1),
  kind: "error",
};

describe("fetch", async () => {
  const issuer = await createAccessTokenIssuer();
  const testEnv: WorkerEnv = {
    ...env,
    API_HOST: "app.example.com",
    ACCESS_TEAM_DOMAIN: TEST_TEAM_DOMAIN,
    ACCESS_AUD: TEST_AUDIENCE,
  };
  let signedIn: Record<string, string>;

  function call(
    path: string,
    init: RequestInit,
    workerEnv = testEnv,
  ): Promise<Response> {
    return worker.fetch(new Request(`${origin}${path}`, init), workerEnv);
  }

  beforeEach(async () => {
    issuer.stubPublicKeys();
    signedIn = {
      "Cf-Access-Jwt-Assertion": await issuer.sign(),
      "Content-Type": "application/json",
      Origin: origin,
    };
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await env.DB.prepare("DELETE FROM users").run();
  });

  test("本人を確かめられた送信に、キャッシュさせない JSON を返すこと", async () => {
    const response = await call("/api/v1/sync", {
      method: "POST",
      headers: signedIn,
      body: emptySync,
    });
    const body = await response.json<SyncResponse>();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(body.epoch).toBe(env.SYNC_EPOCH);
  });

  test("トークンのメールアドレスを DB に残さないこと", async () => {
    await call("/api/v1/sync", {
      method: "POST",
      headers: signedIn,
      body: emptySync,
    });
    const [users, identities] = await env.DB.batch([
      env.DB.prepare("SELECT * FROM users"),
      env.DB.prepare("SELECT * FROM identities"),
    ]);
    const saved = JSON.stringify([users?.results, identities?.results]);

    expect(saved).toContain("access-user");
    expect(saved).not.toContain("player@example.com");
  });

  test("不具合の報告を預かり、中身の無い 204 を返すこと", async () => {
    const response = await call("/api/v1/errors", {
      method: "POST",
      headers: signedIn,
      body: JSON.stringify({ client: {}, reports: [errorReport] }),
    });
    const saved = await env.DB.prepare("SELECT id FROM error_reports").all();

    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(saved.results).toEqual([{ id: errorReport.id }]);
  });

  test.each([
    ["知らないパス", 404, "not-found", "/api/v1/unknown", { method: "POST" }],
    ["GET", 405, "method-not-allowed", "/api/v1/sync", { method: "GET" }],
    [
      "トークンの無い送信",
      401,
      "unauthenticated",
      "/api/v1/sync",
      { method: "POST", body: emptySync },
    ],
    [
      "トークンの無い不具合の報告",
      401,
      "unauthenticated",
      "/api/v1/errors",
      { method: "POST", body: "{}" },
    ],
  ])(
    "%sには JSON で %i を返すこと",
    async (_name, status, code, path, init) => {
      const response = await call(path, init);
      const body = await response.json();

      expect(response.status).toBe(status);
      expect(body).toEqual({ error: code });
    },
  );

  test.each([
    ["よそのサイトからの送信", { Origin: "https://evil.example.com" }, 403],
    ["フォームからの送信", { "Content-Type": "text/plain" }, 415],
  ])(
    "%sは、本人のトークンが付いていても拒み、利用者を作らないこと",
    async (_name, headers, status) => {
      const response = await call("/api/v1/sync", {
        method: "POST",
        headers: { ...signedIn, ...headers },
        body: emptySync,
      });
      const users = await env.DB.prepare("SELECT id FROM users").all();

      expect(response.status).toBe(status);
      expect(users.results).toEqual([]);
    },
  );

  describe("別のホスト用の設定で動いている場合", () => {
    const otherHostEnv = { ...testEnv, API_HOST: "production.example.com" };

    test("DB を使わせないこと", async () => {
      const response = await call(
        "/api/v1/sync",
        { method: "POST", headers: signedIn, body: emptySync },
        otherHostEnv,
      );
      const users = await env.DB.prepare("SELECT id FROM users").all();

      expect(response.status).toBe(403);
      expect(users.results).toEqual([]);
    });
  });

  describe("DB を使えない場合", () => {
    const brokenEnv = { ...testEnv, DB: undefined as unknown as D1Database };
    let logged: MockInstance<typeof console.error>;

    beforeEach(() => {
      logged = vi.spyOn(console, "error").mockImplementation(() => {});
    });

    test("理由を伏せて 500 を返すこと", async () => {
      const response = await call(
        "/api/v1/sync",
        { method: "POST", headers: signedIn, body: emptySync },
        brokenEnv,
      );
      const body = await response.json();

      expect(response.status).toBe(500);
      expect(body).toEqual({ error: "internal-error" });
      expect(logged).toHaveBeenCalledOnce();
    });
  });
});
