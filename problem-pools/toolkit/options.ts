import { parseArgs } from "node:util";

import { isWorkerProcess } from "./workers";

type OptionNames<Value extends string, Flag extends string> = {
  /** 値を取る指定（`--jobs 3`）。 */
  values?: readonly Value[];
  /** 値を取らない指定（`--verify`）。 */
  flags?: readonly Flag[];
  /** 最初の引数を、指定ではなくコマンドとして受け取る。 */
  takesCommand?: boolean;
};

export class ToolOptions<Value extends string, Flag extends string> {
  readonly command: string | undefined;
  readonly #given: ReadonlyMap<string, string | true>;

  constructor(
    given: ReadonlyMap<string, string | true>,
    command: string | undefined,
  ) {
    this.#given = given;
    this.command = command;
  }

  has(name: Value | Flag | "help"): boolean {
    return this.#given.has(name);
  }

  read(name: Value): string | undefined {
    const value = this.#given.get(name);
    return value === true ? undefined : value;
  }

  readInteger(name: Value, minimum: number, fallback: number): number {
    const text = this.read(name);
    if (text === undefined) {
      return fallback;
    }
    const value = Number(text);
    if (!Number.isInteger(value) || value < minimum) {
      throw new RangeError(`--${name} は ${minimum} 以上の整数で指定する`);
    }
    return value;
  }

  readPositiveInteger(name: Value, fallback: number): number {
    return this.readInteger(name, 1, fallback);
  }
}

/** 挙げた名前と `--help` のほかの指定は受け付けない。 */
function parseToolOptions<
  Value extends string = never,
  Flag extends string = never,
>(
  args: readonly string[],
  { values = [], flags = [], takesCommand = false }: OptionNames<Value, Flag>,
): ToolOptions<Value, Flag> {
  const { values: given, positionals } = parseArgs({
    args: [...args],
    options: Object.fromEntries([
      ...values.map((name) => [name, { type: "string" as const }]),
      ...[...flags, "help"].map((name) => [name, { type: "boolean" as const }]),
    ]),
    allowPositionals: takesCommand,
  });
  if (positionals.length > 1) {
    throw new Error(`余分な引数がある: ${positionals.slice(1).join(" ")}`);
  }
  return new ToolOptions(
    new Map(Object.entries(given) as [string, string | true][]),
    positionals[0],
  );
}

/** スクリプトの引数を読む。`--help` なら使い方を出して終わり、受け付けない指定があれば何もせずに失敗する。 */
export function readToolOptions<
  Value extends string = never,
  Flag extends string = never,
>(usage: string, names: OptionNames<Value, Flag>): ToolOptions<Value, Flag> {
  // 子プロセスは引数で仕事を受け取らないので、指定が無いものとして読む。
  if (isWorkerProcess()) {
    return parseToolOptions([], names);
  }
  try {
    const options = parseToolOptions(process.argv.slice(2), names);
    if (options.has("help")) {
      console.log(usage);
      process.exit(0);
    }
    return options;
  } catch (error) {
    console.error(
      `${error instanceof Error ? error.message : error}\n\n${usage}`,
    );
    process.exit(1);
  }
}

export const _private = { parseToolOptions };
