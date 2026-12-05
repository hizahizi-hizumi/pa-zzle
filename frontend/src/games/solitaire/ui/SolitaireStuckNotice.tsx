import { PhrasedText } from "@/components/PhrasedText";
import { SOLITAIRE_STUCK_NOTICE_LABEL } from "@/games/solitaire/ui/stuck-notice";

/**
 * 状態の知らせ。下の帯の、待ったの丸の左の欄に右に寄せて出す。欄に収まらない大きさの文字では文節の切れ目で折り返す。
 * 戻る操作は、待ったの丸と見出しのメニューの盤面を戻すを使い、知らせの中には並べない。
 */
export function SolitaireStuckNotice() {
  return (
    <p
      role="status"
      className="text-right text-play-context [overflow-wrap:anywhere] [word-break:keep-all]"
    >
      <PhrasedText text={SOLITAIRE_STUCK_NOTICE_LABEL} />
    </p>
  );
}
