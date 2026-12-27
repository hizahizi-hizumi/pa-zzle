type SearchableGame = {
  name: string;
  searchWords?: readonly string[];
};

function normalizeSearchText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (letter) =>
      String.fromCharCode(letter.charCodeAt(0) - 0x60),
    )
    .replace(/\s/g, "");
}

// 変換を確定する前の入力には、最初の1文字や、かな・漢字・数字の後ろに、打ちかけのローマ字が残る。
function dropUnfinishedRomaji(text: string): string {
  return text.replace(/(?<=[^a-z])[a-z]+$|^[a-z]{1,2}$/, "");
}

export function searchGames<Game extends SearchableGame>(
  games: readonly Game[],
  text: string,
): readonly Game[] | null {
  const query = dropUnfinishedRomaji(normalizeSearchText(text));
  if (query === "") return null;
  return games.filter(({ name, searchWords = [] }) =>
    [name, ...searchWords].some((word) =>
      normalizeSearchText(word).includes(query),
    ),
  );
}
