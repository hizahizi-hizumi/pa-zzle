import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "vite";
import { installedPackageDir } from "./installed-package-dir";
import { licenseNotices } from "./license-notices";

const NOTICES_FILE = "licenses.txt";
const PLUGIN_DIR = fileURLToPath(new URL("./", import.meta.url));
const BUILD_TOOLS_WITH_BUNDLED_RUNTIME = ["rolldown", "vite"];

const SAMPLE_NOTICE = "## sample - 1.0.0 (MIT)\n\nCopyright (c) Sample Authors";

const htmlEntry = {
  "index.html": '<script type="module" src="/src/main.js"></script>',
};

const packageWithoutLicense = {
  "node_modules/sample/package.json": JSON.stringify({
    name: "sample",
    version: "1.0.0",
    license: "MIT",
    type: "module",
    exports: { ".": "./index.js", "./index.css": "./index.css" },
  }),
  "node_modules/sample/index.css": ".sample { color: red; }",
  "node_modules/sample/index.js": 'console.log("sample");',
};

const licensedPackage = {
  ...packageWithoutLicense,
  "node_modules/sample/LICENSE": "Copyright (c) Sample Authors",
};

const injectedCode: Plugin = {
  name: "injected-code",
  enforce: "pre",
  resolveId: (id) => (id === "virtual:injected" ? "\0injected" : null),
  load: (id) => (id === "\0injected" ? 'console.log("injected");' : null),
};

let root: string;

async function writeProject(files: Readonly<Record<string, string>>) {
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
}

async function buildNotices(plugins: Plugin[] = []): Promise<string> {
  await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [
      ...plugins,
      licenseNotices({
        root,
        distRelativePath: NOTICES_FILE,
        derivedFromPackages: [],
        packagesWithoutLicenseText: [],
      }),
    ],
  });
  return readFile(path.join(root, "dist", NOTICES_FILE), "utf8");
}

describe("licenseNotices", () => {
  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "license-notices-"));
    await mkdir(path.join(root, "node_modules"));
    for (const name of BUILD_TOOLS_WITH_BUNDLED_RUNTIME) {
      await symlink(
        installedPackageDir(name, PLUGIN_DIR),
        path.join(root, "node_modules", name),
      );
    }
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  const usages: readonly (readonly [
    string,
    Readonly<Record<string, string>>,
  ])[] = [
    ["JS", { "src/main.js": 'import "sample";' }],
    [
      "CSS",
      {
        "src/main.js": 'import "./index.css";',
        "src/index.css": '@import "sample/index.css";',
      },
    ],
    [
      "Worker",
      {
        "src/main.js":
          'new Worker(new URL("./worker.js", import.meta.url), { type: "module" });',
        "src/worker.js": 'import "sample";',
      },
    ],
  ];

  describe.each(usages)(
    "許諾文のあるパッケージが%sに入る場合",
    (_, sources) => {
      beforeEach(async () => {
        await writeProject({ ...htmlEntry, ...licensedPackage, ...sources });
      });

      test("許諾文を書き出すこと", async () => {
        const notices = await buildNotices();

        expect(notices).toContain(SAMPLE_NOTICE);
      });
    },
  );

  describe("src に取り込んだ素材の許諾文と CC0 の記録がある場合", () => {
    beforeEach(async () => {
      await writeProject({
        ...htmlEntry,
        "src/main.js": 'console.log("app");',
        "src/glyph.OFL.txt": "Copyright Glyph Authors",
        "src/sound.CC0.txt": "sound record",
      });
    });

    test("CC0 の記録を除いて書き出すこと", async () => {
      const notices = await buildNotices();

      expect(notices).toContain("## glyph (OFL)\n\nCopyright Glyph Authors");
      expect(notices).not.toContain("sound record");
    });
  });

  describe("配信物に入るパッケージに許諾文が無い場合", () => {
    beforeEach(async () => {
      await writeProject({
        ...htmlEntry,
        ...packageWithoutLicense,
        "src/main.js": 'import "sample";',
      });
    });

    test("ビルドを失敗させること", async () => {
      const act = () => buildNotices();

      await expect(act).rejects.toThrow("sample@1.0.0");
    });
  });

  describe("配布元の分からないコードが配信物に入る場合", () => {
    beforeEach(async () => {
      await writeProject({
        ...htmlEntry,
        "src/main.js": 'import "virtual:injected";',
      });
    });

    test("ビルドを失敗させること", async () => {
      const act = () => buildNotices([injectedCode]);

      await expect(act).rejects.toThrow("配布元の分からないコード");
    });
  });
});
