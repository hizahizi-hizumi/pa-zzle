import { env } from "node:process";
import { fileURLToPath } from "node:url";
import generouted from "@generouted/react-router/plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { isPreviewBuild } from "./scripts/preview-build.ts";
import { deferredStylesheet } from "./vite-plugins/deferred-stylesheet.ts";
import { licenseNotices } from "./vite-plugins/license-notices.ts";
import {
  UI_FONT_PACKAGE,
  uiFontSubset,
} from "./vite-plugins/ui-font-subset.ts";

const frontendRoot = fileURLToPath(new URL("./", import.meta.url));
const sourceRoot = fileURLToPath(new URL("./src/", import.meta.url));
const pagesRoot = fileURLToPath(new URL("./src/pages/", import.meta.url));
const routerPath = fileURLToPath(new URL("./src/router.ts", import.meta.url));
const outputDir = fileURLToPath(new URL("./dist/", import.meta.url));
const uiFontDir = fileURLToPath(
  new URL("./generated/ui-font/", import.meta.url),
);
const internalDiagnosticsEnabled = env.PA_ZZLE_INTERNAL_DIAGNOSTICS === "true";
const uiFontSubsetFamily = "M PLUS 2 Subset";
const showsUnreleasedFeatures = isPreviewBuild(env.WORKERS_CI_BRANCH);
const buildRevision = env.WORKERS_CI_COMMIT_SHA ?? env.GITHUB_SHA ?? null;

export default defineConfig({
  root: frontendRoot,
  plugins: [
    react(),
    tailwindcss(),
    uiFontSubset({
      root: frontendRoot,
      outputDir: uiFontDir,
      fontFamily: uiFontSubsetFamily,
    }),
    deferredStylesheet(),
    generouted({
      source: {
        routes: `${pagesRoot}**/[\\w[-]*.{jsx,tsx,mdx}`,
        modals: `${pagesRoot}**/[+]*.{jsx,tsx,mdx}`,
      },
      output: routerPath,
    }),
    licenseNotices({
      root: frontendRoot,
      distRelativePath: "licenses.txt",
      derivedFromPackages: [
        UI_FONT_PACKAGE,
        // ロゴタイプの「パズル」の輪郭。
        "@fontsource/zen-kaku-gothic-new",
      ],
      packagesWithoutLicenseText: ["react-remove-scroll-bar@2.3.8"],
    }),
  ],
  define: {
    __PA_ZZLE_INTERNAL_DIAGNOSTICS__: JSON.stringify(
      internalDiagnosticsEnabled,
    ),
    __PA_ZZLE_BUILD_REVISION__: JSON.stringify(buildRevision),
    __PA_ZZLE_SHOWS_UNRELEASED_FEATURES__: JSON.stringify(
      showsUnreleasedFeatures,
    ),
    __PA_ZZLE_UI_FONT_SUBSET_FAMILY__: JSON.stringify(uiFontSubsetFamily),
  },
  resolve: {
    alias: {
      "@": sourceRoot,
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        // API は Origin を自分のホストと比べるので、ブラウザが開いたホストのまま渡す。
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: outputDir,
    emptyOutDir: true,
    // 効果音は鳴らす設定のときだけ読み込むので、小さくても JS に埋め込まず別のファイルにする。
    assetsInlineLimit: (filePath) =>
      filePath.endsWith(".flac") ? false : undefined,
  },
});
