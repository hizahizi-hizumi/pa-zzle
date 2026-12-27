import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../frontend/src", import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: "node",
    // CI はテストを分けて流す。テストファイルが分ける数より少ないと、この指定が無ければ失敗する。
    passWithNoTests: true,
  },
});
