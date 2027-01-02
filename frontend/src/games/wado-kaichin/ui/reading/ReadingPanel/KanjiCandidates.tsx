import type { CSSProperties, Ref } from "react";
import { keyFocusClassName } from "@/components/key-focus";
import { playPartStyles } from "@/components/play-part-styles";
import { useTouchTap } from "@/components/touch-tap";
import { KANJI_CANDIDATE_COLUMNS } from "@/games/wado-kaichin/ui/reading/candidate-columns";
import type { ReadingCue } from "@/games/wado-kaichin/ui/reading/reading-cue";
import { cn } from "@/lib/utils";

type KanjiCandidatesProps = {
  candidates: readonly string[];
  placedKanji: string | null;
  disabled: boolean;
  /** 1段だけ見せるか。 */
  compact: boolean;
  cue: ReadingCue | null;
  ref: Ref<HTMLDivElement>;
  onChoose: (kanji: string) => void;
};

const columnsStyle = {
  gridTemplateColumns: `repeat(${KANJI_CANDIDATE_COLUMNS}, minmax(0, 1fr))`,
} satisfies CSSProperties;

export function KanjiCandidates({
  candidates,
  placedKanji,
  disabled,
  compact,
  cue,
  ref,
  onChoose,
}: KanjiCandidatesProps) {
  const { getTapHandlers } = useTouchTap();
  return (
    <div
      ref={ref}
      role="group"
      aria-label="候補の漢字"
      className={cn(
        "snap-y snap-mandatory overflow-y-auto overscroll-contain [--peek:0.4375rem]",
        // 次の段は、字に掛からない札の端だけを見せて、縦に送れば続きがあると分かるようにする。
        "h-[calc(var(--rows)*(2.75rem+var(--spacing-play-pieces))+var(--peek))]",
        // 背の低い画面では、硬貨の大きさを先に取る。
        compact
          ? "[--rows:1]"
          : "[--rows:2] [@media(max-height:600px)]:[--rows:1]",
      )}
    >
      <div
        // 最後まで送っても、段の上端が枠の上端にそろうように余りを足す。
        className="grid gap-play-pieces pb-[calc(var(--spacing-play-pieces)+var(--peek))]"
        style={columnsStyle}
      >
        {candidates.map((kanji) => (
          <button
            key={kanji}
            type="button"
            disabled={disabled}
            aria-pressed={kanji === placedKanji}
            className={cn(
              "relative h-11 min-w-0 snap-start touch-manipulation select-none text-[1.625rem] leading-none focus-visible:-outline-offset-2",
              playPartStyles.touch,
              playPartStyles.own,
              kanji === placedKanji
                ? playPartStyles.selectedFace
                : !disabled && playPartStyles.touchHover,
              keyFocusClassName,
            )}
            {...getTapHandlers(() => onChoose(kanji))}
          >
            {kanji}
            {cue?.target.type === "kanji" && cue.target.kanji === kanji
              ? cue.content
              : null}
          </button>
        ))}
      </div>
    </div>
  );
}
