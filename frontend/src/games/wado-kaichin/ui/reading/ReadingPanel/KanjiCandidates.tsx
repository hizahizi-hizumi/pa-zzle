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
  /** 解き終えた後か。押せない物として面を消し、字だけを薄く残す。 */
  ended: boolean;
  /** 見せる段の数。 */
  rows: 1 | 2;
  cue: ReadingCue | null;
  ref?: Ref<HTMLDivElement>;
  onChoose: (kanji: string) => void;
};

const columnsStyle = {
  gridTemplateColumns: `repeat(${KANJI_CANDIDATE_COLUMNS}, minmax(0, 1fr))`,
} satisfies CSSProperties;

export function KanjiCandidates({
  candidates,
  placedKanji,
  disabled,
  ended,
  rows,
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
        "[--peek:0.4375rem]",
        // 次の段は、字に掛からない札の端だけを見せて、縦に送れば続きがあると分かるようにする。
        // 送る枠は端で切るので、漢字に重ねた印の縁が入るだけ、位置を変えずに枠を広げる。
        "-mx-1 -mt-1 scroll-pt-1 px-1 pt-1",
        "h-[calc(var(--rows)*(2.75rem+var(--spacing-play-pieces))+var(--peek)+0.25rem)]",
        // 背の低い画面では、硬貨の大きさを先に取る。
        rows === 1
          ? "[--rows:1]"
          : "[--rows:2] [@media(max-height:600px)]:[--rows:1]",
        // 1段に収まる間は枠の中で送る物が無いので、外の画面を送れるようにし、漢字に重ねた印も切らない。
        candidates.length > KANJI_CANDIDATE_COLUMNS &&
          "snap-y snap-mandatory overflow-y-auto overscroll-contain",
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
              "relative h-11 min-w-0 snap-start touch-manipulation select-none text-[1.625rem] leading-none",
              playPartStyles.own,
              ended
                ? "bg-transparent opacity-50"
                : kanji === placedKanji
                  ? playPartStyles.selectedFace
                  : [
                      playPartStyles.touch,
                      !disabled && [
                        playPartStyles.touchHover,
                        "active:bg-play-related",
                      ],
                    ],
              keyFocusClassName,
              // 送る枠の端で切れないように、輪郭を札の内側に引く。
              "focus-visible:-outline-offset-2",
            )}
            {...getTapHandlers(() => onChoose(kanji))}
          >
            {kanji}
            {cue?.target.type === "any-kanji" ||
            (cue?.target.type === "kanji" && cue.target.kanji === kanji)
              ? cue?.content
              : null}
          </button>
        ))}
      </div>
    </div>
  );
}
