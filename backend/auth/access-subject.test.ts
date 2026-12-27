import type { MockInstance } from "vitest";
import {
  createAccessTokenIssuer,
  TEST_AUDIENCE,
  TEST_TEAM_DOMAIN,
} from "../testing/access-tokens";
import { authenticateAccessSubject } from "./access-subject";

const configured = {
  ACCESS_TEAM_DOMAIN: TEST_TEAM_DOMAIN,
  ACCESS_AUD: TEST_AUDIENCE,
};
const unauthenticated = { status: 401, code: "unauthenticated" };

function createRequest(
  token: string | null,
  host = "app.example.com",
): Request {
  return new Request(`https://${host}/api/v1/sync`, {
    method: "POST",
    headers: token === null ? {} : { "Cf-Access-Jwt-Assertion": token },
  });
}

describe("authenticateAccessSubject", async () => {
  const issuer = await createAccessTokenIssuer();
  const otherIssuer = await createAccessTokenIssuer();
  const validToken = await issuer.sign({ sub: "player-1" });
  const otherAudienceToken = await issuer.sign({ aud: ["other-application"] });
  let warn: MockInstance<typeof console.warn>;

  beforeEach(() => {
    issuer.stubPublicKeys();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("検証できたトークンの sub を返すこと", async () => {
    const subject = await authenticateAccessSubject(
      createRequest(validToken),
      configured,
    );

    expect(subject).toBe("player-1");
  });

  test.each([
    ["別のアプリの AUD のトークン", otherAudienceToken],
    [
      "別の発行元のトークン",
      await issuer.sign({ iss: "https://other.cloudflareaccess.com" }),
    ],
    ["期限切れのトークン", await issuer.sign({ exp: 1 })],
    ["期限の無いトークン", await issuer.sign({ exp: undefined })],
    ["チーム全体のセッション用のトークン", await issuer.sign({ type: "org" })],
    ["sub が空の機械用のトークン", await issuer.sign({ sub: "" })],
    ["sub の無いトークン", await issuer.sign({ sub: undefined })],
    ["別の鍵で署名したトークン", await otherIssuer.sign()],
    ["合う公開鍵の無いトークン", await issuer.sign({}, "unknown-key")],
    ["トークンの形でない値", "not-a-token"],
    ["トークンの無い送信", null],
  ])("%sを 401 で拒むこと", async (_name, token) => {
    const act = () =>
      authenticateAccessSubject(createRequest(token), configured);

    await expect(act).rejects.toMatchObject(unauthenticated);
  });

  test.each([
    ["AUD が未設定", { ACCESS_AUD: undefined }],
    ["AUD が空", { ACCESS_AUD: "" }],
    ["チームのドメインが未設定", { ACCESS_TEAM_DOMAIN: undefined }],
  ])("%sの設定では正しいトークンも拒むこと", async (_name, missing) => {
    const act = () =>
      authenticateAccessSubject(createRequest(validToken), {
        ...configured,
        ...missing,
      });

    await expect(act).rejects.toMatchObject(unauthenticated);
  });

  test("拒んだ理由のログにメールアドレスを残さないこと", async () => {
    await authenticateAccessSubject(
      createRequest(otherAudienceToken),
      configured,
    ).catch(() => null);
    const logged = JSON.stringify(warn.mock.calls);

    expect(logged).toContain("ERR_JWT_CLAIM_VALIDATION_FAILED");
    expect(logged).not.toContain("player@example.com");
  });

  describe("公開鍵を取れない場合", () => {
    // 取れた公開鍵は使い回されるので、ほかのテストと違うチームにする。
    const unavailable = {
      ...configured,
      ACCESS_TEAM_DOMAIN: "https://unavailable.cloudflareaccess.com",
    };
    let error: MockInstance<typeof console.error>;

    beforeEach(() => {
      error = vi.spyOn(console, "error").mockImplementation(() => {});
    });

    describe.each([
      [
        "つながらない",
        () => Promise.reject(new TypeError("Network connection lost.")),
      ],
      [
        "つないでも時間切れになる",
        () => Promise.reject(new DOMException("Timed out", "TimeoutError")),
      ],
      ["つなぐとエラーが返る", async () => new Response(null, { status: 503 })],
      [
        "つなぐと JSON でない応答が返る",
        async () => new Response("<html></html>"),
      ],
      ["つなぐと公開鍵の形でない応答が返る", async () => Response.json({})],
    ])("取得先に%s場合", (_name, respond) => {
      beforeEach(() => {
        vi.mocked(fetch).mockImplementation(respond);
      });

      test("送り直せるよう 500 で断ること", async () => {
        const act = () =>
          authenticateAccessSubject(createRequest(validToken), unavailable);

        await expect(act).rejects.toMatchObject({
          status: 500,
          code: "internal-error",
        });
      });

      test("ログにトークンとメールアドレスを残さないこと", async () => {
        await authenticateAccessSubject(
          createRequest(validToken),
          unavailable,
        ).catch(() => null);
        const logged = JSON.stringify(error.mock.calls);

        expect(logged).toContain("access-public-keys-unavailable");
        expect(logged).not.toContain(validToken);
        expect(logged).not.toContain("player@example.com");
      });
    });
  });

  describe("手元の仮の利用者を設定している場合", () => {
    const local = { ...configured, LOCAL_ACCESS_SUBJECT: "local-player" };

    test("localhost では仮の利用者として扱うこと", async () => {
      const subject = await authenticateAccessSubject(
        createRequest(null, "localhost"),
        local,
      );

      expect(subject).toBe("local-player");
    });

    test("localhost 以外では仮の利用者を使わないこと", async () => {
      const act = () => authenticateAccessSubject(createRequest(null), local);

      await expect(act).rejects.toMatchObject(unauthenticated);
    });
  });
});
