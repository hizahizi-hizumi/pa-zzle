import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createIdResolver, type Plugin, type Rolldown } from "vite";

const MATERIAL_SOURCE_DIR = "src";
const PACKAGE_LICENSE_ORIGINALS_DIR = "licenses";
const LICENSE_FILE_PATTERN = /^(licen[sc]e|copying)/i;
const NOTICE_FILE_PATTERN = /^notice/i;
// CC0 は表示を求めない。その `*.CC0.txt` は許諾文ではなく、素材と加工の記録である。
const MATERIAL_LICENSE_FILE_PATTERN = /^([^.]+)\.(?!CC0\b)(.+)\.txt$/;
const PACKAGE_PATH_PATTERN =
  /^.*[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/;
const STYLESHEET_PATTERN = /\.css(?:$|\?)/;
const STYLESHEET_IMPORT_PATTERN = /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g;
const COPYRIGHT_COMMENT_PATTERN =
  /^[ \t]*(?:\/\/|\/?\*+!?)[ \t]*(.*\bcopyright\b.*?)[ \t]*(?:\*\/)?[ \t\r]*$/gim;
const VITE_BUILD_DEPENDENCIES_HEADING = "# Licenses of bundled dependencies";

type LicenseNoticesOptions = {
  root: string;
  distRelativePath: string;
  /** 中身を写し、形を変えて配信物に入れたパッケージ。元のパッケージの import が無くなっても表示を残す。 */
  derivedFromPackages: readonly string[];
  packagesWithoutLicenseText: readonly `${string}@${string}`[];
};

type PackageManifest = {
  name: string;
  version: string;
  license?: string;
};

type NoticeSection = {
  heading: string;
  body: string;
};

/**
 * Vite の `build.license` は、JS のチャンクに入ったパッケージのライセンスファイルだけを書き出す。
 * Worker・CSS・フォント・ビルドツールの実行時コード・リポジトリ内の素材と、
 * NOTICE や、minify で消えるソース中の著作権表示も要るので、使わずに全部をここで書き出す。
 */
export function licenseNotices({
  root,
  distRelativePath,
  derivedFromPackages,
  packagesWithoutLicenseText,
}: LicenseNoticesOptions): Plugin {
  const workerModuleIds = new Set<string>();

  return {
    name: "pa-zzle:license-notices",
    apply: "build",
    config() {
      return {
        worker: { plugins: () => [collectModuleIds(workerModuleIds)] },
      };
    },
    async generateBundle(_options, bundle) {
      const { environment } = this;
      const resolveStylesheet = createIdResolver(
        environment.getTopLevelConfig(),
        {
          conditions: ["style"],
          extensions: [".css"],
          mainFields: ["style"],
          preferRelative: true,
        },
      );
      async function resolveStylesheetImport(
        specifier: string,
        importer: string,
      ): Promise<string> {
        const resolved = await resolveStylesheet(
          environment,
          specifier,
          importer,
        );
        if (!resolved) {
          throw new Error(
            `取り込み元をたどれない @import がある: ${specifier}（${importer}）`,
          );
        }
        return resolved;
      }

      const moduleIds = [...listChunkModuleIds(bundle), ...workerModuleIds];
      const packageDirs = new Set([
        ...moduleIds.flatMap((id) => findPackageDir(id, root) ?? []),
        ...listAssetPackageDirs(bundle, root),
        ...(await listStylesheetPackageDirs(
          this.getModuleIds(),
          root,
          resolveStylesheetImport,
        )),
        ...derivedFromPackages.map((name) => packageDirOf(name, root)),
      ]);

      const sections: NoticeSection[] = [];
      const packagesMissingLicense: string[] = [];
      for (const packageDir of [...packageDirs].sort()) {
        const manifest = await readPackageManifest(packageDir);
        const packageId = `${manifest.name}@${manifest.version}` as const;
        const license =
          (await readPackagedLicense(packageDir)) ??
          (await readLicenseOriginal(manifest.name, root));
        if (!license && !packagesWithoutLicenseText.includes(packageId)) {
          packagesMissingLicense.push(packageId);
        }
        sections.push({
          heading: packageHeading(manifest),
          body: await joinPackageNotices(
            license,
            await readMatchingFiles(packageDir, NOTICE_FILE_PATTERN),
            moduleIds.filter((id) => findPackageDir(id, root) === packageDir),
          ),
        });
      }
      if (packagesMissingLicense.length > 0) {
        this.error(
          `配信物に入るのに許諾文が無い: ${packagesMissingLicense.join(", ")}。` +
            `配布元の原文を ${PACKAGE_LICENSE_ORIGINALS_DIR}/<パッケージ名>.txt に置く`,
        );
      }
      sections.push(...(await readMaterialSections(root)));

      this.emitFile({
        type: "asset",
        fileName: distRelativePath,
        source: [
          "# Licenses",
          ...sections.map(({ heading, body }) =>
            `${heading}\n\n${body}`.trimEnd(),
          ),
        ]
          .join("\n\n")
          .concat("\n"),
      });
    },
  };
}

async function joinPackageNotices(
  license: string | null,
  notices: readonly string[],
  moduleIds: readonly string[],
): Promise<string> {
  const texts = [...(license ? [license] : []), ...notices];
  const knownText = texts.join("\n");
  const copyrightLines = (await collectCopyrightComments(moduleIds)).filter(
    (line) => !knownText.includes(line),
  );
  return [...texts, copyrightLines.join("\n")]
    .filter((text) => text !== "")
    .join("\n\n");
}

function collectModuleIds(moduleIds: Set<string>): Plugin {
  return {
    name: "pa-zzle:license-notices-worker",
    generateBundle(_options, bundle) {
      for (const id of listChunkModuleIds(bundle)) {
        moduleIds.add(id);
      }
    },
  };
}

function listChunkModuleIds(bundle: Rolldown.OutputBundle): string[] {
  return Object.values(bundle).flatMap((output) =>
    output.type === "chunk" ? output.moduleIds : [],
  );
}

function listAssetPackageDirs(
  bundle: Rolldown.OutputBundle,
  root: string,
): string[] {
  return Object.values(bundle)
    .flatMap((output) =>
      output.type === "asset" ? output.originalFileNames : [],
    )
    .flatMap((file) => findPackageDir(path.resolve(root, file), root) ?? []);
}

async function listStylesheetPackageDirs(
  moduleIds: Iterable<string>,
  root: string,
  resolveImport: (specifier: string, importer: string) => Promise<string>,
): Promise<string[]> {
  const stylesheets = [...moduleIds].filter(
    (id) => STYLESHEET_PATTERN.test(id) && !id.startsWith("\0"),
  );
  const visited = new Set(stylesheets.map(stripQuery));
  // Tailwind は `@import` した CSS を中身へ展開し、展開元をモジュールの一覧に残さないため、`@import` をたどる。
  for (const stylesheet of visited) {
    const source = await readFile(stylesheet, "utf8");
    for (const [, specifier = ""] of source.matchAll(
      STYLESHEET_IMPORT_PATTERN,
    )) {
      // 反復中に足した要素も、Set の反復は続けて訪れる。
      visited.add(stripQuery(await resolveImport(specifier, stylesheet)));
    }
  }
  return [...visited].flatMap((file) => findPackageDir(file, root) ?? []);
}

function findPackageDir(moduleId: string, root: string): string | null {
  // `\0vite/preload-helper.js` のように、ビルドツールが配信物へ足すコード。
  const runtimeProvider = /^\0(vite|rolldown)\//.exec(moduleId)?.[1];
  if (runtimeProvider) {
    return packageDirOf(runtimeProvider, root);
  }
  const packageDir = PACKAGE_PATH_PATTERN.exec(moduleId)?.[0];
  if (!packageDir && moduleId.startsWith("\0")) {
    throw new Error(
      `配布元の分からないコードが配信物に入る: ${JSON.stringify(moduleId)}`,
    );
  }
  return packageDir ?? null;
}

function packageDirOf(packageName: string, root: string): string {
  return path.join(root, "node_modules", packageName);
}

async function readPackageManifest(
  packageDir: string,
): Promise<PackageManifest> {
  return JSON.parse(
    await readFile(path.join(packageDir, "package.json"), "utf8"),
  ) as PackageManifest;
}

function packageHeading({ name, version, license }: PackageManifest): string {
  return `## ${name} - ${version}${license ? ` (${license})` : ""}`;
}

async function readPackagedLicense(packageDir: string): Promise<string | null> {
  const licenses = await readMatchingFiles(packageDir, LICENSE_FILE_PATTERN);
  // Vite の LICENSE.md は、配信物に入らないビルド用の依存の許諾文を後ろに並べている。
  const texts = licenses.flatMap(
    (text) =>
      text.split(`\n${VITE_BUILD_DEPENDENCIES_HEADING}`)[0]?.trim() || [],
  );
  return texts.length > 0 ? texts.join("\n\n") : null;
}

async function readLicenseOriginal(
  packageName: string,
  root: string,
): Promise<string | null> {
  const file = path.join(
    root,
    PACKAGE_LICENSE_ORIGINALS_DIR,
    `${packageName}.txt`,
  );
  return existsSync(file) ? (await readFile(file, "utf8")).trim() : null;
}

async function readMatchingFiles(
  dir: string,
  pattern: RegExp,
): Promise<string[]> {
  const fileNames = (await readdir(dir)).filter((file) => pattern.test(file));
  return Promise.all(
    fileNames.map(async (file) =>
      (await readFile(path.join(dir, file), "utf8")).trim(),
    ),
  );
}

async function collectCopyrightComments(
  moduleIds: readonly string[],
): Promise<string[]> {
  const sources = await Promise.all(
    moduleIds
      .filter((id) => !id.startsWith("\0"))
      .map((id) => readFile(stripQuery(id), "utf8")),
  );
  return [
    ...new Set(
      sources.flatMap((source) =>
        [...source.matchAll(COPYRIGHT_COMMENT_PATTERN)].flatMap(
          ([, line]) => line ?? [],
        ),
      ),
    ),
  ];
}

function stripQuery(moduleId: string): string {
  return moduleId.replace(/\?.*$/, "");
}

async function readMaterialSections(root: string): Promise<NoticeSection[]> {
  const sourceDir = path.join(root, MATERIAL_SOURCE_DIR);
  const headingsByText = new Map<string, string[]>();
  for (const file of (await readdir(sourceDir, { recursive: true })).sort()) {
    const [, material, license] =
      MATERIAL_LICENSE_FILE_PATTERN.exec(path.basename(file)) ?? [];
    if (!material || !license) {
      continue;
    }
    const text = (await readFile(path.join(sourceDir, file), "utf8")).trim();
    const headings = headingsByText.get(text) ?? [];
    headingsByText.set(text, [...headings, `${material} (${license})`]);
  }
  return [...headingsByText].map(([body, headings]) => ({
    heading: `## ${headings.join(", ")}`,
    body,
  }));
}
