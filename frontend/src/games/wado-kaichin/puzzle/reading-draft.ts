import { getNextKanaForm, type Kana } from "@/games/kana";
import { finishRomaji, readRomaji } from "@/games/romaji";

/** どの漢字の読みも、これより長くない。 */
export const WADO_KAICHIN_READING_MAX_LENGTH = 7;

/** 読みに打てる字か。「ー」は、どの漢字の読みにも入らない。 */
export function isWadoKaichinReadingKana(kana: Kana): boolean {
  return kana !== "ー";
}

/** 打っている途中の読み。 */
export type WadoKaichinReadingDraft = {
  kana: string;
  /** まだかなに決まらない英字。 */
  pendingRomaji: string;
  /** この読みから漢字を入れたか。入れた後は、次に打つ字から新しい読みになる。 */
  used: boolean;
};

export const emptyWadoKaichinReadingDraft: WadoKaichinReadingDraft = {
  kana: "",
  pendingRomaji: "",
  used: false,
};

/** 漢字を引く読み。打ちかけの「n」は「ん」と読む。 */
export function getWadoKaichinDraftReading({
  kana,
  pendingRomaji,
}: WadoKaichinReadingDraft): string {
  return (kana + finishRomaji(pendingRomaji)).slice(
    0,
    WADO_KAICHIN_READING_MAX_LENGTH,
  );
}

function startUnusedDraft(
  draft: WadoKaichinReadingDraft,
): WadoKaichinReadingDraft {
  return draft.used ? emptyWadoKaichinReadingDraft : draft;
}

function isFull(kana: string): boolean {
  return kana.length >= WADO_KAICHIN_READING_MAX_LENGTH;
}

export function addKanaToWadoKaichinDraft(
  draft: WadoKaichinReadingDraft,
  kana: Kana,
): WadoKaichinReadingDraft {
  const started = startUnusedDraft(draft);
  return isFull(started.kana)
    ? draft
    : { ...started, kana: started.kana + kana, pendingRomaji: "" };
}

export function typeRomajiInWadoKaichinDraft(
  draft: WadoKaichinReadingDraft,
  letter: string,
): WadoKaichinReadingDraft {
  const started = startUnusedDraft(draft);
  const reading = readRomaji(started.pendingRomaji, letter);
  const typed = [...reading.kana].filter(isWadoKaichinReadingKana).join("");
  if (isFull(started.kana) || (typed === "" && reading.pending === "")) {
    return draft;
  }
  const kana = (started.kana + typed).slice(
    0,
    WADO_KAICHIN_READING_MAX_LENGTH,
  );
  return {
    ...started,
    kana,
    pendingRomaji: isFull(kana) ? "" : reading.pending,
  };
}

/** 「゛゜小」が効く文字。 */
export function getChangeableWadoKaichinKana({
  kana,
  pendingRomaji,
}: WadoKaichinReadingDraft): Kana | null {
  const last = kana.at(-1);
  return last !== undefined &&
    pendingRomaji === "" &&
    getNextKanaForm(last) !== last
    ? last
    : null;
}

export function changeKanaFormInWadoKaichinDraft(
  draft: WadoKaichinReadingDraft,
): WadoKaichinReadingDraft {
  const last = getChangeableWadoKaichinKana(draft);
  return last === null
    ? draft
    : {
        ...draft,
        kana: draft.kana.slice(0, -1) + getNextKanaForm(last),
        used: false,
      };
}

export function canEraseWadoKaichinDraft({
  kana,
  pendingRomaji,
}: WadoKaichinReadingDraft): boolean {
  return kana !== "" || pendingRomaji !== "";
}

/** 打ちかけの英字があれば、英字から1つ消す。 */
export function eraseWadoKaichinDraft(
  draft: WadoKaichinReadingDraft,
): WadoKaichinReadingDraft {
  if (!canEraseWadoKaichinDraft(draft)) {
    return draft;
  }
  const { kana, pendingRomaji } = draft;
  return pendingRomaji === ""
    ? { kana: kana.slice(0, -1), pendingRomaji, used: false }
    : { kana, pendingRomaji: pendingRomaji.slice(0, -1), used: false };
}

/** 引いた漢字を入れた後も、同じ読みの別の漢字をすぐ選べるように、読みは残す。 */
export function markWadoKaichinDraftUsed(
  draft: WadoKaichinReadingDraft,
): WadoKaichinReadingDraft {
  return {
    kana: getWadoKaichinDraftReading(draft),
    pendingRomaji: "",
    used: true,
  };
}
