import { isSmallKotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import { cn } from "@/lib/utils";

type KotobaAteKanaTextProps = { kana: string };

export function KotobaAteKanaText({ kana }: KotobaAteKanaTextProps) {
  return (
    // 書体の小さい文字は、1文字だけだと元の文字と見分けにくいので、さらに小さくする。
    <span className={cn(isSmallKotobaAteKana(kana) && "text-[0.76em]")}>
      {kana}
    </span>
  );
}
