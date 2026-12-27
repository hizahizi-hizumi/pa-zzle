import path from "node:path";

import { listToolScripts } from "./tool-scripts";

describe("listToolScripts", () => {
  test("ゲームの名前から、そのゲームのスクリプトを引けること", () => {
    const script = listToolScripts("generate").get("bridges");

    expect(script).toBe(path.join(import.meta.dirname, "bridges/generate.ts"));
  });

  test("同じゲームの2つ目のスクリプトを、ゲームの名前に主題を付けた名前で引けること", () => {
    const scripts = listToolScripts("analyze");

    expect([
      scripts.get("minesweeper"),
      scripts.get("minesweeper-supply"),
    ]).toEqual([
      path.join(import.meta.dirname, "minesweeper/analyze.ts"),
      path.join(import.meta.dirname, "minesweeper/analyze-supply.ts"),
    ]);
  });
});
