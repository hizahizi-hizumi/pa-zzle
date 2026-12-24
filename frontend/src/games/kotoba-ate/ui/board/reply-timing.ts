import {
  type KotobaAteSlots,
  listKotobaAteSlotIndexes,
} from "@/games/kotoba-ate/puzzle/draft";
import {
  type KotobaAteMarkedWord,
  listKotobaAteKnownKana,
} from "@/games/kotoba-ate/puzzle/rules";
import { VACATED_SETTLE_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";

const REPLY_START_MS = 260;
/** 4文字の言葉で、最初の返事から最後の返事までの時間。 */
const REPLY_SPAN_MS = 810;
const REPLY_SPAN_WORD_LENGTH = 4;
/** 長い言葉で延ばす時間。1文字分の間より短くして、長い言葉でも待たせない。 */
const REPLY_SPAN_PER_EXTRA_KANA_MS = 90;
/** 前から分かっていた文字の返事は、待たせない。 */
const KNOWN_REPLY_STEP_MS = 90;
/** 残りがすべて合っていて、最後の1文字で当たりかが決まるときの溜め。 */
const DECIDING_HOLD_MS = 750;
const REPLY_SETTLE_MS = 420;

export type KotobaAteReplyPlan = {
  /** 決定してから、文字ごとの返事が出るまでの時間。 */
  revealAtMs: readonly number[];
  settledMs: number;
};

function getReplyStepMs(wordLength: number): number {
  const spanMs =
    REPLY_SPAN_MS +
    (wordLength - REPLY_SPAN_WORD_LENGTH) * REPLY_SPAN_PER_EXTRA_KANA_MS;
  return spanMs / (wordLength - 1);
}

export function planKotobaAteReply(
  markedWords: readonly KotobaAteMarkedWord[],
  openedKana: KotobaAteSlots,
): KotobaAteReplyPlan {
  const latest = markedWords.at(-1);
  const knownKana = listKotobaAteKnownKana(
    markedWords.slice(0, -1),
    openedKana,
  );
  const slotIndexes = listKotobaAteSlotIndexes(openedKana.length);
  const replyStepMs = getReplyStepMs(openedKana.length);
  const askedIndexes = slotIndexes.filter(
    (index) => knownKana[index] !== latest?.word[index],
  );
  const lastAskedIndex = askedIndexes.at(-1);
  const othersMatch = slotIndexes.every(
    (index) => index === lastAskedIndex || latest?.marks[index] === "exact",
  );
  let elapsedMs = REPLY_START_MS;
  const revealAtMs = slotIndexes.map((index) => {
    if (index === lastAskedIndex && othersMatch) {
      elapsedMs += DECIDING_HOLD_MS;
    }
    const revealedAt = elapsedMs;
    elapsedMs += askedIndexes.includes(index)
      ? replyStepMs
      : KNOWN_REPLY_STEP_MS;
    return revealedAt;
  });
  const settledMs = Math.max(
    ...revealAtMs.map(
      (revealedAt, index) =>
        revealedAt +
        (latest?.marks[index] === "exact"
          ? REPLY_SETTLE_MS
          : VACATED_SETTLE_MS),
    ),
  );
  return { revealAtMs, settledMs };
}
