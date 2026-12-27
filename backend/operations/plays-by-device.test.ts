import { env } from "cloudflare:workers";
import type { PlayContext } from "@pa-zzle/shared/records/play-record";
import { resolveUserId } from "../auth/user-store";
import {
  createAttempt,
  createClient,
  createRecord,
  now,
  runOperation,
  save,
} from "./operation-testing";
import playsByDeviceSql from "./plays-by-device.sql?raw";

function playedOn(clientId: string): PlayContext {
  return { clientId, appRevision: null, awayMs: null, howToPlayMs: null };
}

afterEach(async () => {
  await env.DB.prepare("DELETE FROM users").run();
});

describe("同じ端末の番号を、2人が別の種類の端末で使っている場合", () => {
  const startedAt = now - 3_600_000;

  beforeEach(async () => {
    const first = await resolveUserId(env.DB, "player-1", now);
    const second = await resolveUserId(env.DB, "player-2", now);
    await save(first, {
      records: [
        createRecord({ startedAt, context: playedOn("client") }),
        createRecord({ startedAt: startedAt + 1, context: playedOn("lost") }),
        createRecord({ startedAt: startedAt + 2 }),
      ],
      clients: [createClient("client", { displayMode: "standalone" })],
    });
    await save(second, {
      attempts: [
        createAttempt({
          startedAt,
          playedMs: 1000,
          context: playedOn("client"),
        }),
      ],
      clients: [createClient("client", { os: "Android", browser: null })],
    });
  });

  test("ゲームと端末の種類ごとに数え、種類の分からない記録も落とさないこと", async () => {
    const rows = await runOperation(playsByDeviceSql);

    expect(rows).toMatchObject([
      { game_id: "nanpure", device: "Android ?", cleared: 0, abandoned: 1 },
      {
        game_id: "nanpure",
        device: "iOS Safari（ホーム画面から）",
        cleared: 1,
        abandoned: 0,
      },
      { game_id: "nanpure", device: "不明", cleared: 2, abandoned: 0 },
    ]);
  });
});
