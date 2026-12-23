import { isKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { readKotobaAteRomaji } from "@/games/kotoba-ate/puzzle/romaji";

export type NativeTextReading = {
  kana: string;
  /** まだ文字になっていない、打ちかけのローマ字。 */
  pending: string;
};

const KATAKANA_TO_HIRAGANA_OFFSET = 0x60;

function toHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (kana) =>
    String.fromCharCode(kana.charCodeAt(0) - KATAKANA_TO_HIRAGANA_OFFSET),
  );
}

/**
 * 端末のキーボードが入力欄に入れた文字を、ひらがなとして読む。
 *
 * 漢字や絵文字の候補に変わっている間は、読みが分からないので `null` を返す。
 */
export function readNativeText(
  text: string,
  composing: boolean,
): NativeTextReading | null {
  const normalized = toHiragana(text.normalize("NFKC")).toLowerCase();
  const [, head = "", letters = ""] = /^(.*?)([a-z'-]*)$/s.exec(normalized)!;
  if (![...head].every(isKotobaAteKana)) {
    return null;
  }
  if (composing) {
    return { kana: head, pending: letters };
  }
  let kana = head;
  let pending = "";
  for (const letter of letters) {
    const reading = readKotobaAteRomaji(pending, letter);
    kana += reading.kana;
    pending = reading.pending;
  }
  return { kana, pending };
}
