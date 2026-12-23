import type {
  KotobaAteOperation,
  KotobaAteRejectionReason,
} from "@/games/kotoba-ate/play/kotoba-ate-play-state";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";

export const EXHAUSTED_NOTICE_LABEL = "回数切れ";

export type KotobaAteBoardNotice = {
  text: string;
  tone: "input" | "ended";
  conveyedByMotion: boolean;
};

const rejectionNotices = {
  full: `もう${KOTOBA_ATE_WORD_LENGTH}文字入っている`,
  incomplete: `${KOTOBA_ATE_WORD_LENGTH}文字に足りない`,
  repeated: "もう入れた言葉",
  unknown: "辞書に無い言葉",
  "dictionary-unavailable": "辞書を読めない。もう一度「決定」",
} as const satisfies Record<KotobaAteRejectionReason, string>;

export function getKotobaAteBoardNotice({
  operation,
  waitingForDictionary,
  ended,
}: {
  operation: KotobaAteOperation | null;
  waitingForDictionary: boolean;
  ended: boolean;
}): KotobaAteBoardNotice | null {
  if (ended) {
    return {
      text: EXHAUSTED_NOTICE_LABEL,
      tone: "ended",
      conveyedByMotion: false,
    };
  }
  if (waitingForDictionary) {
    return { text: "辞書を読み込み中", tone: "input", conveyedByMotion: false };
  }
  return operation?.type === "rejected"
    ? {
        text: rejectionNotices[operation.reason],
        tone: "input",
        // 空いた板か、埋まった板だけが動くので、足りないことと入りきらないことは動きで分かる。
        conveyedByMotion:
          operation.reason === "incomplete" || operation.reason === "full",
      }
    : null;
}
