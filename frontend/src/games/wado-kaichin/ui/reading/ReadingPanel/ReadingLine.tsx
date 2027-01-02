import { playPartStyles } from "@/components/play-part-styles";
import type { WadoKaichinReadingDraft } from "@/games/wado-kaichin/puzzle/reading-draft";
import { cn } from "@/lib/utils";

/** 読みの漢字を引く一覧が使えるか。 */
export type KanjiLookupStatus = "ready" | "loading" | "failed";

const notFoundMessages = {
  ready: "漢字なし",
  loading: "読み込み中",
  failed: "読み込み失敗",
} as const satisfies Record<KanjiLookupStatus, string>;

type ReadingLineProps = {
  draft: WadoKaichinReadingDraft;
  /** 打った読みの漢字があるか。 */
  found: boolean;
  lookupStatus: KanjiLookupStatus;
};

export function ReadingLine({
  draft: { kana, pendingRomaji },
  found,
  lookupStatus,
}: ReadingLineProps) {
  const empty = kana === "" && pendingRomaji === "";
  return (
    <div
      role="status"
      aria-label="読み"
      className={cn(
        "flex h-10 items-center gap-2 overflow-hidden whitespace-nowrap px-3 font-ui [container-type:inline-size]",
        playPartStyles.slot,
      )}
    >
      <span
        // へこませた欄の底は濃いので、穴に入れた漢字と同じ色では沈む。
        // 狭い画面でも、いちばん長い7文字の読みと「漢字なし」が欄に収まる大きさにする。
        className="font-medium text-(--play-own-on-selected) text-[clamp(0.9375rem,calc((100cqw-3.75rem)/7),1.25rem)]"
      >
        {kana}
        {pendingRomaji}
      </span>
      {!empty && !found ? (
        <span className="text-[0.8125rem] text-play-given">
          {notFoundMessages[lookupStatus]}
        </span>
      ) : null}
    </div>
  );
}
