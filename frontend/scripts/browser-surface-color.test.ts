import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function readFrontendFile(file: string): string {
  return readFileSync(path.join(frontendRoot, file), "utf8");
}

describe("アプリを開く前にブラウザと端末が塗る色", () => {
  const brand = /--brand:\s*(#[0-9a-f]{6});/.exec(
    readFrontendFile("styles/globals.css"),
  )?.[1];
  const manifest = JSON.parse(
    readFrontendFile("public/manifest.webmanifest"),
  ) as { theme_color: string; background_color: string };
  const pageThemeColor = /<meta name="theme-color" content="([^"]+)"/.exec(
    readFrontendFile("index.html"),
  )?.[1];

  // manifest と index.html は CSS の変数を参照できず、同じ値を書いている。
  test("最初に開くタイトル画面の地と同じ brand の色であること", () => {
    const colors = [
      manifest.theme_color,
      manifest.background_color,
      pageThemeColor,
    ];

    expect(colors).toEqual([brand, brand, brand]);
  });
});
