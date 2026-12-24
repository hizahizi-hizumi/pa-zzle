import { kotobaAteSlotIndexes } from "@/games/kotoba-ate/puzzle/draft";
import {
  type KotobaAteMarkedWord,
  listKotobaAteKnownKana,
} from "@/games/kotoba-ate/puzzle/rules";
import { VACATED_SETTLE_MS } from "@/games/kotoba-ate/ui/board/kana-change-motion";

const REPLY_START_MS = 260;
const REPLY_STEP_MS = 270;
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

export function planKotobaAteReply(
  markedWords: readonly KotobaAteMarkedWord[],
): KotobaAteReplyPlan {
  const latest = markedWords.at(-1);
  const knownKana = listKotobaAteKnownKana(markedWords.slice(0, -1));
  const askedIndexes = kotobaAteSlotIndexes.filter(
    (index) => knownKana[index] !== latest?.word[index],
  );
  const lastAskedIndex = askedIndexes.at(-1);
  const othersMatch = kotobaAteSlotIndexes.every(
    (index) => index === lastAskedIndex || latest?.marks[index] === "exact",
  );
  let elapsedMs = REPLY_START_MS;
  const revealAtMs = kotobaAteSlotIndexes.map((index) => {
    if (index === lastAskedIndex && othersMatch) {
      elapsedMs += DECIDING_HOLD_MS;
    }
    const revealedAt = elapsedMs;
    elapsedMs += askedIndexes.includes(index)
      ? REPLY_STEP_MS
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
