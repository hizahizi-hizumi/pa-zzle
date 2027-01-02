const romajiLetterPattern = /^[a-z'-]$/;
const physicalLetterPattern = /^Key([A-Z])$/;
const physicalSymbols: Readonly<Record<string, string>> = {
  Minus: "-",
  Quote: "'",
};

function readPhysicalLetter(code: string): string | undefined {
  return (
    physicalSymbols[code] ??
    physicalLetterPattern.exec(code)?.[1]?.toLowerCase()
  );
}

/** ローマ字の入力に使わないキーなら `null`。 */
export function readRomajiLetter(event: KeyboardEvent): string | null {
  // 日本語入力がオンのままだと key に打った文字が入らないので、キーの位置から読む。
  const converting = event.isComposing || event.key === "Process";
  const letter = converting
    ? readPhysicalLetter(event.code)
    : event.key.toLowerCase();
  return letter !== undefined && romajiLetterPattern.test(letter)
    ? letter
    : null;
}
