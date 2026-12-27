import { readdirSync } from "node:fs";
import path from "node:path";

export const toolKinds = ["generate", "analyze"] as const;

export type ToolKind = (typeof toolKinds)[number];

/**
 * コマンドで指す名前から、スクリプトのパスを引く表。
 * `<game>/<kind>.ts` は `<game>`、`<game>/<kind>-<topic>.ts` は `<game>-<topic>` で指す。
 */
export function listToolScripts(kind: ToolKind): Map<string, string> {
  const scripts = new Map<string, string>();
  for (const entry of readdirSync(import.meta.dirname, {
    withFileTypes: true,
  })) {
    if (!entry.isDirectory() || entry.name === "node_modules") {
      continue;
    }
    const directory = path.join(import.meta.dirname, entry.name);
    for (const file of readdirSync(directory)) {
      const topic = new RegExp(`^${kind}(-[a-z0-9-]+)?\\.ts$`).exec(file);
      if (topic) {
        scripts.set(
          `${entry.name}${topic[1] ?? ""}`,
          path.join(directory, file),
        );
      }
    }
  }
  return new Map([...scripts].sort(([a], [b]) => a.localeCompare(b)));
}
