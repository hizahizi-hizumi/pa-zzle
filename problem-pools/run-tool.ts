import { listToolScripts, type ToolKind, toolKinds } from "./tool-scripts";

function isToolKind(value: string | undefined): value is ToolKind {
  return toolKinds.some((kind) => kind === value);
}

const [kind, name, ...args] = process.argv.slice(2);
if (!isToolKind(kind)) {
  console.error(`Usage: bun run-tool.ts <${toolKinds.join(" | ")}> <game>`);
  process.exit(1);
}

const scripts = listToolScripts(kind);
const script = scripts.get(name ?? "");
if (script === undefined) {
  console.error(`Usage: bun run --cwd problem-pools ${kind} <game> [options]

${name === undefined ? "ゲームの名前がありません。" : `${name} という名前はありません。`}次の名前から選んでください。
${[...scripts.keys()].map((key) => `  ${key}`).join("\n")}`);
  process.exit(1);
}

// スクリプトは自分のファイルを引数付きで起動し直すので、直接起動したときと同じ引数になるよう別のプロセスで動かす。
const result = Bun.spawnSync([process.execPath, script, ...args], {
  stdio: ["inherit", "inherit", "inherit"],
});
process.exit(result.exitCode ?? 1);
