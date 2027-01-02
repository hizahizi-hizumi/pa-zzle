import { type CSSProperties, type Ref, type UIEvent, useState } from "react";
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
  const scrolls = candidates.length > KANJI_CANDIDATE_COLUMNS;
  const [topRow, setTopRow] = useState(0);
  const marksAll = cue?.target.type === "any-kanji";

  function noteTopRow({ currentTarget }: UIEvent<HTMLDivElement>): void {
    const { scrollTop, scrollHeight, clientHeight } = currentTarget;
    const lastTopRow =
      Math.ceil(candidates.length / KANJI_CANDIDATE_COLUMNS) - rows;
    setTopRow(
      Math.round((scrollTop / (scrollHeight - clientHeight)) * lastTopRow),
    );
  }

  const shownKanji = candidates.slice(
    topRow * KANJI_CANDIDATE_COLUMNS,
    (topRow + rows) * KANJI_CANDIDATE_COLUMNS,
  );

  return (
    <div className="relative">
      <div
        ref={ref}
        onScroll={scrolls ? noteTopRow : undefined}
        role="group"
        aria-label="候補の漢字"
        className={cn(
          "[--peek:0.4375rem]",
          // 次の段は、字に掛からない札の端だけを見せて、縦に送れば続きがあると分かるようにする。
          "h-[calc(var(--rows)*(2.75rem+var(--spacing-play-pieces))+var(--peek))]",
          // 背の低い画面では、硬貨の大きさを先に取る。
          rows === 1
            ? "[--rows:1]"
            : "[--rows:2] [@media(max-height:600px)]:[--rows:1]",
          // 1段に収まる間は枠の中で送る物が無いので、外の画面を送れるようにし、漢字に重ねた印も切らない。
          scrolls && "snap-y snap-mandatory overflow-y-auto overscroll-contain",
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
              {(marksAll && !scrolls) ||
              (cue?.target.type === "kanji" && cue.target.kanji === kanji)
                ? cue?.content
                : null}
            </button>
          ))}
        </div>
      </div>
      {marksAll && scrolls ? (
        // 送る枠は端で切るので、見えている段の印は枠の外に重ねる。
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 grid gap-play-pieces"
          style={columnsStyle}
        >
          {shownKanji.map((_, position) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: 段を送っても、同じ所の印を描き直さない
            <span key={position} className="relative h-11">
              {cue?.content}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
