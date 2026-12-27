#!/usr/bin/env node
// 全ゲームの同じ画面を撮り、ゲーム ID を添えて1枚の画像に並べる。見せ方がほかのゲームと違うゲームが無いかを見るのに使う。
//
// 使い方（リポジトリのルートから）:
//   node .claude/skills/share/play-screens-sheet.mjs --url <アプリの URL> --out <png> [--screen play] [--level 1] [--device iphone-16] [--games <ID,ID,...>] [--root <リポジトリのルート>]
//     --screen  play（レベルの問題をランダムに1問開いた始めの画面）・tutorial・how-to。既定は play
//     --level   play で開くレベル。1〜5。既定は 1
//     --device  iphone-16・iphone-6・pc。既定は iphone-16
//     --games   並べるゲームの ID を、間を空けずに「,」で区切って並べる。既定は全ゲーム
//     --root    ゲームの一覧を読む（frontend/src/games/）リポジトリのルート。既定はこのスクリプトがあるリポジトリ。
//               アプリが別の worktree の開発サーバーのときは、その worktree を渡す
//   開発サーバーでは全ゲームで数分かかるので、Bash の run_in_background で動かす。
// 出力: 並べた画像のパス。開けなかった画面は、NG とゲーム ID と理由を1行ずつ出し、終了コード 1 で終わる。
//   引数の誤りは、理由を出して終了コード 2 で終わる。

import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const LOAD_TIMEOUT_MILLISECONDS = 90_000;
const SETTLE_MILLISECONDS = 1500;
const MAX_COLUMNS = 8;
const COLUMN_WIDTH = 240;
const GAP = 12;

const { values } = parseArgs({
  options: {
    url: { type: "string" },
    out: { type: "string" },
    screen: { type: "string", default: "play" },
    level: { type: "string", default: "1" },
    device: { type: "string", default: "iphone-16" },
    games: { type: "string" },
    root: { type: "string" },
  },
});

function exitWithUsageError(message) {
  console.error(`ERROR: ${message}`);
  process.exit(2);
}

for (const name of ["url", "out"]) {
  if (!values[name]) exitWithUsageError(`--${name} が必要`);
}
if (!["play", "tutorial", "how-to"].includes(values.screen)) {
  exitWithUsageError("--screen は play・tutorial・how-to のどれか");
}
if (!/^[1-5]$/.test(values.level)) exitWithUsageError("--level は 1〜5 のどれか");

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(values.root ?? path.join(scriptDirectory, "../../.."));
const require = createRequire(import.meta.url);
const { loadPlaywright } = require("../../../scripts/playwright-load.cjs");
const { SCREEN_CHECK_DEVICES, screenCheckContextOptions } = require("../../../scripts/screen-check-devices.cjs");

if (!SCREEN_CHECK_DEVICES.includes(values.device)) {
  exitWithUsageError(`--device は ${SCREEN_CHECK_DEVICES.join("・")} のどれか`);
}

const gamesDirectory = path.join(root, "frontend/src/games");
const allGames = readdirSync(gamesDirectory).filter((game) =>
  existsSync(path.join(gamesDirectory, game, "display-name.ts")),
);
const games = values.games?.split(",") ?? allGames;
const unknownGames = games.filter((game) => !allGames.includes(game));
if (unknownGames.length > 0) {
  exitWithUsageError(`${gamesDirectory} に無いゲーム: ${unknownGames.join("・")}`);
}
const columns = Math.min(MAX_COLUMNS, games.length);
const baseUrl = values.url.replace(/\/$/, "");

const { chromium, devices } = loadPlaywright();
const browser = await chromium.launch();
const failures = [];

async function openScreen(page, game) {
  const gamePath = `/puzzles/${game}`;
  if (values.screen !== "play") {
    await page.goto(`${baseUrl}${gamePath}/${values.screen}`);
    return;
  }
  await page.goto(`${baseUrl}${gamePath}?level=${values.level}`);
  await page.getByRole("button", { name: "ランダムに遊ぶ" }).click();
  await page.waitForURL(`**${gamePath}/play/*`);
}

async function captureFigure(context, game) {
  const page = await context.newPage();
  page.setDefaultTimeout(LOAD_TIMEOUT_MILLISECONDS);
  try {
    await openScreen(page, game);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(SETTLE_MILLISECONDS);
    const image = await page.screenshot({ scale: "css" });
    return `<figure><img src="data:image/png;base64,${image.toString("base64")}"><figcaption>${game}</figcaption></figure>`;
  } catch (error) {
    failures.push(`NG ${game} ${error.message.split("\n")[0]}`);
    return "";
  } finally {
    await page.close();
  }
}

try {
  const context = await browser.newContext(screenCheckContextOptions(values.device, devices));
  const figures = [];
  for (const game of games) figures.push(await captureFigure(context, game));

  const sheet = await browser.newPage({
    viewport: { width: columns * COLUMN_WIDTH + (columns + 1) * GAP, height: 600 },
    deviceScaleFactor: 1,
  });
  await sheet.setContent(`<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:${GAP}px;display:grid;grid-template-columns:repeat(${columns},${COLUMN_WIDTH}px);gap:${GAP}px;background:#fff;font:13px sans-serif}
figure{margin:0}
img{display:block;width:100%}
</style>${figures.join("")}`);
  mkdirSync(path.dirname(path.resolve(values.out)), { recursive: true });
  await sheet.screenshot({ path: values.out, fullPage: true });
} finally {
  await browser.close();
}
console.log(path.resolve(values.out));
for (const failure of failures) console.error(failure);
process.exitCode = failures.length > 0 ? 1 : 0;
