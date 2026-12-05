import type { ReactNode } from "react";

type SolitaireUndoBarProps = {
  /** 待ったの丸の左に出す知らせ。出さないときは `false` か `null`。 */
  notice: ReactNode;
  /** 待ったの丸。 */
  children: ReactNode;
};

/**
 * 盤面の下の帯。待ったの丸を、知らせの有無と文字の大きさに関わらず帯の中央に置き、知らせはその左の欄に右に寄せて出す。
 * 左の欄に知らせの文節（「運べない」の4文字）が入らない幅では、知らせを待ったの丸の上の段に出す。段の高さは知らせの有無に
 * 関わらず取り、知らせが出ても盤面の大きさを変えない。
 */
export function SolitaireUndoBar({ notice, children }: SolitaireUndoBarProps) {
  return (
    <div className="@container">
      <div className="grid h-14 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 @max-[11.5rem]:h-auto @max-[11.5rem]:grid-cols-1 @max-[11.5rem]:grid-rows-[var(--text-play-context--line-height)_auto] @max-[11.5rem]:justify-items-center">
        <div className="flex justify-end">{notice}</div>
        {children}
      </div>
    </div>
  );
}
