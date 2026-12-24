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
      return "もう入れた並び";
  }
}

export function getKotobaAteBoardNotice({
  operation,
  ended,
  wordLength,
}: {
  operation: KotobaAteOperation | null;
  ended: boolean;
  wordLength: number;
}): string | null {
  if (ended) {
    return EXHAUSTED_NOTICE_LABEL;
  }
  return operation?.type === "rejected"
    ? getRejectionNotice(operation.reason, wordLength)
    : null;
}
