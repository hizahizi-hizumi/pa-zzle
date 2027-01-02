type MadeWordsProps = {
  words: readonly string[];
};

export function describeWordCount(count: number): string {
  return count === 0 ? "熟語は無い" : `熟語は${count}つ`;
}

/** できている熟語の数と、その熟語。熟語が無い間も、2行分の高さを取る。 */
export function MadeWords({ words }: MadeWordsProps) {
  return (
    <span className="flex min-h-[2lh] flex-col items-center">
      <span>{describeWordCount(words.length)}</span>{" "}
      <span>{words.join("・")}</span>
    </span>
  );
}
