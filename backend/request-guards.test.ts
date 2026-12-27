import {
  assertApiHost,
  assertJsonContent,
  assertSameOrigin,
  readJsonBody,
} from "./request-guards";

const appUrl = "https://app.example.com/api/v1/sync";

describe("assertApiHost", () => {
  const productionHost = "pa-zzle.example.workers.dev";
  const previewHost = `topic-${productionHost}`;
  const previewHosts = `*-${productionHost}`;

  test.each([
    ["本番の設定と本番の URL", productionHost, productionHost],
    ["プレビューの設定とブランチの URL", previewHost, previewHosts],
  ])("%sの組を通すこと", (_name, host, API_HOST) => {
    const act = () =>
      assertApiHost(new Request(`https://${host}`), { API_HOST });

    expect(act).not.toThrow();
  });

  test.each([
    ["本番の設定とプレビューの URL", previewHost, productionHost],
    ["プレビューの設定と本番の URL", productionHost, previewHosts],
    ["未設定と本番の URL", productionHost, undefined],
  ])("%sの組を拒むこと", (_name, host, API_HOST) => {
    const act = () =>
      assertApiHost(new Request(`https://${host}`), { API_HOST });

    expect(act).toThrow("host-not-allowed");
  });
});

describe("assertSameOrigin", () => {
  test("自分のホストからの送信を通すこと", () => {
    const act = () =>
      assertSameOrigin(
        new Request(appUrl, { headers: { Origin: "https://app.example.com" } }),
      );

    expect(act).not.toThrow();
  });

  test.each([
    ["よそのサイトからの送信", { Origin: "https://evil.example.com" }],
    [
      "同じホストの別のスキームからの送信",
      { Origin: "http://app.example.com" },
    ],
    ["出どころを伏せた送信", { Origin: "null" }],
    ["出どころの無い送信", undefined],
  ])("%sを拒むこと", (_name, headers) => {
    const act = () => assertSameOrigin(new Request(appUrl, { headers }));

    expect(act).toThrow("origin-not-allowed");
  });
});

describe("assertJsonContent", () => {
  test.each(["application/json", "Application/JSON; charset=utf-8"])(
    "%s を通すこと",
    (contentType) => {
      const act = () =>
        assertJsonContent(
          new Request(appUrl, { headers: { "Content-Type": contentType } }),
        );

      expect(act).not.toThrow();
    },
  );

  test.each([
    "text/plain",
    "application/x-www-form-urlencoded",
    "application/json-seq",
  ])("%s を拒むこと", (contentType) => {
    const act = () =>
      assertJsonContent(
        new Request(appUrl, { headers: { "Content-Type": contentType } }),
      );

    expect(act).toThrow("unsupported-media-type");
  });
});

describe("readJsonBody", () => {
  const text = JSON.stringify("問題");
  const textBytes = new TextEncoder().encode(text).byteLength;

  test("上限ちょうどの本文を読むこと", async () => {
    const body = await readJsonBody(
      new Request(appUrl, { method: "POST", body: text }),
      textBytes,
    );

    expect(body).toBe("問題");
  });

  test("JSON でない本文を拒むこと", async () => {
    const act = () =>
      readJsonBody(new Request(appUrl, { method: "POST", body: "{" }), 10);

    await expect(act).rejects.toMatchObject({ status: 400 });
  });

  describe("大きさを申告しない本文の場合", () => {
    let request: Request;

    beforeEach(() => {
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(6));
          controller.enqueue(new Uint8Array(6));
          controller.close();
        },
      });
      request = new Request(appUrl, { method: "POST", body });
    });

    test("上限を超えたら拒むこと", async () => {
      const act = () => readJsonBody(request, 10);

      await expect(act).rejects.toMatchObject({ status: 413 });
    });
  });
});
