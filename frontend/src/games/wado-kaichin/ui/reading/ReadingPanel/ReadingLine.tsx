import type { WadoKaichinReadingDraft } from "@/games/wado-kaichin/puzzle/reading-draft";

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
      className="flex h-10 items-center gap-3 overflow-hidden whitespace-nowrap bg-play-recess px-3 font-ui shadow-recess"
    >
      <span className="font-medium text-[1.25rem] text-play-own">
        {kana}
        {pendingRomaji}
      </span>
      {!empty && !found ? (
        <span className="text-[0.8125rem] text-play-given">漢字なし</span>
      ) : null}
    </div>
  );
}
