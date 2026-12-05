// 画面を確かめる端末の名前を、Playwright のブラウザコンテキストの設定に変える。スキルのスクリプトが使う。
// どの端末をいつ使うかは docs/開発/画面レビュー手順.md の「2. 実ブラウザで描画する」を正とする。
//
// 使い方（<このファイルへのパス> は、読み込むスクリプトからの相対パスか絶対パス）:
//   const { SCREEN_CHECK_DEVICES, screenCheckContextOptions } = require("<このファイルへのパス>");
//   const { chromium, devices } = loadPlaywright();
//   const context = await browser.newContext(screenCheckContextOptions("iphone-16", devices));
"use strict";

const PLAYWRIGHT_DEVICE_NAMES = {
  "iphone-16": "iPhone 16",
  "iphone-6": "iPhone 6",
};
const PC_OPTIONS = { viewport: { width: 1280, height: 800 } };
const SCREEN_CHECK_DEVICES = [...Object.keys(PLAYWRIGHT_DEVICE_NAMES), "pc"];

function screenCheckContextOptions(device, playwrightDevices) {
  if (device === "pc") return PC_OPTIONS;
  const playwrightDeviceName = PLAYWRIGHT_DEVICE_NAMES[device];
  if (!playwrightDeviceName) {
    throw new Error(
      `端末は ${SCREEN_CHECK_DEVICES.join(" / ")} のどれか: ${device}`,
    );
  }
  const playwrightDevice = playwrightDevices[playwrightDeviceName];
  if (!playwrightDevice) {
    throw new Error(
      `読み込んだ Playwright に devices['${playwrightDeviceName}'] が無い。Playwright を更新する`,
    );
  }
  // スクリプトは chromium で開くので、webkit を指す defaultBrowserType はコンテキストに渡さない。
  const { defaultBrowserType: _webkitOnly, ...options } = playwrightDevice;
  return options;
}

module.exports = { SCREEN_CHECK_DEVICES, screenCheckContextOptions };
