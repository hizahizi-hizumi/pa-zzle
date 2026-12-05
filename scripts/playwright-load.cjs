// Playwright を、リポジトリの依存に入れずに環境の全体インストールから読み込むためのローダー。
// スキルのスクリプトが使う。NODE_PATH を付けずに `node <スクリプト>` や
// `bun <スクリプト>` で動かせるように、次の順に探し、最初に見つかったものを返す。
//   1. 環境変数 PLAYWRIGHT_NODE_PATH のディレクトリ（区切りは path.delimiter）
//   2. require('playwright')（このファイルより上の node_modules と、環境変数 NODE_PATH のディレクトリ）
//   3. /opt/node*/lib/node_modules、/opt/node-tools/node_modules、動いている node の隣の lib/node_modules、`npm root -g`
// ディレクトリは playwright を含む node_modules を指す。見つからなければ、探した場所と指定に使える環境変数を書いた Error を投げる。
//
// 使い方（<このファイルへのパス> は、読み込むスクリプトからの相対パスか絶対パス）:
//   CommonJS: const { loadPlaywright } = require("<このファイルへのパス>");
//   ESM:      import { createRequire } from "node:module";
//             const { loadPlaywright } = createRequire(import.meta.url)("<このファイルへのパス>");
//   const { chromium, devices } = loadPlaywright();
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function splitPathList(value) {
  return (value ?? "").split(path.delimiter).filter(Boolean);
}

function optNodeDirectories() {
  if (!fs.existsSync("/opt")) return [];
  return fs
    .readdirSync("/opt", { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith("node"))
    .map((entry) => path.join("/opt", entry.name, "lib", "node_modules"));
}

function npmGlobalRoot() {
  try {
    return execFileSync("npm", ["root", "-g"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 15000,
    }).trim();
  } catch {
    return null;
  }
}

function requireFrom(directory) {
  const candidate = path.join(directory, "playwright");
  if (!fs.existsSync(path.join(candidate, "package.json"))) return null;
  return require(candidate);
}

function loadPlaywright() {
  const tried = [];
  const tryDirectories = (directories) => {
    for (const directory of directories) {
      if (tried.includes(directory)) continue;
      tried.push(directory);
      const playwright = requireFrom(directory);
      if (playwright) return playwright;
    }
    return null;
  };

  const fromVariable = tryDirectories(
    splitPathList(process.env.PLAYWRIGHT_NODE_PATH),
  );
  if (fromVariable) return fromVariable;

  try {
    return require("playwright");
  } catch (error) {
    // playwright 本体はあるのに依存（playwright-core など）が欠けているときは、ほかの場所を探さずにそのエラーを出す。
    if (
      error.code !== "MODULE_NOT_FOUND" ||
      !error.message.includes("'playwright'")
    )
      throw error;
  }
  const nodePath = splitPathList(process.env.NODE_PATH);
  tried.push(
    `require('playwright')（${__dirname} より上の node_modules${nodePath.length > 0 ? `、NODE_PATH の ${nodePath.join(", ")}` : ""}）`,
  );

  const fromKnownPlaces = tryDirectories([
    ...optNodeDirectories(),
    "/opt/node-tools/node_modules",
    path.resolve(path.dirname(process.execPath), "../lib/node_modules"),
  ]);
  if (fromKnownPlaces) return fromKnownPlaces;
  const npmRoot = npmGlobalRoot();
  const fromNpm = npmRoot ? tryDirectories([npmRoot]) : null;
  if (fromNpm) return fromNpm;

  throw new Error(
    `playwright が見つからない。探した場所: ${tried.join(", ")}${npmRoot ? "" : "（`npm root -g` は失敗）"}。` +
      "playwright を含む node_modules のディレクトリを環境変数 PLAYWRIGHT_NODE_PATH か NODE_PATH で指定する",
  );
}

module.exports = { loadPlaywright };
