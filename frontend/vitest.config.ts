import path from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const logicTestFiles = [
  "src/games/*/{puzzle,problem,session,tutorial}/**/*.test.ts",
  "src/games/*/*.test.ts",
  "scripts/**/*.test.ts",
  "vite-plugins/**/*.test.ts",
];

export default defineConfig({
  plugins: [react()],
  // vite.config.ts がビルド時に埋め込む値。テストでは内部診断を出さない。
  define: {
    __PA_ZZLE_INTERNAL_DIAGNOSTICS__: "false",
    __PA_ZZLE_BUILD_REVISION__: "null",
    __PA_ZZLE_SHOWS_UNRELEASED_FEATURES__: "false",
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  test: {
    globals: true,
    passWithNoTests: true,
    // vmForks のワーカーは、ファイルごとのメモリを溜めていく。既定の上限は全ワーカーの合計がマシンのメモリと同じになり、使い切って落ちる。
    // プロジェクトごとの設定は読まれない。
    vmMemoryLimit: "2GB",
    server: {
      deps: {
        // 外部化すると react-router が別インスタンスで読み込まれ、テスト側の Router コンテキストを参照できない。
        inline: ["@generouted/react-router"],
      },
    },
    projects: [
      {
        test: {
          name: "logic",
          environment: "node",
          // VM内の重い探索で既定の制限時間を超えないようにする。
          pool: "forks",
          include: logicTestFiles,
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          setupFiles: ["src/testing/setup-dom.ts"],
          // ファイルごとの jsdom 初期化負荷を抑えるため vmForks を使う。
          pool: "vmForks",
          include: ["src/**/*.{test,spec}.{ts,tsx}"],
          exclude: [...configDefaults.exclude, ...logicTestFiles],
        },
      },
      {
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: path.join(rootDir, "wrangler.jsonc") },
            miniflare: {
              bindings: {
                TEST_MIGRATIONS: await readD1Migrations(
                  path.join(rootDir, "worker/migrations"),
                ),
              },
            },
          })),
        ],
        test: {
          name: "worker",
          include: ["worker/**/*.test.ts"],
          setupFiles: ["worker/testing/apply-migrations.ts"],
        },
      },
    ],
  },
});
