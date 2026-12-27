import { type DifficultyLevel, difficultyLevels } from "@/games/difficulty";

type PoolLevels<T> = Readonly<Record<DifficultyLevel, readonly T[]>>;

/** 問題集の `levels` の項目。差分を読みやすくするため、1問を1行にする。 */
export function formatPoolLevels<T>(
  levels: PoolLevels<T>,
  formatEntry: (entry: T) => string = JSON.stringify,
): string {
  const body = difficultyLevels
    .map(({ id }) => {
      const entries = levels[id].map((entry) => `      ${formatEntry(entry)}`);
      return `    "${id}": [\n${entries.join(",\n")}\n    ]`;
    })
    .join(",\n");
  return `  "levels": {\n${body}\n  }`;
}

/** 問題集のファイルの中身。`header` の項目を先に、1項目1行で書く。 */
export function formatPoolJson<T>(
  header: Readonly<Record<string, unknown>>,
  levels: PoolLevels<T>,
  formatEntry?: (entry: T) => string,
): string {
  return `{\n${[
    ...Object.entries(header).map(
      ([name, value]) => `  "${name}": ${JSON.stringify(value)}`,
    ),
    formatPoolLevels(levels, formatEntry),
  ].join(",\n")}\n}\n`;
}
