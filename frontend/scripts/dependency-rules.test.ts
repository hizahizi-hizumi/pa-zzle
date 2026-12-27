import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  appAreaDependencies,
  appAreas,
  createDependencyRuleOverrides,
  featureAreas,
  featurePublicImports,
  featurePublicModules,
  featureSharedImports,
  listUnregisteredSourceAreas,
  publicSharedContracts,
} from "./dependency-rules";

const frontendDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const repositoryDirectory = path.join(frontendDirectory, "..");

describe("createDependencyRuleOverrides", () => {
  const biomeConfig = JSON.parse(
    readFileSync(path.join(frontendDirectory, "biome.json"), "utf8"),
  );

  test("biome.json の overrides が生成した依存規則と一致すること", () => {
    const overrides = createDependencyRuleOverrides();

    expect(
      biomeConfig.overrides,
      "bun run generate:dependency-rules で biome.json を更新する",
    ).toEqual(overrides);
  });
});

describe("listUnregisteredSourceAreas", () => {
  const sourceDirectory = path.join(frontendDirectory, "src");
  let scratchDirectory: string;

  beforeEach(() => {
    scratchDirectory = mkdtempSync(path.join(tmpdir(), "pa-zzle-dependency-"));
  });

  afterEach(() => {
    rmSync(scratchDirectory, { recursive: true, force: true });
  });

  test("既存のsrc配下に未登録の責務ディレクトリがないこと", () => {
    const unknown = listUnregisteredSourceAreas(sourceDirectory);

    expect(unknown).toEqual([]);
  });

  describe("トップレベル・app・features・libに未登録領域がある場合", () => {
    beforeEach(() => {
      mkdirSync(path.join(scratchDirectory, "music"), { recursive: true });
      mkdirSync(path.join(scratchDirectory, "app", "audio"), {
        recursive: true,
      });
      mkdirSync(path.join(scratchDirectory, "features", "music"), {
        recursive: true,
      });
      mkdirSync(path.join(scratchDirectory, "lib", "music"), {
        recursive: true,
      });
    });

    test("追加された未登録領域を検出すること", () => {
      const unknown = listUnregisteredSourceAreas(scratchDirectory);

      expect(unknown).toEqual([
        "music",
        "app/audio",
        "features/music",
        "lib/music",
      ]);
    });
  });
});

describe("公開モジュール登録", () => {
  test("全領域の公開モジュールが実在し、feature間の許可は公開契約に含まれること", () => {
    for (const area of appAreas) {
      for (const other of appAreaDependencies[
        area as keyof typeof appAreaDependencies
      ]) {
        expect(appAreas, `app領域: ${area} -> ${other}`).toContain(other);
        expect(area, `app領域: ${area} -> ${other}`).not.toBe(other);
      }
    }
    for (const area of featureAreas) {
      for (const module of featurePublicModules[area]) {
        const location = path.join(
          frontendDirectory,
          `src/features/${area}/${module}`,
        );
        expect(
          existsSync(`${location}.ts`) || existsSync(`${location}.tsx`),
          `公開契約: ${area}/${module}`,
        ).toBe(true);
      }
      for (const target of featureAreas) {
        for (const module of featurePublicImports[area][target] ?? []) {
          expect(
            featurePublicModules[target].includes(module),
            `feature間: ${area} -> ${target}/${module}`,
          ).toBe(true);
        }
      }
      for (const module of featureSharedImports[area]) {
        expect(
          existsSync(path.join(repositoryDirectory, "shared", `${module}.ts`)),
          `sharedの契約: ${area} -> ${module}`,
        ).toBe(true);
      }
    }
    for (const module of publicSharedContracts) {
      expect(
        existsSync(path.join(repositoryDirectory, "shared", `${module}.ts`)),
        `sharedの公開契約: ${module}`,
      ).toBe(true);
    }
  });
});

// ゲーム同士の参照は cross-game-boundary.grit が検査し、そのカテゴリは規則の名前を持たない。
function isDependencyViolation({ category }: { category: string }) {
  return category.endsWith("noRestrictedImports") || category === "plugin";
}

describe("Biomeの依存制約", () => {
  const biome = path.join(repositoryDirectory, "node_modules/.bin/biome");
  const cases = [
    ["src/pages/example.tsx", "@/views/PlayRecordsView", true],
    [
      "src/app/navigation/example.ts",
      "@/lib/../app/game-integration/game-catalog",
      false,
    ],
    [
      "src/app/navigation/example.ts",
      "@/features/./settings/SettingsDialog",
      false,
    ],
    [
      "src/app/navigation/example.ts",
      "@/../app/game-integration/game-catalog",
      false,
    ],
    ["src/pages/example.tsx", "@pa-zzle/shared/records/play-record", false],
    ["src/pages/example.tsx", "@pa-zzle/shared/problem-id", false],
    [
      "src/app/game-integration/example.ts",
      "@pa-zzle/shared/records/play-record",
      true,
    ],
    [
      "src/features/zukan/example.ts",
      "@/features/records/ui/PlayRecordsPerformance",
      false,
    ],
    ["src/features/records/storage.ts", "@/components/PlayHeader", false],
    [
      "src/features/records/storage.ts",
      "@/features/records/ui/PlayRecordsPerformance",
      false,
    ],
    [
      "src/features/collection/example.ts",
      "@/features/zukan/zukan-collection",
      false,
    ],
    [
      "src/components/PlayHeader/example.tsx",
      "@/features/settings/SettingsDialog",
      false,
    ],
    ["src/lib/example.ts", "@/features/zukan/zukan-collection", false],
    ["src/lib/audio/example.ts", "@/features/settings/SettingsDialog", false],
    ["src/lib/audio/example.ts", "@/components/app-background-music", false],
    ["src/lib/audio/example.ts", "@pa-zzle/shared/type-guards", true],
    ["src/lib/example.ts", "@pa-zzle/shared/problem-id", false],
    ["src/lib/example.ts", "@pa-zzle/shared/records/play-record", false],
    ["src/components/example.tsx", "@pa-zzle/shared/problem-id", true],
    [
      "src/components/example.tsx",
      "@pa-zzle/shared/records/play-record",
      false,
    ],
    ["src/games/bridges/example.ts", "@pa-zzle/shared/problem-id", true],
    ["src/features/zukan/example.ts", "@/games/nanpure/puzzle/board", false],
    ["src/features/zukan/example.ts", "@/games/play", true],
    ["src/components/example.tsx", "@/games/play", true],
    ["src/games/bridges/example.ts", "@/games/nanpure/puzzle/board", false],
    ["src/games/bridges/example.ts", "@/games/bridges/puzzle/board", true],
    ["src/games/bridges/example.ts", "@/games/play", true],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/games/nanpure/puzzle/board",
      false,
    ],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/games/bridges/puzzle/board",
      true,
    ],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/app/game-integration/nanpure/nanpure-catalog-entry",
      false,
    ],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/views/PlayRecordsView",
      false,
    ],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/features/records/storage",
      false,
    ],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/app/game-integration/bridges/bridges-catalog-entry",
      true,
    ],
    [
      "src/app/game-integration/bridges/example.ts",
      "@/app/game-integration/playable-game",
      true,
    ],
    ["src/views/example.test.tsx", "@/features/records/storage", true],
    ["src/features/records/ui/example.ts", "@/lib/audio/sound-effects", true],
    [
      "src/games/bridges/puzzle/example.ts",
      "@/features/records/cleared-problem",
      false,
    ],
    [
      "src/games/bridges/problem/example.ts",
      "@pa-zzle/shared/records/play-record",
      false,
    ],
    [
      "src/games/bridges/play/example.ts",
      "@pa-zzle/shared/records/play-record",
      false,
    ],
    [
      "src/games/bridges/score.ts",
      "@/features/records/play-record-definition",
      false,
    ],
    [
      "src/games/bridges/ui/BridgesPlay.tsx",
      "@pa-zzle/shared/records/play-record",
      false,
    ],
    [
      "src/games/bridges/session/example.ts",
      "@pa-zzle/shared/records/play-attempt",
      false,
    ],
    [
      "src/games/bridges/tutorial/example.ts",
      "@pa-zzle/shared/records/play-attempt",
      false,
    ],
    [
      "src/games/bridges/session/example.ts",
      "@/features/records/cleared-problem",
      false,
    ],
    [
      "src/games/bridges/tutorial/example.ts",
      "@/features/records/cleared-problem",
      false,
    ],
    [
      "src/features/collection/example.test.ts",
      "@/app/game-integration/game-catalog",
      false,
    ],
    ["src/features/records/example.test.ts", "bun:test", false],
    [
      "src/app/navigation/example.ts",
      "@pa-zzle/shared/./error-reports/error-redaction",
      false,
    ],
    ["src/views/example.test.tsx", "@pa-zzle/backend/api-response", false],
    ["scripts/example.ts", "@pa-zzle/shared/problem-id", true],
    ["scripts/example.ts", "@/../../backend/api-response", false],
    ["scripts/example.ts", "../../../backend/api-response", false],
  ] as const;

  const publicFeatureCases = featureAreas.flatMap((area) => [
    ...featurePublicModules[area].flatMap((module) => [
      [
        `src/app/game-home/example.ts`,
        `@/features/${area}/${module}`,
        true,
      ] as const,
      [`src/views/example.tsx`, `@/features/${area}/${module}`, true] as const,
    ]),
    [
      `src/app/game-home/example.ts`,
      `@/features/${area}/internal-storage`,
      false,
    ] as const,
    [
      `src/views/example.tsx`,
      `@/features/${area}/internal-storage`,
      false,
    ] as const,
  ]);

  const sharedContracts = [
    ...new Set(featureAreas.flatMap((area) => featureSharedImports[area])),
  ];
  const sharedContractCases = sharedContracts.flatMap((module) => [
    ...featureAreas.map(
      (area) =>
        [
          `src/features/${area}/example.ts`,
          `@pa-zzle/shared/${module}`,
          featureSharedImports[area].includes(module),
        ] as const,
    ),
    ...["src/app/game-home/example.ts", "src/views/example.tsx"].map(
      (file) =>
        [
          file,
          `@pa-zzle/shared/${module}`,
          (publicSharedContracts as readonly string[]).includes(module),
        ] as const,
    ),
  ]);

  const registeredAppAreaCases = appAreas.flatMap((area) => [
    ...appAreas
      .filter((other) => area !== other)
      .flatMap((other) => {
        const allowed = (
          appAreaDependencies[
            area as keyof typeof appAreaDependencies
          ] as readonly string[]
        ).includes(other);
        return [
          [
            `src/app/${area}/example.ts`,
            `@/app/${other}/module`,
            allowed,
          ] as const,
        ];
      }),
    [
      `src/app/${area}/example.ts`,
      "@pa-zzle/shared/type-guards",
      true,
    ] as const,
  ]);

  const registeredFeatureAreaCases = featureAreas.flatMap((area) =>
    featureAreas
      .filter((other) => area !== other)
      .flatMap((other) => {
        const permitted = featurePublicImports[area][other] ?? [];
        return [
          ...permitted.map(
            (module) =>
              [
                `src/features/${area}/example.ts`,
                `@/features/${other}/${module}`,
                true,
              ] as const,
          ),
          [
            `src/features/${area}/example.ts`,
            `@/features/${other}/internal-storage`,
            false,
          ] as const,
        ];
      }),
  );

  const registeredBoundaryCases = [
    ...appAreas.map(
      (area) =>
        [
          `src/app/${area}/example.ts`,
          "@/views/PlayRecordsView",
          false,
        ] as const,
    ),
    ...featureAreas.map(
      (area) =>
        [
          `src/features/${area}/example.ts`,
          "@/app/game-integration/game-catalog",
          false,
        ] as const,
    ),
    ...registeredAppAreaCases,
    ...registeredFeatureAreaCases,
    ...publicFeatureCases,
    ...sharedContractCases,
  ];

  describe("許可・禁止される参照", () => {
    let probes: {
      probe: string;
      imported: string;
      allowed: boolean;
      directory: string;
      createdDirectories: string[];
    }[];

    beforeEach(() => {
      probes = [...cases, ...registeredBoundaryCases].map(
        ([file, imported, allowed]) => {
          const parent = path.join(frontendDirectory, path.dirname(file));
          const createdDirectories: string[] = [];
          for (
            let current = parent;
            !existsSync(current);
            current = path.dirname(current)
          ) {
            createdDirectories.unshift(current);
          }
          mkdirSync(parent, { recursive: true });
          const directory = mkdtempSync(path.join(parent, "dependency-probe-"));
          const probe = path.join(directory, path.basename(file));
          writeFileSync(
            probe,
            `import { value } from "${imported}";\nvoid value;\n`,
          );
          return { probe, imported, allowed, directory, createdDirectories };
        },
      );
    });

    afterEach(() => {
      for (const { directory, createdDirectories } of probes) {
        rmSync(directory, { recursive: true, force: true });
        for (const created of [...createdDirectories].reverse()) {
          rmdirSync(created);
        }
      }
    });

    test("実際のBiome CLIで依存制約を検査できること", () => {
      // CLIを毎ケース起動すると検査が遅くなるため、独立したファイルを一括で検査する。
      const result = spawnSync(
        biome,
        [
          "lint",
          "--reporter=json",
          "--max-diagnostics=none",
          "--only=style/noRestrictedImports",
          "--only=plugin",
          ...probes.map(({ probe }) => probe),
        ],
        { cwd: frontendDirectory, encoding: "utf8" },
      );
      const report = JSON.parse(result.stdout) as {
        diagnostics: { category: string; location: { path: string } }[];
      };
      const rejectedPaths = new Set(
        report.diagnostics
          .filter(isDependencyViolation)
          .map((diagnostic) => diagnostic.location.path),
      );

      expect(result.error, result.stderr).toBeUndefined();
      for (const { probe, imported, allowed } of probes) {
        const relative = path
          .relative(frontendDirectory, probe)
          .replaceAll(path.sep, "/");
        expect(
          rejectedPaths.has(relative),
          `${relative} -> ${imported}: ${result.stderr}`,
        ).toBe(!allowed);
      }
    });
  });

  describe("ファイル名とパッケージ直下からの位置で決まる参照", () => {
    // 子ディレクトリに置くprobeでは個別の規則に一致しないので、設定を写した場所の実際のパスに置く。
    const exactPathCases = [
      [
        "frontend/src/games/bridges/play-record.ts",
        "@pa-zzle/shared/records/play-record",
        true,
      ],
      [
        "frontend/src/games/bridges/play-attempt.ts",
        "@pa-zzle/shared/records/play-attempt",
        true,
      ],
      [
        "frontend/src/games/nanpure/play-record.ts",
        "@/features/records/storage",
        false,
      ],
      [
        "frontend/src/games/takuzu/play-record.ts",
        "@/features/records/ui/PlayRecordsPerformance",
        false,
      ],
      [
        "frontend/src/games/tents/play-record.ts",
        "@pa-zzle/shared/records/sync-contract",
        false,
      ],
      [
        "frontend/src/games/play.ts",
        "@pa-zzle/shared/records/play-record",
        false,
      ],
      ["frontend/vite.config.ts", "../backend/index", false],
      [
        "frontend/scripts/example.ts",
        "../../problem-pools/tool-scripts",
        false,
      ],
      [
        "frontend/src/games/bridges/difficulty.ts",
        "@pa-zzle/problem-pools/tool-scripts",
        false,
      ],
      [
        "backend/sync/shared-contract.ts",
        "@pa-zzle/shared/records/sync-contract",
        true,
      ],
      ["backend/sync/own-module.ts", "../auth/user-store", true],
      ["backend/sync/own-package.ts", "@pa-zzle/backend/api-response", false],
      ["backend/sync/shared-path.ts", "../../shared/problem-id", false],
      ["backend/sync/dotted.ts", "./../../frontend/src/router", false],
      ["backend/sync/frontend.ts", "../../frontend/src/router", false],
      ["backend/index.ts", "pa-zzle-frontend/src/router", false],
      ["backend/pools.ts", "../problem-pools/tool-scripts", false],
      ["shared/own-module.ts", "./type-guards", true],
      ["shared/example.test.ts", "vitest", true],
      ["shared/own-package.ts", "@pa-zzle/shared/type-guards", false],
      ["shared/frontend.ts", "../frontend/src/router", false],
      ["shared/backend.ts", "@pa-zzle/backend/api-response", false],
      ["shared/react.ts", "react", false],
      ["shared/node.ts", "node:fs", false],
      ["shared/bun.ts", "bun:test", false],
      ["shared/cloudflare.ts", "cloudflare:workers", false],
      ["shared/records/problem.ts", "../problem-id", true],
      ["shared/records/backend.ts", "../../backend/api-response", false],
      ["shared/pools.ts", "../problem-pools/tool-scripts", false],
      ["problem-pools/bridges/rules.ts", "@/games/bridges/puzzle/board", true],
      ["problem-pools/bridges/common.ts", "@/games/problem-seed", true],
      ["problem-pools/bridges/shared.ts", "@pa-zzle/shared/problem-id", true],
      ["problem-pools/bridges/own-module.ts", "../tool-scripts", true],
      [
        "problem-pools/bridges/tutorial.ts",
        "@/games/bridges/tutorial/tutorial",
        true,
      ],
      ["problem-pools/bridges/ui.ts", "@/games/bridges/ui/BridgesBoard", false],
      [
        "problem-pools/bridges/play.ts",
        "@/games/bridges/play/use-bridges-play",
        false,
      ],
      ["problem-pools/bridges/common-play.ts", "@/games/play", false],
      ["problem-pools/app.ts", "@/app/game-integration/game-catalog", false],
      ["problem-pools/views.ts", "@/views/TopView", false],
      ["problem-pools/components.ts", "@/components/UndoButton", false],
      ["problem-pools/features.ts", "@/features/records/client-id", false],
      ["problem-pools/lib.ts", "@/lib/app-launch", false],
      ["problem-pools/react.ts", "react", false],
      ["problem-pools/dotted.ts", "@/games/../router", false],
      [
        "problem-pools/bridges/frontend.ts",
        "../../frontend/src/games/bridges/puzzle/board",
        false,
      ],
      ["problem-pools/backend.ts", "@pa-zzle/backend/api-response", false],
    ] as const;
    let scratch: string;

    beforeEach(() => {
      scratch = mkdtempSync(path.join(tmpdir(), "pa-zzle-exact-path-"));
      for (const directory of [
        ".",
        "frontend",
        "backend",
        "shared",
        "problem-pools",
      ]) {
        mkdirSync(path.join(scratch, directory), { recursive: true });
        copyFileSync(
          path.join(repositoryDirectory, directory, "biome.json"),
          path.join(scratch, directory, "biome.json"),
        );
      }
      mkdirSync(path.join(scratch, "frontend/scripts"));
      copyFileSync(
        path.join(frontendDirectory, "scripts/cross-game-boundary.grit"),
        path.join(scratch, "frontend/scripts/cross-game-boundary.grit"),
      );
      for (const [file, imported] of exactPathCases) {
        mkdirSync(path.join(scratch, path.dirname(file)), { recursive: true });
        writeFileSync(
          path.join(scratch, file),
          `import { value } from "${imported}";\nvoid value;\n`,
        );
      }
    });

    afterEach(() => {
      rmSync(scratch, { recursive: true, force: true });
    });

    test("実際のBiome CLIの判定が依存制約と一致すること", () => {
      const result = spawnSync(
        biome,
        [
          "lint",
          "--reporter=json",
          "--max-diagnostics=none",
          "--only=style/noRestrictedImports",
          "--only=plugin",
          ...exactPathCases.map(([file]) => file),
        ],
        { cwd: scratch, encoding: "utf8" },
      );
      const report = JSON.parse(result.stdout) as {
        diagnostics: { category: string; location: { path: string } }[];
      };
      const rejectedPaths = new Set(
        report.diagnostics
          .filter(isDependencyViolation)
          .map((diagnostic) => diagnostic.location.path),
      );

      expect(result.error, result.stderr).toBeUndefined();
      for (const [file, imported, allowed] of exactPathCases) {
        expect(
          rejectedPaths.has(file),
          `${file} -> ${imported}: ${result.stderr}`,
        ).toBe(!allowed);
      }
    });
  });

  describe("ほかのゲームを参照する書き方", () => {
    const crossGameReferences = [
      'import "@/games/nanpure/puzzle/board";',
      'import type { Board } from "@/games/nanpure/puzzle/board";',
      'import * as board from "@/games/nanpure/puzzle/board";',
      'export { value } from "@/games/nanpure/puzzle/board";',
      'export * from "@/games/nanpure/puzzle/board";',
      'const board = import("@/games/nanpure/puzzle/board");',
    ];
    let directory: string;

    beforeEach(() => {
      directory = mkdtempSync(
        path.join(frontendDirectory, "src/games/bridges/dependency-probe-"),
      );
      for (const [index, reference] of crossGameReferences.entries()) {
        writeFileSync(path.join(directory, `${index}.ts`), `${reference}\n`);
      }
    });

    afterEach(() => {
      rmSync(directory, { recursive: true, force: true });
    });

    test("どの書き方でも検出すること", () => {
      const result = spawnSync(
        biome,
        ["lint", "--reporter=json", "--only=plugin", directory],
        { cwd: frontendDirectory, encoding: "utf8" },
      );
      const report = JSON.parse(result.stdout) as {
        diagnostics: { category: string; location: { path: string } }[];
      };
      const rejected = report.diagnostics
        .filter(isDependencyViolation)
        .map(({ location }) => path.basename(location.path, ".ts"))
        .sort();

      expect(rejected, result.stderr).toEqual(
        crossGameReferences.map((_, index) => String(index)),
      );
    });
  });

  const recordAdapterCases = [
    ["src/games/bridges/play-record.ts", "@pa-zzle/shared/records/play-record"],
    [
      "src/games/bridges/play-attempt.ts",
      "@pa-zzle/shared/records/play-attempt",
    ],
    [
      "src/games/bridges/ui/play-record-display.ts",
      "@/features/records/ui/play-record-display",
    ],
  ] as const;

  describe.each(recordAdapterCases)("記録アダプター %s", (file, imported) => {
    test("必要な共通契約を参照していること", () => {
      const content = readFileSync(path.join(frontendDirectory, file), "utf8");

      expect(content).toContain(imported);
    });
  });
});
