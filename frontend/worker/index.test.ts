import { env } from "cloudflare:workers";
import worker from "./index";

describe("fetch", () => {
  test("知らないパスには JSON で 404 を返すこと", async () => {
    const response = await worker.fetch(
      new Request("https://app.example.com/api/v1/unknown"),
      env,
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body).toEqual({ error: "not-found" });
  });
});
