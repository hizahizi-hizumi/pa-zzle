import type {
  KotobaAteOperation,
  KotobaAteRejectionReason,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";

export const EXHAUSTED_NOTICE_LABEL = "回数切れ";

function getRejectionNotice(
  reason: KotobaAteRejectionReason,
  wordLength: number,
): string {
  switch (reason) {
    case "full":
      return `もう${wordLength}文字入っている`;
    case "incomplete":
      return `${wordLength}文字に足りない`;
    case "repeated":
      return "もう入れた言葉";
    case "unknown":
      return "辞書に無い言葉";
    case "dictionary-unavailable":
      return "辞書を読めない。もう一度「決定」";
  }
}

export function getKotobaAteBoardNotice({
  operation,
  waitingForDictionary,
  ended,
  wordLength,
}: {
  operation: KotobaAteOperation | null;
  waitingForDictionary: boolean;
  ended: boolean;
  wordLength: number;
}): string | null {
  if (ended) {
    return EXHAUSTED_NOTICE_LABEL;
  }
  if (waitingForDictionary) {
    return "辞書を読み込み中";
  }
  return operation?.type === "rejected"
    ? getRejectionNotice(operation.reason, wordLength)
    : null;
}
