import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { KOTOBA_ATE_WORD_LENGTH } from "@/games/kotoba-ate/puzzle/word";
import { KotobaAteFlap } from "@/games/kotoba-ate/ui/board/KotobaAteFlap";
import { describeKotobaAteKana } from "@/games/kotoba-ate/ui/mark-names";

type KotobaAteWordRowProps = {
  name: string;
  word: string;
  marks?: readonly KotobaAteMark[];
  pendingRomaji?: string;
  acceptsInput?: boolean;
  isAnswer?: boolean;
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
}: KotobaAteWordRowProps) {
  return (
    <span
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
            kana={isNext ? pendingRomaji : kana}
            mark={mark}
            tentative={isNext}
            tone={isNext ? "next" : acceptsInput ? "input" : "waiting"}
            label={`${name} ${index + 1}文字目 ${kana === "" ? "空き" : describeKotobaAteKana(kana, mark)}`}
          />
        );
      })}
    </span>
  );
}
