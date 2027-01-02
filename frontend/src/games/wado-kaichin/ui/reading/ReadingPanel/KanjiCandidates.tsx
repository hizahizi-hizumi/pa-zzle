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
        "overflow-y-auto overscroll-contain",
        // 次の段の端を見せて、縦に送れば続きがあると分かるようにする。
        compact ? "h-[3.25rem]" : "h-[6.75rem]",
      )}
    >
      <div className="grid gap-play-pieces" style={columnsStyle}>
        {candidates.map((kanji) => (
          <button
            key={kanji}
            type="button"
            disabled={disabled}
            aria-pressed={kanji === placedKanji}
            className={cn(
              "relative h-11 min-w-0 touch-manipulation select-none text-[1.625rem] leading-none focus-visible:-outline-offset-2",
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
