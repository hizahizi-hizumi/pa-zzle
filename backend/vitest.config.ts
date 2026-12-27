import { fileURLToPath } from "node:url";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

const wranglerConfigPath = fileURLToPath(
  new URL("../wrangler.jsonc", import.meta.url),
);
const migrationsDir = fileURLToPath(new URL("./migrations", import.meta.url));

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: wranglerConfigPath },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations(migrationsDir),
        },
      },
    })),
  ],
  test: {
    globals: true,
    setupFiles: ["testing/apply-migrations.ts"],
  },
});
