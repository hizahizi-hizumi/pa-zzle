/** 1行に1語、2字の熟語を並べた一覧を、書いてある順に読む。 */
export function parseWadoKaichinWordList(text: string): string[] {
  const words = text.trimEnd().split("\n");
  for (const word of words) {
    const [first, second, ...rest] = word;
    if (second === undefined || first === second || rest.length > 0) {
      throw new RangeError(`Invalid Wado Kaichin word: ${word}`);
    }
  }
  if (new Set(words).size !== words.length) {
    throw new RangeError("Wado Kaichin word list has a repeated word");
  }
  return words;
}
