// ホーム画面に置くアプリのアイコン（frontend/public/app-icons/*.png）を書き出す。
//
// 再生成手順: docs/開発/素材再生成.md
//
//   bun scripts/assets/app_icons.ts
//
// playwright（scripts/playwright-load.cjs が探す所にあるもの）が要る。
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPOSITORY = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const OUTPUT = path.join(REPOSITORY, "frontend/public/app-icons");
const MARK = path.join(
  REPOSITORY,
  "frontend/src/assets/brand/pa-zzle-mark-filled.svg",
);
const THEME = path.join(REPOSITORY, "frontend/styles/globals.css");

const ICONS = [
  { name: "apple-touch-icon", size: 180 },
  { name: "icon-192", size: 192 },
  { name: "icon-512", size: 512 },
] as const;

/** 端末が丸く切り抜いても欠けないよう、対角線を maskable の安全域（直径がアイコンの幅の80%の円）に収める。 */
const MARK_HEIGHT_RATIO = 0.54;

function readThemeColor(css: string, token: string) {
  const color = css.match(new RegExp(`--${token}:\\s*(#[0-9a-f]{6});`))?.[1];
  if (!color) throw new Error(`${THEME} に --${token} が無い`);
  return color;
}

function iconHtml(mark: string, background: string, foreground: string) {
  return `<style>
    body { margin: 0; height: 100vh; display: grid; place-items: center; background: ${background}; color: ${foreground}; }
    svg { display: block; height: ${MARK_HEIGHT_RATIO * 100}vh; }
  </style>${mark}`;
}

const css = readFileSync(THEME, "utf8");
const html = iconHtml(
  readFileSync(MARK, "utf8"),
  readThemeColor(css, "brand"),
  readThemeColor(css, "brand-foreground"),
);

const { loadPlaywright } = createRequire(import.meta.url)(
  "../playwright-load.cjs",
) as { loadPlaywright: () => typeof import("playwright") };
mkdirSync(OUTPUT, { recursive: true });
const browser = await loadPlaywright().chromium.launch();
try {
  const page = await browser.newPage();
  for (const { name, size } of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(html);
    await page.screenshot({ path: path.join(OUTPUT, `${name}.png`) });
    console.log(`${name}: ${size}x${size}`);
  }
} finally {
  await browser.close();
}
