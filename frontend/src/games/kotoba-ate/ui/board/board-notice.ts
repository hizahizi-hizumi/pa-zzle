import type {
  KotobaAteOperation,
  KotobaAteRejectionReason,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

const rejectionNotices = {
  incomplete: `${KOTOBA_ATE_WORD_LENGTH}文字に足りない`,
  repeated: "もう入れた言葉",
  unknown: "辞書に無い言葉",
  "dictionary-unavailable": "辞書を読めない。もう一度「決定」",
} as const satisfies Record<KotobaAteRejectionReason, string>;

export function getKotobaAteBoardNotice({
  operation,
  waitingForDictionary,
  clearedAnswerSpelling,
}: {
  operation: KotobaAteOperation | null;
  waitingForDictionary: boolean;
  clearedAnswerSpelling: string | null;
}): string {
  if (clearedAnswerSpelling !== null) {
    return clearedAnswerSpelling;
  }
  if (waitingForDictionary) {
    return "辞書を読み込み中";
  }
  return operation?.type === "rejected"
    ? rejectionNotices[operation.reason]
    : "";
}
