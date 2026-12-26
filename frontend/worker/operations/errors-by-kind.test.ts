import { env } from "cloudflare:workers";
import { resolveUserId } from "../auth/user-store";
import errorsByKindSql from "./errors-by-kind.sql?raw";
import {
  createErrorReport,
  now,
  runOperation,
  save,
} from "./operation-testing";

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("2人の端末で不具合が起きた場合", () => {
  beforeEach(async () => {
    const first = await resolveUserId(env.DB, "player-1", now);
    const second = await resolveUserId(env.DB, "player-2", now);
    await save(first, {
      errors: [
        createErrorReport("report-1", { appRevision: "bbb2222" }),
        createErrorReport("report-2", {
          kind: "load",
          name: null,
          message: null,
          codeLocations: [],
          screen: null,
          gameId: null,
          os: null,
          browser: null,
        }),
      ],
    });
    await save(second, {
      errors: [
        createErrorReport("report-1", {
          appRevision: "aaa1111",
          occurredAt: now - 60_000,
          os: "Android",
          browser: "Chrome",
        }),
      ],
    });
  });

  test("同じ場所の不具合をまとめ、多い順に、最後に起きたときの版と一緒に返すこと", async () => {
    const rows = await runOperation(errorsByKindSql);

    expect(rows).toEqual([
      {
        last_occurred: "2026-12-01 09:00:00",
        reports: 2,
        users: 2,
        kind: "render",
        error: "TypeError",
        screen: "play",
        game_id: "nanpure",
        devices: "iOS Safari,Android Chrome",
        thrown_at: "/assets/index-B1.js:1:200",
        app_revision: "bbb2222",
      },
      expect.objectContaining({
        reports: 1,
        kind: "load",
        error: null,
        devices: "? ?",
        thrown_at: null,
      }),
    ]);
  });
});
