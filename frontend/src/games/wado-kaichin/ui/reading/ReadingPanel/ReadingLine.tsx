import { playPartStyles } from "@/components/play-part-styles";
import type { WadoKaichinReadingDraft } from "@/games/wado-kaichin/puzzle/reading-draft";
import { cn } from "@/lib/utils";

type ReadingLineProps = {
  draft: WadoKaichinReadingDraft;
  /** 打った読みの漢字があるか。 */
  found: boolean;
};

export function ReadingLine({
  draft: { kana, pendingRomaji },
  found,
}: ReadingLineProps) {
  const empty = kana === "" && pendingRomaji === "";
  return (
    <div
      role="status"
      aria-label="読み"
      className={cn(
        "flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap px-3 font-ui",
        playPartStyles.slot,
      )}
    >
      <span
        // へこませた欄の底は濃いので、穴に入れた漢字と同じ色では沈む。
        className="font-medium text-[1.25rem] text-(--play-own-on-selected)"
      >
        {kana}
        {pendingRomaji}
      </span>
      {!empty && !found ? (
        <span className="text-[0.8125rem] text-play-given">漢字なし</span>
      ) : null}
    </div>
  );
}
