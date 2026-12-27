import { existsSync } from "node:fs";
import path from "node:path";

/** ワークスペースの依存はリポジトリのルートに入るので、`fromDir` から親へ順に探す。 */
export function installedPackageDir(
  packageName: string,
  fromDir: string,
): string {
  let directory = path.resolve(fromDir);
  while (true) {
    const candidate = path.join(directory, "node_modules", packageName);
    if (existsSync(candidate)) {
      return candidate;
    }
    const parent = path.dirname(directory);
    if (parent === directory) {
      throw new Error(`${packageName} が ${fromDir} から見つからない`);
    }
    directory = parent;
  }
}
