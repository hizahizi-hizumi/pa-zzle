import type { ReactNode, Ref } from "react";
import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { getRevealStartMs } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteFlap } from "@/games/kotoba-ate/ui/board/KotobaAteBoard/KotobaAteWordRow/KotobaAteFlap";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";

type KotobaAteWordRowProps = {
  name: string;
  word: string;
  marks?: readonly KotobaAteMark[];
  pendingRomaji?: string;
  acceptsInput?: boolean;
  isAnswer?: boolean;
  renderOverlay?: (kanaIndex: number) => ReactNode;
  ref?: Ref<HTMLSpanElement>;
};

const positions = Array.from(
  { length: KOTOBA_ATE_WORD_LENGTH },
  (_, index) => index,
);

export function KotobaAteWordRow({
  name,
  word,
  marks,
  pendingRomaji = "",
  acceptsInput = false,
  isAnswer = false,
  renderOverlay,
  ref,
}: KotobaAteWordRowProps) {
  return (
    <span
      ref={ref}
      data-kotoba-ate-answer={isAnswer || undefined}
      className="flex gap-(--flap-gap)"
    >
      {positions.map((index) => {
        const isNext = acceptsInput && index === word.length;
        const kana = word[index] ?? "";
        const mark = marks?.[index];
        return (
          <KotobaAteFlap
            key={index}
            kana={kana}
            mark={mark}
            pendingRomaji={isNext ? pendingRomaji : ""}
            tone={isNext ? "next" : acceptsInput ? "input" : "waiting"}
            revealStartMs={getRevealStartMs(index)}
            overlay={renderOverlay?.(index)}
            label={`${name} ${index + 1}文字目 ${kana === "" ? "空き" : describeKotobaAteKana(kana, mark)}`}
          />
        );
      })}
    </span>
  );
}
