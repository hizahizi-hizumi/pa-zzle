import { env } from "cloudflare:workers";
import {
  ERROR_REPORTS_MAX,
  type ErrorReport,
  type ReportingClient,
} from "@/features/error-reports/error-report-contract";
import { resolveUserId } from "../auth/user-store";
import { _private, saveErrorReports } from "./save-error-reports";

const { REPORTS_PER_DAY_MAX } = _private;

const now = Date.UTC(2026, 11, 1);
const oneDayMs = 24 * 60 * 60 * 1000;
const revision = "0123456789abcdef0123456789abcdef01234567";
const client: ReportingClient = {
  id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  appRevision: revision,
  device: {
    os: "iOS",
    osVersion: "26",
    browser: "Safari",
    browserVersion: "26",
    viewportWidth: 393,
    viewportHeight: 659,
    devicePixelRatio: 2.5,
    touch: true,
    displayMode: "standalone",
  },
};

function createReport(index: number): ErrorReport {
  return {
    id: `11111111-2222-4333-8444-${String(index).padStart(12, "0")}`,
    occurredAt: now - 1000,
    appRevision: revision,
    kind: "render",
    name: "TypeError",
    message: "Cannot read properties of undefined (reading 'cells')",
    codeLocations: ["/assets/index-B1.js:1:200", "/assets/index-B1.js:1:300"],
    screen: "play",
    gameId: "nanpure",
    problemId: "0123456789",
    os: "iOS",
    osVersion: "18",
    browser: "Safari",
    browserVersion: "18",
    viewportWidth: 659,
    viewportHeight: 393,
    devicePixelRatio: 2,
    touch: true,
    displayMode: "browser",
  };
}

function createReports(count: number, from = 0): ErrorReport[] {
  return Array.from({ length: count }, (_, index) =>
    createReport(from + index),
  );
}

function send(player: string, body: unknown, receivedAt = now): Promise<void> {
  const request = new Request("https://app.example.com/api/v1/errors", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return saveErrorReports(request, env, player, receivedAt);
}

async function readRows(table: "clients" | "error_reports") {
  const { results } = await env.DB.prepare(`SELECT * FROM ${table}`).all();
  return results;
}

async function countReports(player: string): Promise<number | null> {
  return env.DB.prepare(
    `SELECT COUNT(*) AS count FROM error_reports
     WHERE user_id = (SELECT user_id FROM identities WHERE subject = ?1)`,
  )
    .bind(player)
    .first<number>("count");
}

describe("saveErrorReports", () => {
  let userId: string;

  beforeEach(async () => {
    userId = await resolveUserId(env.DB, "player-1", now);
  });

  afterEach(async () => {
    await env.DB.prepare("DELETE FROM users").run();
  });

  test("報告と端末の種類を、起きたときと今の種類を分けて、本人の分として残すこと", async () => {
    await send("player-1", { client, reports: [createReport(1)] });
    const [clients, reports] = [
      await readRows("clients"),
      await readRows("error_reports"),
    ];

    expect(clients).toEqual([
      {
        user_id: userId,
        id: client.id,
        first_seen_at: now,
        last_seen_at: now,
        app_revision: revision,
        os: "iOS",
        os_version: "26",
        browser: "Safari",
        browser_version: "26",
        viewport_width: 393,
        viewport_height: 659,
        device_pixel_ratio: 2.5,
        touch: 1,
        display_mode: "standalone",
      },
    ]);
    expect(reports).toEqual([
      {
        id: createReport(1).id,
        user_id: userId,
        client_id: client.id,
        app_revision: revision,
        occurred_at: now - 1000,
        received_at: now,
        kind: "render",
        name: "TypeError",
        message: "Cannot read properties of undefined (reading 'cells')",
        stack: "/assets/index-B1.js:1:200\n/assets/index-B1.js:1:300",
        screen: "play",
        game_id: "nanpure",
        problem_id: "0123456789",
        os: "iOS",
        os_version: "18",
        browser: "Safari",
        browser_version: "18",
        viewport_width: 659,
        viewport_height: 393,
        device_pixel_ratio: 2,
        touch: 1,
        display_mode: "browser",
      },
    ]);
  });

  test("端末が落とさずに送ってきた中身も、DB に残さないこと", async () => {
    await send("player-1", {
      client: {
        ...client,
        email: "secret",
        device: { ...client.device, os: "secret" },
      },
      reports: [
        {
          ...createReport(1),
          message: "Unknown board: secret",
          codeLocations: ["/puzzles/nanpure?token=secret:1:1"],
          browser: "secret",
          board: "secret",
        },
      ],
    });
    const rows = [
      ...(await readRows("clients")),
      ...(await readRows("error_reports")),
    ];

    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows)).not.toContain("secret");
  });

  test("読めない報告が混ざっていても、ほかの報告を残すこと", async () => {
    await send("player-1", { client, reports: ["broken", createReport(1)] });
    const count = await countReports("player-1");

    expect(count).toBe(1);
  });

  describe("同じ端末から報告が届いている場合", () => {
    beforeEach(async () => {
      await send("player-1", { client, reports: [createReport(1)] });
    });

    test("同じ報告がまた届いても1行のままにすること", async () => {
      await send("player-1", { client, reports: [createReport(1)] });
      const count = await countReports("player-1");

      expect(count).toBe(1);
    });

    test("端末の種類は、初めて見た時刻を残して、今の種類に書き換えること", async () => {
      await send(
        "player-1",
        {
          client: { ...client, device: { ...client.device, osVersion: "27" } },
          reports: [],
        },
        now + oneDayMs,
      );
      const clients = await readRows("clients");

      expect(clients).toEqual([
        expect.objectContaining({
          first_seen_at: now,
          last_seen_at: now + oneDayMs,
          os_version: "27",
        }),
      ]);
    });

    test("利用者を消すと、端末の種類と報告も消えること", async () => {
      await env.DB.prepare("DELETE FROM users WHERE id = ?1")
        .bind(userId)
        .run();
      const rows = [
        ...(await readRows("clients")),
        ...(await readRows("error_reports")),
      ];

      expect(rows).toEqual([]);
    });
  });

  describe("ほかの人から同じ ID の報告が届いている場合", () => {
    beforeEach(async () => {
      await send("player-2", { client, reports: [createReport(1)] });
    });

    test("本人の報告も残すこと", async () => {
      await send("player-1", { client, reports: [createReport(1)] });
      const count = await countReports("player-1");

      expect(count).toBe(1);
    });
  });

  describe("90日を過ぎたほかの人の報告と、ちょうど90日の報告がある場合", () => {
    beforeEach(async () => {
      await send("player-2", { client, reports: [createReport(1)] }, now - 1);
      await send("player-1", { client, reports: [createReport(2)] });
    });

    test("端末の種類だけが届いたときにも、過ぎた報告を消すこと", async () => {
      await send("player-1", { client, reports: [] }, now + 90 * oneDayMs);
      const reports = await readRows("error_reports");

      expect(reports.map(({ id }) => id)).toEqual([createReport(2).id]);
    });
  });

  test("ID を保存できない端末の報告も、端末の種類を付けて残すこと", async () => {
    await send("player-1", {
      client: { ...client, id: null },
      reports: [createReport(1)],
    });
    const clients = await readRows("clients");
    const reports = await readRows("error_reports");

    expect(clients).toEqual([]);
    expect(reports).toEqual([
      expect.objectContaining({ client_id: null, os: "iOS", os_version: "18" }),
    ]);
  });

  test.each([
    ["形の違う送信", { reports: [] }, 400],
    [
      "件数の多すぎる送信",
      { client, reports: createReports(ERROR_REPORTS_MAX + 1) },
      413,
    ],
    ["大きすぎる送信", { client, reports: ["x".repeat(64 * 1024)] }, 413],
  ])("%sは、何も残さずに断ること", async (_name, body, status) => {
    const refusal = await send("player-1", body).catch((error) => error);
    const clients = await readRows("clients");

    expect(refusal).toMatchObject({ status });
    expect(clients).toEqual([]);
  });

  describe("その日の上限まで1件を残して届いている場合", () => {
    beforeEach(async () => {
      for (let sent = 0; sent < REPORTS_PER_DAY_MAX - 1; ) {
        const count = Math.min(
          ERROR_REPORTS_MAX,
          REPORTS_PER_DAY_MAX - 1 - sent,
        );
        await send("player-1", { client, reports: createReports(count, sent) });
        sent += count;
      }
    });

    test("上限を超えた分だけを、翌日になるまで残さないこと", async () => {
      await send("player-1", { client, reports: createReports(2, 100) });
      const onSameDay = await countReports("player-1");
      await send(
        "player-1",
        { client, reports: createReports(1, 200) },
        now + oneDayMs,
      );
      const onNextDay = await countReports("player-1");

      expect(onSameDay).toBe(REPORTS_PER_DAY_MAX);
      expect(onNextDay).toBe(REPORTS_PER_DAY_MAX + 1);
    });

    test("ほかの人の報告は預かること", async () => {
      await send("player-2", { client, reports: createReports(2, 100) });
      const count = await countReports("player-2");

      expect(count).toBe(2);
    });
  });
});
